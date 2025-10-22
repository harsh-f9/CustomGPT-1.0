/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import LoadingDots from './LoadingDots';

interface ThinkingIndicatorProps {
  message: string;
}

const ThinkingIndicator: React.FC<ThinkingIndicatorProps> = ({ message }) => {
  return (
    <div className="thinking-indicator">
      <p>{message}</p>
      <LoadingDots />
    </div>
  );
};

export default ThinkingIndicator;