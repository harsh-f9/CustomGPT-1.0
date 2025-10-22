/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';


interface ContentDisplayProps {
  content: string;
  isLoading: boolean;
  className?: string;
}

const ContentDisplay: React.FC<ContentDisplayProps> = ({ content, isLoading, className }) => {
  return (
    <div className={`content-display ${className || ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        // FIX: The `linkTarget` prop is deprecated. Use the `components` prop to customize rendering of `a` tags to open in a new tab.
        components={{
          a: ({node, ...props}) => <a {...props} target="_blank" rel="noopener noreferrer" />,
        }}
      >
        {content}
      </ReactMarkdown>
      {isLoading && content.length > 0 && <span className="blinking-cursor">|</span>}
    </div>
  );
};

export default ContentDisplay;