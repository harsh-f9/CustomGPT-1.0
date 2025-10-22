/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { SelectionAction } from '../services/geminiService';

interface ContextualActionToolbarProps {
  selectedText: string;
  onAction: (action: SelectionAction) => void;
  onClear: () => void;
}

const ContextualActionToolbar: React.FC<ContextualActionToolbarProps> = ({ selectedText, onAction, onClear }) => {
  const truncatedText = selectedText.length > 100 ? `${selectedText.substring(0, 100)}...` : selectedText;

  return (
    <div className="contextual-action-toolbar">
      <div className="contextual-action-text" title={selectedText}>
        Selected from file: "{truncatedText}"
      </div>
      <div className="contextual-action-buttons">
        <button onClick={() => onAction('explain')}>Explain</button>
        <button onClick={() => onAction('rewrite')}>Rewrite</button>
        <button onClick={() => onAction('examples')}>Examples</button>
        <button onClick={() => onAction('dissect')}>Dissect</button>
      </div>
      <button onClick={onClear} className="contextual-action-clear-btn" aria-label="Clear selection">&times;</button>
    </div>
  );
};

export default ContextualActionToolbar;