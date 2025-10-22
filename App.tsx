/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import { streamChat, Turn, createActionChatSession, streamActionChatMessage, SelectionAction } from './services/geminiService';
import * as instructionService from './services/instructionService';
import ContentDisplay from './components/ContentDisplay';
import ThinkingIndicator from './components/ThinkingIndicator';
import PromptInput from './components/PromptInput';
import SelectionToolbar from './components/SelectionToolbar';
import ActionPopup from './components/DissectionPopup';
import CollapsibleSection from './components/CollapsibleSection';
import HistoryPanel from './components/HistoryPanel';
import MoveModal from './components/MoveModal';
import PromptDisplay from './components/PromptDisplay';
import RightSidebar from './components/RightSidebar';
import { Chat } from '@google/genai';
import JSZip from 'jszip';
import html2pdf from 'html2pdf.js';


export interface Section {
  title: string;
  content: string;
}

export interface Instruction {
  id: string;
  name: string;
  content: string;
  isDefault?: boolean;
}

export interface Attachment {
  name: string;
  mimeType: string;
  data: string; // base64
  size: number;
}

export interface ChatHistoryItem {
  id: string;
  type: 'chat';
  title: string;
  timestamp: number;
  turns: Turn[];
  attachments: Attachment[];
}

export interface HistoryFolder {
  id: string;
  type: 'folder';
  title:string;
  isOpen: boolean;
  children: HistoryNode[];
}

export type HistoryNode = ChatHistoryItem | HistoryFolder;

const findNodeById = (nodes: HistoryNode[], id: string | null): HistoryNode | null => {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.type === 'folder') {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
};

const updateNodeRecursively = (nodes: HistoryNode[], id: string, updater: (node: HistoryNode) => HistoryNode): HistoryNode[] => {
  return nodes.map(node => {
    if (node.id === id) {
      return updater(node);
    }
    if (node.type === 'folder') {
      return { ...node, children: updateNodeRecursively(node.children, id, updater) };
    }
    return node;
  });
};

