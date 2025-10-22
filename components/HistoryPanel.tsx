/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useRef, useEffect } from 'react';
import { HistoryNode } from '../App';

interface HistoryPanelProps {
  history: HistoryNode[];
  activeChatId: string | null;
  renamingId: string | null;
  onNewChat: (parentId: string | null) => void;
  onSelectChat: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onAddFolder: (parentId: string | null) => void;
  onToggleFolder: (id: string) => void;
  onStartRename: (id: string) => void;
  onConfirmRename: (id: string, newTitle: string) => void;
  onStartMove: (id: string) => void;
  onExportItem: (id: string, format: 'pdf' | 'md') => void;
}

interface HistoryTreeProps extends HistoryPanelProps {
  nodes: HistoryNode[];
  level: number;
}

const HistoryTree: React.FC<HistoryTreeProps> = (props) => {
  const { 
    nodes, 
    level,
    renamingId,
    onStartRename,
    onConfirmRename,
    onDeleteItem,
    onStartMove,
    onExportItem,
    onAddFolder,
    onNewChat
  } = props;
  
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  
  // Focus input when renaming starts
  useEffect(() => {
    if (renamingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [renamingId]);

  const handleMenuToggle = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setOpenMenuId(openMenuId === id ? null : id);
  };
  
  const handleStartRename = (e: React.MouseEvent, node: HistoryNode) => {
    e.stopPropagation();
    setRenameValue(node.title);
    onStartRename(node.id);
    setOpenMenuId(null);
  };

  const handleConfirmRename = (id: string) => {
    if (renameValue.trim()) {
      onConfirmRename(id, renameValue.trim());
    } else {
      onConfirmRename(id, 'Untitled'); // Or revert to original, but this is simpler
    }
  };

  const handleRenameKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter') {
      handleConfirmRename(id);
    } else if (e.key === 'Escape') {
      onConfirmRename(id, (props.history.find(n => n.id === id) as HistoryNode).title); // Revert
    }
  };
  
  const createMenu = (node: HistoryNode) => (
    <div className="context-menu" ref={menuRef} onClick={(e) => e.stopPropagation()}>
      {node.type === 'folder' && (
        <>
          <button onClick={(e) => { e.stopPropagation(); onNewChat(node.id); setOpenMenuId(null); }}>New Chat in Folder</button>
          <button onClick={(e) => { e.stopPropagation(); onAddFolder(node.id); setOpenMenuId(null); }}>New Subfolder</button>
        </>
      )}
      <button onClick={(e) => handleStartRename(e, node)}>Rename</button>
      <button onClick={(e) => { e.stopPropagation(); onStartMove(node.id); setOpenMenuId(null); }}>Move to...</button>
      <button onClick={(e) => { e.stopPropagation(); onExportItem(node.id, 'pdf'); setOpenMenuId(null); }}>
        {node.type === 'folder' ? 'Export as zip with PDFs' : 'Export as PDF'}
      </button>
      <button onClick={(e) => { e.stopPropagation(); onExportItem(node.id, 'md'); setOpenMenuId(null); }}>
        {node.type === 'folder' ? 'Export as zip with MDs' : 'Export as Markdown'}
      </button>
      <button onClick={(e) => { e.stopPropagation(); onDeleteItem(node.id); setOpenMenuId(null); }} className="delete">Delete</button>
    </div>
  );

  return (
    <ul className="history-list" style={{paddingLeft: level > 0 ? '1rem' : '0'}}>
      {nodes.map((node) => {
        const isRenaming = renamingId === node.id;
        
        return (
          <li key={node.id} className={`history-item-container ${node.type}`}>
            <div 
              className={`history-item-base ${node.id === props.activeChatId ? 'active' : ''}`} 
              onClick={() => {
                if (node.type === 'chat') props.onSelectChat(node.id);
                if (node.type === 'folder') props.onToggleFolder(node.id);
              }}
              title={node.title}
            >
              <div className="history-item-content">
                {node.type === 'folder' && (
                  <span className={`folder-toggle-icon ${node.isOpen ? 'open' : ''}`} aria-hidden="true">&#x276F;</span>
                )}
                {isRenaming ? (
                  <input
                    ref={inputRef}
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => handleConfirmRename(node.id)}
                    onKeyDown={(e) => handleRenameKeyDown(e, node.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="rename-input"
                  />
                ) : (
                  <span className="history-item-title">{node.title}</span>
                )}
              </div>

              {!isRenaming && (
                <button
                  className={`options-btn ${openMenuId === node.id ? 'menu-open' : ''}`}
                  onClick={(e) => handleMenuToggle(e, node.id)}
                  aria-label={`Options for ${node.title}`}
                >
                  &#x22EE;
                </button>
              )}
              {openMenuId === node.id && createMenu(node)}
            </div>
            
            {node.type === 'folder' && node.isOpen && (
              <HistoryTree {...props} nodes={node.children} level={level + 1} />
            )}
          </li>
        );
      })}
    </ul>
  );
}


const HistoryPanel: React.FC<HistoryPanelProps> = (props) => {
  return (
    <aside className="history-panel">
      <div className="history-panel-header">
        <button className="new-chat-btn" onClick={() => props.onNewChat(null)}>
          + New Chat
        </button>
        <button className="new-folder-btn" onClick={() => props.onAddFolder(null)}>
          &#x1F4C1; New Folder
        </button>
      </div>
      <div className="history-list-container">
        <HistoryTree {...props} nodes={props.history} level={0} />
      </div>
    </aside>
  );
};

export default HistoryPanel;
