/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useRef, useEffect } from 'react';

interface DissectionChatInputProps {
  onSubmit: (prompt: string) => void;
  isLoading: boolean;
}

const DissectionChatInput: React.FC<DissectionChatInputProps> = ({ onSubmit, isLoading }) => {
  const [prompt, setPrompt] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = 'auto';
      ta.style.height = `${ta.scrollHeight}px`;
    }
  }, [prompt]);

  const handleSubmit = (event: React.FormEvent | React.KeyboardEvent) => {
    event.preventDefault();
    if (prompt.trim() && !isLoading) {
      onSubmit(prompt.trim());
      setPrompt('');
    }
  };

  return (
    <div className="dissection-chat-input-wrapper">
      <form onSubmit={handleSubmit} className="dissection-chat-form">
        <textarea
          ref={textareaRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask a follow-up question..."
          className="dissection-chat-textarea"
          disabled={isLoading}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          rows={1}
        />
        <button type="submit" className="dissection-chat-submit-btn" disabled={isLoading || !prompt.trim()} aria-label="Send message">
          ➤
        </button>
      </form>
    </div>
  );
};

export default DissectionChatInput;