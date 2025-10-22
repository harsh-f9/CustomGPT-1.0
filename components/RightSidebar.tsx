/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { Instruction, Attachment } from '../App';
import FileViewerPanel from './FileViewerPanel';

interface RightSidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  selectedModel: string;
  onModelChange: (model: string) => void;
  attachments: Attachment[];
  onRemoveAttachment: (index: number) => void;
  onViewAttachment: (file: Attachment) => void;
  viewingFile: Attachment | null;
  onClearViewingFile: () => void;
  fileViewerContentRef: React.RefObject<HTMLDivElement>;
}

const RightSidebar: React.FC<RightSidebarProps> = ({
  isCollapsed,
  onToggle,
  selectedModel,
  onModelChange,
  attachments,
  onRemoveAttachment,
  onViewAttachment,
  viewingFile,
  onClearViewingFile,
  fileViewerContentRef,
}) => {
  return (
    <>
      <aside className={`right-sidebar ${isCollapsed && !viewingFile ? 'collapsed' : ''}`}>
        {viewingFile ? (
            <FileViewerPanel
                file={viewingFile}
                onBack={onClearViewingFile}
                contentRef={fileViewerContentRef}
            />
        ) : (
          <div className="right-sidebar-content">
            <h3>Model</h3>
            <select 
              id="math-model-select-sidebar"
              className="sidebar-selector" 
              value={selectedModel} 
              onChange={(e) => onModelChange(e.target.value)}
              aria-label="Select model"
            >
                <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
                <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
            </select>
            
            <h3>Attachments for Chat ({attachments.length})</h3>
            {attachments.length === 0 ? (
              <p style={{fontSize: '0.8em', color: '#6c757d'}}>Attach files using the 📎 button.</p>
            ) : (
              <ul className="attachments-list">
                {attachments.map((file, index) => (
                  <li key={index} className="attachment-list-item">
                    <span className="attachment-name" onClick={() => onViewAttachment(file)} title={file.name}>
                      {file.name}
                    </span>
                    <button 
                      className="attachment-remove-btn" 
                      onClick={() => onRemoveAttachment(index)}
                      aria-label={`Remove ${file.name}`}
                    >
                      &times;
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </aside>
      <button 
        className="right-sidebar-toggle-btn" 
        onClick={onToggle}
        aria-label={isCollapsed ? 'Open settings' : 'Close settings'}
      >
        &#x276E;
      </button>
    </>
  );
};

export default RightSidebar;