/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useEffect } from 'react';
import { Instruction } from '../App';

interface InstructionManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  instructions: Instruction[];
  onSave: (instructions: Instruction[]) => void;
}

const InstructionManagerModal: React.FC<InstructionManagerModalProps> = ({ isOpen, onClose, instructions, onSave }) => {
  const [localInstructions, setLocalInstructions] = useState<Instruction[]>([]);
  const [selectedInstructionId, setSelectedInstructionId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Create a deep copy to avoid mutating the original state
      const instructionsCopy = JSON.parse(JSON.stringify(instructions));
      setLocalInstructions(instructionsCopy);
      if (instructionsCopy.length > 0) {
        setSelectedInstructionId(instructionsCopy[0].id);
      } else {
        setSelectedInstructionId(null);
      }
    }
  }, [isOpen, instructions]);

  const handleSelectInstruction = (id: string) => {
    setSelectedInstructionId(id);
  };

  const handleAddNew = () => {
    const newInstruction: Instruction = {
      id: `user-${Date.now()}`,
      name: 'New Instruction',
      content: '',
    };
    setLocalInstructions(prev => [...prev, newInstruction]);
    setSelectedInstructionId(newInstruction.id);
  };

  const handleUpdate = (field: 'name' | 'content', value: string) => {
    if (!selectedInstructionId) return;
    setLocalInstructions(prev => prev.map(inst => 
      inst.id === selectedInstructionId ? { ...inst, [field]: value } : inst
    ));
  };

  const handleDelete = () => {
    if (!selectedInstructionId || selectedInstruction?.isDefault) return;
    
    setLocalInstructions(prev => {
        const filtered = prev.filter(inst => inst.id !== selectedInstructionId);
        if (filtered.length > 0) {
            setSelectedInstructionId(filtered[0].id);
        } else {
            setSelectedInstructionId(null);
        }
        return filtered;
    });
  };

  const handleSave = () => {
    onSave(localInstructions);
  };

  if (!isOpen) {
    return null;
  }

  const selectedInstruction = localInstructions.find(i => i.id === selectedInstructionId);

  return (
    <div className="instruction-modal-overlay" onClick={onClose}>
      <div className="instruction-modal" onClick={e => e.stopPropagation()}>
        <header className="instruction-modal-header">
          <h2>Instruction Manager</h2>
          <button className="dissection-popup-close-btn" onClick={onClose}>&times;</button>
        </header>
        <main className="instruction-modal-main">
          <div className="instruction-list-panel">
            <ul className="instruction-list">
              {localInstructions.map(inst => (
                <li key={inst.id} className="instruction-list-item">
                  <button
                    className={inst.id === selectedInstructionId ? 'active' : ''}
                    onClick={() => handleSelectInstruction(inst.id)}
                  >
                    {inst.name}
                  </button>
                </li>
              ))}
            </ul>
            <div className="instruction-list-footer">
              <button className="new-instruction-btn" onClick={handleAddNew}>+ New Instruction</button>
            </div>
          </div>
          <div className="instruction-editor-panel">
            {selectedInstruction ? (
              <>
                <div className="form-group">
                  <label htmlFor="instruction-name">Name</label>
                  <input
                    id="instruction-name"
                    type="text"
                    value={selectedInstruction.name}
                    onChange={e => handleUpdate('name', e.target.value)}
                  />
                </div>
                <div className="form-group" style={{ flexGrow: 1 }}>
                  <label htmlFor="instruction-content">Content</label>
                  <textarea
                    id="instruction-content"
                    value={selectedInstruction.content}
                    onChange={e => handleUpdate('content', e.target.value)}
                    placeholder="Enter the system instruction for the AI..."
                  />
                </div>
              </>
            ) : (
                <p>No instruction selected. Create a new one to get started.</p>
            )}
          </div>
        </main>
        <footer className="instruction-modal-footer">
            <div>
                {selectedInstruction && !selectedInstruction.isDefault && (
                    <button className="delete-btn" onClick={handleDelete}>Delete</button>
                )}
            </div>
            <div className='footer-actions'>
                <button onClick={onClose}>Cancel</button>
                <button className="save-btn" onClick={handleSave}>Save & Close</button>
            </div>
        </footer>
      </div>
    </div>
  );
};

export default InstructionManagerModal;