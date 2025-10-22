/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Attachment } from '../App';

interface FileViewerPanelProps {
  file: Attachment;
  onBack: () => void;
  contentRef: React.RefObject<HTMLDivElement>;
}

const FileViewerPanel: React.FC<FileViewerPanelProps> = ({ file, onBack, contentRef }) => {
  
  const renderContent = () => {
    const dataUrl = `data:${file.mimeType};base64,${file.data}`;

    if (file.mimeType.startsWith('text/')) {
      try {
        const textContent = atob(file.data);
        if (file.mimeType === 'text/markdown') {
          return <ReactMarkdown>{textContent}</ReactMarkdown>;
        }
        return <pre>{textContent}</pre>;
      } catch (e) {
        console.error("Base64 decoding error:", e);
        return <p>Error: Could not decode file content.</p>;
      }
    }

    if (file.mimeType === 'application/pdf') {
      return <iframe src={dataUrl} title={file.name} />;
    }
    
    if (file.mimeType.startsWith('image/')) {
        return <img src={dataUrl} alt={file.name} />;
    }

    return <p>This file type cannot be previewed.</p>;
  };

  return (
    <div className="file-viewer-panel">
      <header className="file-viewer-header">
        <button className="file-viewer-back-btn" onClick={onBack} aria-label="Back to history">
          &#x2190;
        </button>
        <h3 title={file.name}>{file.name}</h3>
      </header>
      <div className="file-viewer-content" ref={contentRef}>
        {renderContent()}
      </div>
    </div>
  );
};

export default FileViewerPanel;
