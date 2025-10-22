/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { SelectionAction } from '../services/geminiService';

interface SelectionToolbarProps {
  position: { top: number; left: number };
  onAction: (action: SelectionAction) => void;
}

const SelectionToolbar: React.FC<SelectionToolbarProps> = ({ position, onAction }) => {
  if (!position.top || !position.left) {
    return null;
  }

  const style: React.CSSProperties = {
    position: 'absolute',
    top: `${position.top}px`,
    left: `${position.left}px`,
    transform: 'translate(-50%, -120%)',
  };

  return (
    <div className="selection-toolbar" style={style}>
      <button onClick={() => onAction('dissect')}>Dissect</button>
      <button onClick={() => onAction('explain')}>Help me understand</button>
      <button onClick={() => onAction('rewrite')}>Rewrite</button>
      <button onClick={() => onAction('examples')}>Examples</button>
    </div>
  );
};

export default SelectionToolbar;