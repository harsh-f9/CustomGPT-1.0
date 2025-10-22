/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useMemo } from 'react';
import ContentDisplay from './ContentDisplay';

interface CollapsibleSectionProps {
  title: string;
  content: string;
  level?: number; // ## is level 2, ### is 3, etc.
}

interface Subsection {
  title: string;
  content: string;
}

const parseSubsections = (content: string, level: number): { initialContent: string; subsections: Subsection[] } => {
  const nextLevel = level + 1;
  if (nextLevel > 6) { // Max markdown heading level
    return { initialContent: content, subsections: [] };
  }
  
  // Positive lookahead to split by the next heading level, keeping the delimiter
  const headingRegex = new RegExp(`(?=^#{${nextLevel}} .+$)`, 'm');
  const parts = content.split(headingRegex);
  
  const initialContent = parts[0]?.trim() ?? '';
  const subsections: Subsection[] = [];

  if (parts.length > 1) {
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i];
      const firstLineEnd = part.indexOf('\n');
      const title = (firstLineEnd !== -1 ? part.substring(0, firstLineEnd) : part)
        .replace(new RegExp(`^#{${nextLevel}} `), '')
        .trim();
      const subsectionContent = firstLineEnd !== -1 ? part.substring(firstLineEnd + 1).trim() : '';
      
      if (title) { // Ensure we have a title to avoid creating empty sections
        subsections.push({ title, content: subsectionContent });
      }
    }
  }

  return { initialContent, subsections };
};

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({ title, content, level = 2 }) => {
  // All sections are collapsed by default as requested
  const [isCollapsed, setIsCollapsed] = useState(true);

  const { initialContent, subsections } = useMemo(
    () => parseSubsections(content, level),
    [content, level]
  );

  const handleToggle = () => setIsCollapsed(prev => !prev);
  
  // Calculate indentation and font size based on nesting level
  const headerPaddingLeft = `${0.5 + (level - 2) * 1.5}rem`;
  const contentPaddingLeft = `${2.25 + (level - 2) * 1.5}rem`;
  const titleFontSize = `${Math.max(1.1 - (level - 2) * 0.1, 0.8)}em`;

  return (
    <section className="collapsible-section">
      <h2 className="collapsible-section-title" style={{ fontSize: titleFontSize }}>
        <button 
          className="collapsible-header" 
          onClick={handleToggle}
          aria-expanded={!isCollapsed}
          style={{ paddingLeft: headerPaddingLeft }}
        >
          <span className="collapsible-icon" aria-hidden="true"></span>
          <div className="collapsible-title-content">
            <ContentDisplay content={title} isLoading={false} />
          </div>
        </button>
      </h2>
      <div className={`collapsible-content-container ${isCollapsed ? 'collapsed' : ''}`}>
        <div className="collapsible-content-inner" style={{ paddingLeft: contentPaddingLeft }}>
          {initialContent && <ContentDisplay content={initialContent} isLoading={false} />}
          {subsections.map((sub, index) => (
            <CollapsibleSection
              key={`${title}-${index}`}
              title={sub.title}
              content={sub.content}
              level={level + 1}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default CollapsibleSection;