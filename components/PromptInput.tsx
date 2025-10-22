/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useRef, useEffect } from 'react';
import { Instruction } from '../App';
import ContextualActionToolbar from './ContextualActionToolbar';
import { SelectionAction } from '../services/geminiService';

interface PromptInputProps {
    onSubmit: (prompt: string) => void;
    isLoading: boolean;
    onAttachFiles: (files: FileList) => void;
    instructions: Instruction[];
    activeInstructionId: string;
    onInstructionChange: (id: string) => void;
    viewerSelectionText: string;
    onContextualAction: (action: SelectionAction) => void;
    onClearViewerSelection: () => void;
}

const PromptInput: React.FC<PromptInputProps> = ({ 
    onSubmit, 
    isLoading, 
    onAttachFiles,
    instructions,
    activeInstructionId,
    onInstructionChange,
    viewerSelectionText,
    onContextualAction,
    onClearViewerSelection,
}) => {
    const [prompt, setPrompt] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Auto-resize textarea height
    useEffect(() => {
        const ta = textareaRef.current;
        if (ta) {
            ta.style.height = 'auto';
            const scrollHeight = ta.scrollHeight;
            ta.style.height = `${scrollHeight}px`;
        }
    }, [prompt]);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
            onAttachFiles(event.target.files);
        }
        // Clear the input value to allow selecting the same file again
        event.target.value = '';
    };
    
    const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
        if (event.clipboardData.files.length > 0) {
            event.preventDefault();
            onAttachFiles(event.clipboardData.files);
        }
    };

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        if ((prompt.trim()) && !isLoading) {
            onSubmit(prompt.trim());
            setPrompt('');
        }
    };

    return (
        <footer className="prompt-footer">
             {viewerSelectionText && (
                <ContextualActionToolbar 
                    selectedText={viewerSelectionText}
                    onAction={onContextualAction}
                    onClear={onClearViewerSelection}
                />
            )}
            <form onSubmit={handleSubmit} className="prompt-form">
                <div className="prompt-input-wrapper">
                    <textarea
                        ref={textareaRef}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onPaste={handlePaste}
                        placeholder="Ask or paste an image..."
                        className="prompt-textarea"
                        disabled={isLoading}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSubmit(e);
                            }
                        }}
                        rows={1}
                    />
                     <div className="prompt-input-controls">
                        <select
                        id="instruction-select-prompt"
                        className="instruction-selector"
                        value={activeInstructionId}
                        onChange={(e) => onInstructionChange(e.target.value)}
                        aria-label="Select instruction"
                        title="Select instruction for the next prompt"
                        >
                        {instructions.map(instruction => (
                            <option key={instruction.id} value={instruction.id}>
                            {instruction.name}
                            </option>
                        ))}
                        </select>
                    </div>
                </div>
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*,application/pdf,text/plain,text/markdown"
                    style={{ display: 'none' }}
                    multiple
                />
                <button type="button" onClick={() => fileInputRef.current?.click()} className="attach-btn" disabled={isLoading} aria-label="Attach files">
                    📎
                </button>
                <button type="submit" className="submit-btn" disabled={isLoading || !prompt.trim()} aria-label="Submit prompt">
                    ➤
                </button>
            </form>
        </footer>
    );
};

export default PromptInput;