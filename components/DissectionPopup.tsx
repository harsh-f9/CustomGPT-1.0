/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState } from 'react';
import ContentDisplay from './ContentDisplay';
import LoadingDots from './LoadingDots';
import DissectionChatInput from './DissectionChatInput';
import { Chat } from '@google/genai';
import { SelectionAction } from '../services/geminiService';

interface ActionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  selectedText: string;
  actionType: SelectionAction | null;
  actionChatHistory: { role: 'user' | 'model'; content: string }[];
  isActionLoading: boolean;
  onActionChatSubmit: (prompt: string, chatSession: Chat) => void;
  actionChatSession: Chat | null;
}

const getPopupTitle = (action: SelectionAction | null): string => {
  switch (action) {
    case 'dissect':
      return 'Deeper Dive: Dissecting Selected Text';
    case 'explain':
      return 'Help Me Understand';
    case 'rewrite':
      return 'Rewrite Text';
    case 'examples':
      return 'Examples';
    default:
      return 'Action';
  }
};

const ActionPopup: React.FC<ActionPopupProps> = ({ 
  isOpen, 
  onClose, 
  selectedText,
  actionType,
  actionChatHistory, 
  isActionLoading,
  onActionChatSubmit,
  actionChatSession
}) => {
  const [isQuoteCollapsed, setIsQuoteCollapsed] = useState(true);

  if (!isOpen) {
    return null;
  }

  const fullActionContent = actionChatHistory.map(entry => {
    const roleLabel = entry.role === 'user' ? '**You:** ' : '';
    return `${roleLabel}${entry.content}`;
  }).join('\n\n---\n\n');

  const handleChatSubmit = (prompt: string) => {
      if (actionChatSession) {
          onActionChatSubmit(prompt, actionChatSession);
      }
  };

  return (
    <div className="dissection-popup-overlay" onClick={onClose}>
      <div className="dissection-popup" onClick={(e) => e.stopPropagation()}>
        <button className="dissection-popup-close-btn" onClick={onClose} aria-label="Close view">&times;</button>
        <h3>{getPopupTitle(actionType)}</h3>
        <div className="collapsible-quote">
          <button
            className="collapsible-header"
            onClick={() => setIsQuoteCollapsed(!isQuoteCollapsed)}
            aria-expanded={!isQuoteCollapsed}
          >
            <span className="collapsible-icon" aria-hidden="true"></span>
            <span>You selected...</span>
          </button>
          <div className={`collapsible-content-container ${isQuoteCollapsed ? 'collapsed' : ''}`}>
            <div className="collapsible-content-inner">
              <blockquote>{selectedText}</blockquote>
            </div>
          </div>
        </div>
        <div className="dissection-popup-content">
          {isActionLoading && actionChatHistory.length === 0 && <LoadingDots />}
          <ContentDisplay 
            content={fullActionContent} 
            isLoading={isActionLoading} 
            className="dissection-content-display"
          />
          {isActionLoading && actionChatHistory.length > 0 && <span className="blinking-cursor">|</span>}
        </div>
        <DissectionChatInput 
            onSubmit={handleChatSubmit} 
            isLoading={isActionLoading} 
        />
      </div>
    </div>
  );
};

export default ActionPopup;