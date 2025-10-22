/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { Attachment } from '../App';

interface PromptDisplayProps {
  prompt: string;
  attachments: Attachment[];
  onViewFile: (file: Attachment) => void;
}

const PromptDisplay: React.FC<PromptDisplayProps> = ({ prompt, attachments, onViewFile }) => {

  const getFileEmoji = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return '🖼️';
    if (mimeType === 'application/pdf') return '📄';
    if (mimeType === 'text/markdown') return '📝';
    if (mimeType.startsWith('text/')) return 'TXT';
    return '📎';
  };

  return (
    <div className="prompt-display">
      <p>{prompt}</p>
      {attachments && attachments.length > 0 && (
        <div className="prompt-attachments">
          {attachments.map((att, index) => (
            <div key={index} className="attachment-item" onClick={() => onViewFile(att)} title={`View ${att.name}`}>
              {getFileEmoji(att.mimeType)} {att.name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PromptDisplay;