const parseResponseToSections = (content: string): Section[] => {
  const rawParts = content.split(/(?=^## .*$)/m);
  const parsedSections: Section[] = [];
  rawParts.forEach(part => {
    if (!part.trim()) return;
    const firstLineEnd = part.indexOf('\n');
    const title = firstLineEnd !== -1 ? part.substring(0, firstLineEnd).replace('##', '').trim() : part.replace('##', '').trim();
    const content = firstLineEnd !== -1 ? part.substring(firstLineEnd + 1).trim() : '';
    if (title && content) {
      parsedSections.push({ title, content });
    } else if (title && !content) {
      parsedSections.push({ title, content: '' });
    }
  });
  if (parsedSections.length === 0 && content) {
    parsedSections.push({ title: 'Full Response', content: content });
  }
  return parsedSections;
};


export const App: React.FC = () => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [streamingResponse, setStreamingResponse] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);

  // State for text selection actions (dissect, explain, etc.)
  const [selectedText, setSelectedText] = useState<string>('');
  const [viewerSelectionText, setViewerSelectionText] = useState<string>('');
  const [actionContext, setActionContext] = useState<string>('');
  const [toolbarPosition, setToolbarPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [isActionPopupOpen, setIsActionPopupOpen] = useState<boolean>(false);
  const [currentAction, setCurrentAction] = useState<SelectionAction | null>(null);
  
  // Action chat specific states
  const [actionChatSession, setActionChatSession] = useState<Chat | null>(null);
  const [actionChatHistory, setActionChatHistory] = useState<{ role: 'user' | 'model'; content: string }[]>([]);
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);
  
  // State for thinking indicator
  const [thinkingMessage, setThinkingMessage] = useState<string>('');
  const thinkingIntervalRef = useRef<number | null>(null);

  // States for chat history and sidebars
  const [history, setHistory] = useState<HistoryNode[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isRightSidebarCollapsed, setIsRightSidebarCollapsed] = useState<boolean>(true);
  
  // States for advanced history management
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [itemToMove, setItemToMove] = useState<HistoryNode | null>(null);

  // States for prompt configuration
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [activeInstructionId, setActiveInstructionId] = useState<string>('none');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-2.5-pro');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [viewingFile, setViewingFile] = useState<Attachment | null>(null);

  const contentRef = useRef<HTMLDivElement>(null);
  const fileViewerContentRef = useRef<HTMLDivElement>(null);
  
  const activeChat = useMemo(() => {
    const node = findNodeById(history, activeChatId);
    return node?.type === 'chat' ? node : null;
  }, [history, activeChatId]);

  // Load and migrate history from localStorage on initial render
  useEffect(() => {
    try {
      const storedHistory = localStorage.getItem('mathTutorHistory');
      if (storedHistory) {
        let parsed = JSON.parse(storedHistory);
        
        const migratedHistory = parsed.map((item: any) => {
            if (item.type === 'chat' || !item.type) {
                let turns = item.turns || [];
                let chatAttachments: any[] = item.attachments || []; // Start with existing chat attachments

                // Find all attachments within turns from old data structures and consolidate them
                turns.forEach((turn: any) => {
                    if (turn.attachments && Array.isArray(turn.attachments)) {
                        chatAttachments.push(...turn.attachments);
                    }
                    if (turn.image) {
                        chatAttachments.push({
                            name: `image_${Date.now()}`,
                            mimeType: turn.image.inlineData.mimeType,
                            data: turn.image.inlineData.data,
                            size: 0
                        });
                    }
                });
                
                // FIX: Ensure that attachments from old localStorage data are valid and deduplicated.
                // The previous one-liner was complex and could lead to type inference issues.
                // This more explicit approach is safer for the TypeScript compiler.
                const attachmentMap = new Map<string, Attachment>();
                if (Array.isArray(chatAttachments)) {
                    for (const att of chatAttachments) {
                        // The filter ensures that only valid Attachment objects are processed.
                        if (att && typeof att.name === 'string' && typeof att.mimeType === 'string' && typeof att.data === 'string' && typeof att.size === 'number') {
                            // Use 'data' as the key to deduplicate.
                            if (att.data) {
                                attachmentMap.set(att.data, att);
                            }
                        }
                    }
                }
                const uniqueAttachments = Array.from(attachmentMap.values());

                // Clean up turns by removing attachment-related properties
                const cleanedTurns = turns.map((turn: any) => {
                    const { attachments, image, ...restOfTurn } = turn;
                    if (restOfTurn.instructionId === undefined) {
                        restOfTurn.instructionId = item.instructionId !== undefined ? item.instructionId : null;
                    }
                    return restOfTurn;
                });

                // Handle cases where turns were not stored but prompt/image was
                if (!item.turns && (item.prompt || item.image)) {
                    const firstTurn: Omit<Turn, 'attachments'> = {
                        prompt: item.prompt || '',
                        model: item.model || 'gemini-2.5-pro',
                        responseContent: item.responseContent || '',
                        sections: item.sections || [],
                        instructionId: item.instructionId !== undefined ? item.instructionId : null,
                    };
                    cleanedTurns.push(firstTurn);
                }
                
                const newChat: ChatHistoryItem = {
                    id: item.id || `chat-${Date.now()}`,
                    type: 'chat',
                    title: item.title || 'Untitled Chat',
                    timestamp: item.timestamp || Date.now(),
                    turns: cleanedTurns,
                    attachments: uniqueAttachments,
                };
                return newChat;
            }
            return item;
        });
        setHistory(migratedHistory);
      }
    } catch (error) {
      console.error("Failed to load/migrate history from localStorage:", error);
    }
  }, []);
  
  // Save history to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('mathTutorHistory', JSON.stringify(history));
    } catch (error)      {
      console.error("Failed to save history to localStorage:", error);
    }
  }, [history]);

  // Load instructions on mount
  useEffect(() => {
    const fetchInstructions = async () => {
        const loadedInstructions = await instructionService.loadInstructions();
        setInstructions(loadedInstructions);
    };
    fetchInstructions();
  }, []);

  const thinkingMessages = [
    'Deconstructing the problem...',
    'Identifying key concepts...',
    'Formulating a step-by-step solution...',
    'Structuring the explanation...',
    'Checking for pitfalls...',
    'Adding deeper insights...'
  ];
  
  useEffect(() => {
    if (isLoading) {
      let messageIndex = 0;
      setThinkingMessage(thinkingMessages[messageIndex]);
      
      thinkingIntervalRef.current = window.setInterval(() => {
        messageIndex = (messageIndex + 1) % thinkingMessages.length;
        setThinkingMessage(thinkingMessages[messageIndex]);
      }, 2500);
    } else {
      if (thinkingIntervalRef.current) {
        clearInterval(thinkingIntervalRef.current);
        thinkingIntervalRef.current = null;
      }
      setThinkingMessage('');
    }

    return () => {
      if (thinkingIntervalRef.current) {
        clearInterval(thinkingIntervalRef.current);
      }
    };
  }, [isLoading]);

  const handleSubmit = useCallback(async (prompt: string) => {
    if (!activeChatId) return;

    const activeChatNode = findNodeById(history, activeChatId);
    if (!activeChatNode || activeChatNode.type !== 'chat') return;
    
    setIsLoading(true);
    setError(null);
    setStreamingResponse('');
    setIsStreaming(true);

    const newTurn: Turn = { prompt, model: selectedModel, responseContent: '', sections: [], instructionId: activeInstructionId };
    
    const currentTurns = activeChatNode.turns;
    setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
      const chat = node as ChatHistoryItem;
      return { ...chat, turns: [...chat.turns, newTurn] };
    }));

    // Determine which system instruction to use for this prompt
    let systemInstruction = '';
    if (activeInstructionId && activeInstructionId !== 'none') {
      const instruction = instructions.find(i => i.id === activeInstructionId);
      systemInstruction = instruction?.content || '';
    }
    
    try {
      let accumulatedContent = '';
      for await (const chunk of streamChat(prompt, activeChatNode.attachments, selectedModel, currentTurns, systemInstruction)) {
        if (chunk.startsWith('Error:')) {
          throw new Error(chunk);
        }
        accumulatedContent += chunk;
        setStreamingResponse(accumulatedContent);
      }

      const finalSections = parseResponseToSections(accumulatedContent);
      
      setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
        const chat = node as ChatHistoryItem;
        const finalTurns = [...chat.turns];
        finalTurns[finalTurns.length - 1] = {
          ...newTurn,
          responseContent: accumulatedContent,
          sections: finalSections,
        };
        const newTitle = chat.turns.length === 0 
          ? (prompt.substring(0, 30) + (prompt.length > 30 ? '...' : '') || 'Chat with Attachments') 
          : chat.title;
        
        return { ...chat, title: newTitle, turns: finalTurns, timestamp: Date.now() };
      }));

    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
      setError(errorMessage);
      console.error(e);
      setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
        const chat = node as ChatHistoryItem;
        return { ...chat, turns: chat.turns.slice(0, -1) };
      }));
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
    }
  }, [activeChatId, history, instructions, activeInstructionId, attachments, selectedModel]);

  const handleNewChat = (parentId: string | null = null) => {
    const newChatId = `chat-${Date.now()}`;
    const newChatItem: ChatHistoryItem = {
      id: newChatId,
      type: 'chat',
      title: 'New Chat',
      timestamp: Date.now(),
      turns: [],
      attachments: [],
    };

    if (parentId) {
      setHistory(prev => {
        const addRecursively = (nodes: HistoryNode[]): HistoryNode[] => {
          return nodes.map(node => {
            if (node.id === parentId && node.type === 'folder') {
              return { ...node, children: [newChatItem, ...node.children], isOpen: true };
            }
            if (node.type === 'folder') {
              return { ...node, children: addRecursively(node.children) };
            }
            return node;
          });
        };
        return addRecursively(prev);
      });
    } else {
      setHistory(prev => [newChatItem, ...prev]);
    }

    setActiveChatId(newChatId);
    setAttachments([]);
    setViewingFile(null);
  };
  
  // --- History Management Functions ---
  
  const handleSelectChat = (id: string) => {
    if (isLoading) return; // Prevent switching while a response is generating
    const node = findNodeById(history, id);
    if (node && node.type === 'chat') {
      setActiveChatId(id);
      setError(null);
      setIsLoading(false);
      setIsStreaming(false);
      setStreamingResponse('');
      setAttachments(node.attachments || []);
      setViewingFile(null);
      setSelectedText('');
    }
  };

  const handleDeleteItem = (idToDelete: string) => {
    const isDescendant = (folder: HistoryFolder, id: string): boolean => {
      return !!findNodeById(folder.children, id);
    }
  
    const wasActiveChatDeleted = () => {
      if (!activeChatId) return false;
      if (activeChatId === idToDelete) return true;
      const deletedNode = findNodeById(history, idToDelete);
      if (deletedNode && deletedNode.type === 'folder') {
        return isDescendant(deletedNode, activeChatId);
      }
      return false;
    };
    
    if (wasActiveChatDeleted()) {
      setActiveChatId(null);
    }
  
    const removeItemRecursively = (nodes: HistoryNode[]): HistoryNode[] => {
      return nodes
        .filter(node => node.id !== idToDelete)
        .map(node => {
          if (node.type === 'folder') {
            return { ...node, children: removeItemRecursively(node.children) };
          }
          return node;
        });
    };
    
    setHistory(prev => removeItemRecursively(prev));
  };
  
  const handleAddFolder = (parentId: string | null = null) => {
    const newFolder: HistoryFolder = {
      id: `folder-${Date.now()}`,
      type: 'folder',
      title: 'New Folder',
      isOpen: true,
      children: [],
    };
    
    if (parentId) {
      setHistory(prev => {
        const addRecursively = (nodes: HistoryNode[]): HistoryNode[] => {
          return nodes.map(node => {
            if (node.id === parentId && node.type === 'folder') {
              return { ...node, children: [newFolder, ...node.children], isOpen: true };
            }
            if (node.type === 'folder') {
              return { ...node, children: addRecursively(node.children) };
            }
            return node;
          });
        };
        return addRecursively(prev);
      });
    } else {
      setHistory(prev => [newFolder, ...prev]);
    }
  };

  const handleToggleFolder = (folderId: string) => {
    setHistory(prev => updateNodeRecursively(prev, folderId, node => ({...node, isOpen: !(node as HistoryFolder).isOpen})));
  };

  const handleConfirmRename = (id: string, newTitle: string) => {
    setHistory(prev => updateNodeRecursively(prev, id, node => ({...node, title: newTitle})));
    setRenamingId(null);
  };

  const handleMoveItem = (itemId: string, destinationId: string | null) => {
    let itemToMove: HistoryNode | null = null;

    const findAndRemove = (nodes: HistoryNode[], id: string): HistoryNode[] => {
      const filteredNodes = [];
      for (const node of nodes) {
        if (node.id === id) {
          itemToMove = node;
        } else {
          if (node.type === 'folder') {
            const newChildren = findAndRemove(node.children, id);
            if (newChildren !== node.children) {
              filteredNodes.push({ ...node, children: newChildren });
              continue;
            }
          }
          filteredNodes.push(node);
        }
      }
      return filteredNodes;
    };
  
    const newHistoryAfterRemoval = findAndRemove(history, itemId);
  
    if (!itemToMove) {
      setItemToMove(null);
      return;
    }
  
    if (destinationId === null) {
      setHistory([itemToMove, ...newHistoryAfterRemoval]);
    } else {
      const addTofolder = (nodes: HistoryNode[]): HistoryNode[] => {
        return nodes.map(node => {
          if (node.id === destinationId && node.type === 'folder') {
            return { ...node, children: [itemToMove!, ...node.children] };
          }
          if (node.type === 'folder') {
            return { ...node, children: addTofolder(node.children) };
          }
          return node;
        });
      };
      setHistory(addTofolder(newHistoryAfterRemoval));
    }
    setItemToMove(null);
  };
  
  const handleStartMove = (id: string) => {
    const item = findNodeById(history, id);
    if (item) {
      setItemToMove(item);
    }
  };

  const sanitizeFilename = (name: string, extension: string = ''): string => {
    const sanitized = name
      .replace(/[<>:"/\\|?*]/g, '')
      .replace(/\s+/g, '_')
      .trim()
      .substring(0, 100);
    return extension ? `${sanitized || 'Untitled'}.${extension}` : (sanitized || 'Untitled');
  };

  const handleExportItem = async (id: string, format: 'pdf' | 'md') => {
    document.body.style.cursor = 'wait';
    try {
      const item = findNodeById(history, id);
      if (!item) return;

      if (format === 'pdf') {
        if (item.type === 'chat') {
          const chat = item as ChatHistoryItem;
          const filename = sanitizeFilename(chat.title, 'pdf');
  
          const printContainer = document.createElement('div');
          printContainer.style.position = 'absolute';
          printContainer.style.left = '-9999px';
          document.body.appendChild(printContainer);
  
          const PrintContent = () => (
            <div>
              <h1>{chat.title}</h1>
              {chat.turns.map((turn, index) => (
                <div key={index} className="conversation-turn-print">
                  {turn.prompt && <div className="prompt-print"><h2>Prompt</h2><pre>{turn.prompt}</pre></div>}
                  <div className="response-print">
                    <h2>Response</h2>
                    <ContentDisplay content={turn.responseContent} isLoading={false} />
                  </div>
                </div>
              ))}
            </div>
          );
  
          const root = ReactDOM.createRoot(printContainer);
          root.render(<PrintContent />);
  
          setTimeout(() => {
            const contentToPrint = printContainer.innerHTML;
            const printWindow = window.open('', '_blank');
            if (printWindow) {
              printWindow.document.write(`
                <html>
                  <head>
                    <title>${filename}</title>
                    <link rel="stylesheet" href="https://esm.sh/katex@0.16.10/dist/katex.min.css" />
                    <style>
                      body { font-family: sans-serif; line-height: 1.6; max-width: 800px; margin: 40px auto; }
                      @media print {
                        @page { margin: 1in; }
                        body { margin: 0; }
                        h1, h2 { page-break-after: avoid; }
                        .conversation-turn-print { page-break-inside: avoid; }
                      }
                      .conversation-turn-print { margin-bottom: 2rem; border-bottom: 1px solid #ccc; padding-bottom: 1rem; }
                      .prompt-print pre { white-space: pre-wrap; background-color: #f0f0f0; padding: 1rem; border-radius: 5px; }
                      h1, h2 { border-bottom: 1px solid #eee; padding-bottom: 0.5rem; }
                      pre { background-color: #f5f5f5; border-radius: 4px; padding: 1rem; overflow-x: auto; font-family: monospace; white-space: pre-wrap; word-wrap: break-word; }
                      :not(pre) > code { background-color: #f5f5f5; border-radius: 4px; padding: 0.2em 0.4em; font-family: monospace; }
                      pre > code { background-color: transparent; padding: 0; }
                    </style>
                  </head>
                  <body>${contentToPrint}</body>
                </html>
              `);
              printWindow.document.close();
              printWindow.focus();
              setTimeout(() => {
                printWindow.print();
                printWindow.close();
                root.unmount();
                document.body.removeChild(printContainer);
              }, 500);
            } else {
              root.unmount();
              document.body.removeChild(printContainer);
            }
          }, 200);
  
        } else if (item.type === 'folder') {
          const folder = item as HistoryFolder;
          const zip = new JSZip();
          const rootFolderName = sanitizeFilename(folder.title);
          const rootZipFolder = zip.folder(rootFolderName);
  
          if (!rootZipFolder) {
            console.error("Failed to create root folder in zip");
            return;
          }
  
          const addChildrenToZip = async (currentZipFolder: JSZip, children: HistoryNode[]) => {
            for (const child of children) {
              if (child.type === 'chat') {
                const chat = child as ChatHistoryItem;
                const filename = sanitizeFilename(chat.title, 'pdf');
  
                const printContainer = document.createElement('div');
                printContainer.style.position = 'absolute';
                printContainer.style.left = '-9999px';
                printContainer.style.width = '800px';
                document.body.appendChild(printContainer);
  
                const PrintContent = () => (
                  <div style={{ padding: '2rem' }}>
                    <h1>{chat.title}</h1>
                    {chat.turns.map((turn, index) => (
                      <div key={index} style={{ marginBottom: '2rem', borderBottom: '1px solid #ccc', paddingBottom: '1rem', pageBreakInside: 'avoid' }}>
                        {turn.prompt && <div><h2>Prompt</h2><pre style={{ whiteSpace: 'pre-wrap', backgroundColor: '#f0f0f0', padding: '1rem', borderRadius: '5px' }}>{turn.prompt}</pre></div>}
                        <div>
                          <h2>Response</h2>
                          <ContentDisplay content={turn.responseContent} isLoading={false} />
                        </div>
                      </div>
                    ))}
                  </div>
                );
  
                const root = ReactDOM.createRoot(printContainer);
                await new Promise<void>(resolve => {
                  root.render(<PrintContent />);
                  setTimeout(resolve, 300);
                });
  
                const pdfBlob = await html2pdf().from(printContainer).set({
                  margin: 1,
                  filename: filename,
                  image: { type: 'jpeg', quality: 0.98 },
                  html2canvas: { scale: 2, useCORS: true },
                  jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
                }).outputPdf('blob');
  
                currentZipFolder.file(filename, pdfBlob);
  
                root.unmount();
                document.body.removeChild(printContainer);
              } else if (child.type === 'folder') {
                const subFolderName = sanitizeFilename(child.title);
                const subFolderZip = currentZipFolder.folder(subFolderName);
                if (subFolderZip) {
                  await addChildrenToZip(subFolderZip, child.children);
                }
              }
            }
          };
  
          await addChildrenToZip(rootZipFolder, folder.children);
  
          const blob = await zip.generateAsync({ type: 'blob' });
          const filename = sanitizeFilename(folder.title, 'zip');
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(link.href);
        }
      } else if (format === 'md') {
        if (item.type === 'chat') {
            const chat = item as ChatHistoryItem;
            const filename = sanitizeFilename(chat.title, 'md');

            let markdownContent = `# ${chat.title}\n\n`;
            chat.turns.forEach((turn, index) => {
                markdownContent += `## Turn ${index + 1}\n\n`;
                if (turn.prompt) {
                    markdownContent += `### Prompt\n\n\`\`\`\n${turn.prompt}\n\`\`\`\n\n`;
                }
                if (turn.responseContent) {
                    markdownContent += `### Response\n\n${turn.responseContent}\n\n`;
                }
                markdownContent += `---\n\n`;
            });
            
            const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
        } else if (item.type === 'folder') {
            const folder = item as HistoryFolder;
            const zip = new JSZip();
            const rootFolderName = sanitizeFilename(folder.title);
            const rootZipFolder = zip.folder(rootFolderName);

            if (!rootZipFolder) {
              console.error("Failed to create root folder in zip");
              return;
            }

            const addChildrenToZip = async (currentZipFolder: JSZip, children: HistoryNode[]) => {
                for (const child of children) {
                    if (child.type === 'chat') {
                        const chat = child as ChatHistoryItem;
                        const filename = sanitizeFilename(chat.title, 'md');
                        
                        let markdownContent = `# ${chat.title}\n\n`;
                        chat.turns.forEach((turn, index) => {
                            markdownContent += `## Turn ${index + 1}\n\n`;
                            if (turn.prompt) {
                                markdownContent += `### Prompt\n\n\`\`\`\n${turn.prompt}\n\`\`\`\n\n`;
                            }
                            if (turn.responseContent) {
                                markdownContent += `### Response\n\n${turn.responseContent}\n\n`;
                            }
                            markdownContent += `---\n\n`;
                        });
                      
                        currentZipFolder.file(filename, markdownContent);
                    } else if (child.type === 'folder') {
                        const subFolderName = sanitizeFilename(child.title);
                        const subFolderZip = currentZipFolder.folder(subFolderName);
                        if (subFolderZip) {
                            await addChildrenToZip(subFolderZip, child.children);
                        }
                    }
                }
            };

            await addChildrenToZip(rootZipFolder, folder.children);

            const blob = await zip.generateAsync({ type: 'blob' });
            const filename = sanitizeFilename(folder.title, 'zip');
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
        }
      }
    } finally {
      document.body.style.cursor = 'default';
    }
  };

  const handleToggleSidebar = () => setIsSidebarCollapsed(prev => !prev);
  const handleToggleRightSidebar = () => {
    // Prevent closing right sidebar if a file is being viewed
    if (viewingFile) return;
    setIsRightSidebarCollapsed(prev => !prev);
  }
  
  const handleViewFile = (file: Attachment) => {
    setViewingFile(file);
    setIsSidebarCollapsed(true); // Auto-collapse left sidebar
    setIsRightSidebarCollapsed(false); // Open right sidebar to show viewer
  };

  const handleClearViewingFile = () => {
    setViewingFile(null);
    setIsRightSidebarCollapsed(true); // Auto-collapse right sidebar when done
  };

  // --- End History Management ---

  const handleMouseUp = () => {
    setTimeout(() => {
      const selection = window.getSelection();

      // FIX: Add robust checks for selection validity to prevent errors.
      if (!selection || selection.rangeCount === 0 || !selection.anchorNode) {
        setSelectedText('');
        setViewerSelectionText('');
        return;
      }
      
      const text = selection.toString().trim();
      
      // Clear all selections if there's no text
      if (!text) {
          setSelectedText('');
          setViewerSelectionText('');
          return;
      }
      
      let context = '';
      let isViewerSelection = false;
      const anchorNode = selection.anchorNode;

      // Check if selection is within the file viewer
      if (viewingFile && fileViewerContentRef.current?.contains(anchorNode)) {
          isViewerSelection = true;
          try {
            context = atob(viewingFile.data);
          } catch(e) {
            console.error("Failed to decode file content for context:", e);
            context = "Could not decode file content.";
          }
      // Check if selection is within the main chat content
      } else if (contentRef.current?.contains(anchorNode)) {
          const parentWithResponse = (anchorNode.parentElement as HTMLElement)?.closest('.response-turn-container');
          context = parentWithResponse ? (parentWithResponse as HTMLElement).innerText : (activeChat?.turns.map(t => t.responseContent).join('\n') || '');
      } else {
          // Selection is outside designated areas, clear everything
          setSelectedText('');
          setViewerSelectionText('');
          return;
      }
      
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Set state for the floating toolbar for all valid selections
      setSelectedText(text); 
      setActionContext(context);
      setToolbarPosition({
        top: rect.top,
        left: rect.left + rect.width / 2,
      });

      // Set state for the docked toolbar ONLY if selection is from the viewer
      if (isViewerSelection) {
        setViewerSelectionText(text);
      } else {
        setViewerSelectionText('');
      }

    }, 10);
  };
  
  const handleSelectionAction = useCallback(async (action: SelectionAction) => {
    if (!selectedText) return;

    setToolbarPosition({ top: 0, left: 0 });
    setCurrentAction(action);
    setIsActionPopupOpen(true);
    setIsActionLoading(true);
    setActionChatHistory([]);

    try {
      const { chat, stream } = await createActionChatSession(action, selectedText, actionContext);
      setActionChatSession(chat);
      const actionTitle = action.charAt(0).toUpperCase() + action.slice(1);
      setActionChatHistory(prev => [...prev, { role: 'user', content: `${actionTitle}: ${selectedText}` }]);
      
      let accumulatedContent = '';
      for await (const chunk of stream) {
        accumulatedContent += chunk;
        setActionChatHistory(prev => {
          const lastEntry = prev[prev.length - 1];
          if (lastEntry && lastEntry.role === 'model') {
            return [...prev.slice(0, -1), { ...lastEntry, content: accumulatedContent }];
          }
          return [...prev, { role: 'model', content: accumulatedContent }];
        });
      }
    } catch (e: unknown) {
      console.error(e);
      setActionChatHistory(prev => [...prev, { role: 'model', content: 'Sorry, an error occurred while generating the response.' }]);
    } finally {
      setIsActionLoading(false);
    }
  }, [selectedText, actionContext]);
  
  const handleContextualActionClick = (action: SelectionAction) => {
    if (!viewerSelectionText || !viewingFile) return;

    const actionTextMap = {
        explain: "Explain the following text",
        rewrite: "Rewrite the following text",
        examples: "Provide examples for the following text",
        dissect: "Dissect the following text"
    };

    const formattedPrompt = `
Using the context from the document "${viewingFile.name}", please perform the following action:

**Action:** ${actionTextMap[action]}

**Selected Text:**
> ${viewerSelectionText.replace(/\n/g, '\n> ')}

Please provide your response in the main chat.
    `.trim();

    handleSubmit(formattedPrompt);

    // Clear selections after submitting to hide toolbars
    setViewerSelectionText('');
    setSelectedText('');
};


  const handleActionChatSubmit = useCallback(async (prompt: string, chatSession: Chat) => {
    setIsActionLoading(true);
    setActionChatHistory(prev => [...prev, { role: 'user', content: prompt }]);

    try {
      let accumulatedContent = '';
      for await (const chunk of streamActionChatMessage(chatSession, prompt)) {
        accumulatedContent += chunk;
        setActionChatHistory(prev => {
          const lastEntry = prev[prev.length - 1];
          if (lastEntry && lastEntry.role === 'model') {
            return [...prev.slice(0, -1), { ...lastEntry, content: accumulatedContent }];
          }
          return [...prev, { role: 'model', content: accumulatedContent }];
        });
      }
    } catch (e: unknown) {
      console.error(e);
      setActionChatHistory(prev => [...prev, { role: 'model', content: 'Sorry, an error occurred with your follow-up question.' }]);
    } finally {
      setIsActionLoading(false);
    }
  }, []);
  
  const handleCloseActionPopup = () => {
    setIsActionPopupOpen(false);
    setActionChatSession(null);
    setActionChatHistory([]);
    setCurrentAction(null);
  };

  const handleDeleteTurn = (turnIndex: number) => {
    if (!activeChatId || isLoading) return;

    setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
        const chat = node as ChatHistoryItem;
        const newTurns = [...chat.turns];
        newTurns.splice(turnIndex, 1);
        return { ...chat, turns: newTurns };
    }));
  };

  const handleRegenerateLastResponse = useCallback(async () => {
    if (!activeChatId || !activeChat || activeChat.turns.length === 0 || isLoading) return;

    const lastTurn = activeChat.turns[activeChat.turns.length - 1];
    const previousTurns = activeChat.turns.slice(0, -1);
    
    setIsLoading(true);
    setError(null);
    setStreamingResponse('');
    setIsStreaming(true);

    const newTurn: Turn = {
        prompt: lastTurn.prompt,
        model: lastTurn.model,
        responseContent: '',
        sections: [],
        instructionId: lastTurn.instructionId,
    };
    
    setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
      const chat = node as ChatHistoryItem;
      return { ...chat, turns: [...previousTurns, newTurn] };
    }));

    const systemInstruction = instructions.find(i => i.id === lastTurn.instructionId)?.content || '';

    try {
      let accumulatedContent = '';
      // Use the chat's persistent attachments for regeneration
      for await (const chunk of streamChat(lastTurn.prompt, activeChat.attachments, lastTurn.model, previousTurns, systemInstruction)) {
        if (chunk.startsWith('Error:')) {
          throw new Error(chunk);
        }
        accumulatedContent += chunk;
        setStreamingResponse(accumulatedContent);
      }

      const finalSections = parseResponseToSections(accumulatedContent);
      
      setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
        const chat = node as ChatHistoryItem;
        const finalTurns = [...chat.turns];
        finalTurns[finalTurns.length - 1] = {
          ...newTurn,
          responseContent: accumulatedContent,
          sections: finalSections,
        };
        return { ...chat, turns: finalTurns };
      }));

    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
      setError(errorMessage);
      console.error(e);
      setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
        const chat = node as ChatHistoryItem;
        return { ...chat, turns: [...previousTurns, lastTurn] };
      }));
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
    }
  }, [activeChatId, activeChat, history, isLoading, instructions]);

  const handleAttachFiles = (files: FileList) => {
    if (!activeChatId) return;

    const filePromises = Array.from(files).map(file => {
      return new Promise<Attachment>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const base64Data = (e.target?.result as string).split(',')[1];
          resolve({
            name: file.name,
            mimeType: file.type,
            data: base64Data,
            size: file.size,
          });
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(filePromises).then(newAttachments => {
        if (!activeChat) return;
        const updatedAttachments = [...activeChat.attachments, ...newAttachments];
        setAttachments(updatedAttachments); // Update local state for immediate UI feedback
        setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
            const chat = node as ChatHistoryItem;
            return { ...chat, attachments: updatedAttachments };
        }));
    });
  };

  const handleRemoveAttachment = (index: number) => {
    if (!activeChatId || !activeChat) return;
    const updatedAttachments = activeChat.attachments.filter((_, i) => i !== index);
    setAttachments(updatedAttachments);
    setHistory(prev => updateNodeRecursively(prev, activeChatId, node => {
        const chat = node as ChatHistoryItem;
        return { ...chat, attachments: updatedAttachments };
    }));
  };

  const isFileViewerActive = viewingFile !== null;

  return (
    <div className={`app-container ${isSidebarCollapsed && !isFileViewerActive ? 'sidebar-collapsed' : ''} ${!isRightSidebarCollapsed ? 'right-sidebar-open' : 'right-sidebar-collapsed'} ${isFileViewerActive ? 'file-viewer-active' : ''}`} onMouseUp={handleMouseUp}>
      <HistoryPanel 
        history={history}
        activeChatId={activeChatId}
        renamingId={renamingId}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteItem={handleDeleteItem}
        onAddFolder={handleAddFolder}
        onToggleFolder={handleToggleFolder}
        onStartRename={setRenamingId}
        onConfirmRename={handleConfirmRename}
        onStartMove={handleStartMove}
        onExportItem={handleExportItem}
      />
      <button 
        className="sidebar-toggle-btn" 
        onClick={handleToggleSidebar}
        aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        &#x276E;
      </button>
      <div className="main-content-wrapper">
        <main className="content-main" ref={contentRef}>
            {!activeChatId && (
              <div className="welcome-message">
                <h2>Welcome to Math Tutor Neo</h2>
                <p>Start a new chat or select an existing one to begin.</p>
              </div>
            )}
            
            {activeChat && activeChat.turns.length === 0 && !isLoading && (
              <div className="welcome-message">
                <h2>New Chat</h2>
                <p>Hello Harsh!</p>
              </div>
            )}

            {activeChat && (
              <>
                {activeChat.turns.map((turn, index) => {
                  const isLastTurn = index === activeChat.turns.length - 1;
                  const contentToShow = isLastTurn && isStreaming ? streamingResponse : turn.responseContent;
                  const sectionsToShow = isLastTurn && isStreaming ? [] : turn.sections;
                  const instructionForTurn = instructions.find(i => i.id === turn.instructionId);

                  return (
                    <div key={index} className="conversation-turn">
                      {(turn.prompt || (index === 0 && activeChat.attachments && activeChat.attachments.length > 0)) && (
                        <>
                          {instructionForTurn && instructionForTurn.id !== 'none' && (
                            <div className="turn-instruction-display">
                              Instruction: <strong>{instructionForTurn.name}</strong>
                            </div>
                          )}
                          <PromptDisplay 
                            prompt={turn.prompt} 
                            attachments={index === 0 ? activeChat.attachments : []} 
                            onViewFile={handleViewFile} 
                          />
                        </>
                      )}
                      
                      <div className="response-turn-container">
                        <div className="response-actions">
                          <button onClick={() => navigator.clipboard.writeText(contentToShow)} className="icon-button" disabled={isStreaming || !contentToShow} title="Copy">
                              📋
                          </button>
                          {isLastTurn && !isStreaming && (
                              <button onClick={handleRegenerateLastResponse} className="icon-button" disabled={isLoading} title="Regenerate response">
                                  &#x21bb;
                              </button>
                          )}
                          <button onClick={() => handleDeleteTurn(index)} className="icon-button delete-button" disabled={isLoading} title="Delete turn">
                              🗑️
                          </button>
                        </div>
                        {(sectionsToShow.length > 0) ? (
                          <div className="sections-container">
                            {sectionsToShow.map((section) => {
                              const key = `${turn.prompt}-${section.title}`;
                              return (
                                <CollapsibleSection
                                  key={key}
                                  title={section.title}
                                  content={section.content}
                                />
                              );
                            })}
                          </div>
                        ) : (
                          contentToShow && (
                            <ContentDisplay 
                              content={contentToShow}
                              isLoading={isLastTurn && isStreaming}
                            />
                          )
                        )}
                      </div>
                    </div>
                  );
                })}

                {isLoading && activeChat.turns.length === 0 && <ThinkingIndicator message={thinkingMessage} />}

                {error && (
                  <div className="error-box">
                    <p>An Error Occurred</p>
                    <p>{error}</p>
                  </div>
                )}
              </>
            )}
        </main>

        {activeChatId && (
          <PromptInput 
            onSubmit={handleSubmit} 
            isLoading={isLoading}
            onAttachFiles={handleAttachFiles}
            instructions={instructions}
            activeInstructionId={activeInstructionId}
            onInstructionChange={setActiveInstructionId}
            viewerSelectionText={viewerSelectionText}
            onContextualAction={handleContextualActionClick}
            onClearViewerSelection={() => {
                setViewerSelectionText('');
                setSelectedText('');
            }}
          />
        )}
      </div>
      <RightSidebar
        isCollapsed={isRightSidebarCollapsed}
        onToggle={handleToggleRightSidebar}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        attachments={activeChat?.attachments || []}
        onRemoveAttachment={handleRemoveAttachment}
        onViewAttachment={handleViewFile}
        viewingFile={viewingFile}
        onClearViewingFile={handleClearViewingFile}
        fileViewerContentRef={fileViewerContentRef}
      />
      {selectedText && <SelectionToolbar position={toolbarPosition} onAction={handleSelectionAction} />}
      <ActionPopup 
        isOpen={isActionPopupOpen}
        onClose={handleCloseActionPopup}
        selectedText={selectedText}
        actionType={currentAction}
        actionChatHistory={actionChatHistory}
        isActionLoading={isActionLoading}
        onActionChatSubmit={handleActionChatSubmit}
        actionChatSession={actionChatSession}
      />
      {itemToMove && (
        <MoveModal 
          itemToMove={itemToMove}
          history={history}
          onClose={() => setItemToMove(null)}
          onMove={handleMoveItem}
        />
      )}
    </div>
  );
};
