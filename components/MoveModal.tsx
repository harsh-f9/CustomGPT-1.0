/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { HistoryNode, HistoryFolder } from '../App';

interface MoveModalProps {
  itemToMove: HistoryNode;
  history: HistoryNode[];
  onClose: () => void;
  onMove: (itemId: string, destinationId: string | null) => void;
}

interface FolderTreeProps {
  nodes: HistoryNode[];
  level: number;
  onSelectDestination: (id: string | null) => void;
  disabledIds: Set<string>;
}

const isDescendant = (folder: HistoryFolder, id: string): boolean => {
  if (folder.id === id) return true;
  for (const child of folder.children) {
    if (child.type === 'folder' && isDescendant(child, id)) {
      return true;
    }
    if (child.id === id) return true;
  }
  return false;
};

const getDisabledIds = (item: HistoryNode): Set<string> => {
  const ids = new Set<string>();
  ids.add(item.id);
  if (item.type === 'folder') {
    const addChildren = (folder: HistoryFolder) => {
      for (const child of folder.children) {
        ids.add(child.id);
        if (child.type === 'folder') {
          addChildren(child);
        }
      }
    };
    addChildren(item);
  }
  return ids;
};

const FolderTree: React.FC<FolderTreeProps> = ({ nodes, level, onSelectDestination, disabledIds }) => {
  return (
    <ul style={{ paddingLeft: level > 0 ? '1rem' : '0' }}>
      {nodes
        .filter(node => node.type === 'folder')
        .map(node => {
          const folder = node as HistoryFolder;
          const isDisabled = disabledIds.has(folder.id);
          return (
            <li key={folder.id} className="move-modal-item">
              <button onClick={() => onSelectDestination(folder.id)} disabled={isDisabled}>
                {folder.title}
              </button>
              {folder.children && folder.children.length > 0 && (
                <FolderTree
                  nodes={folder.children}
                  level={level + 1}
                  onSelectDestination={onSelectDestination}
                  disabledIds={disabledIds}
                />
              )}
            </li>
          );
      })}
    </ul>
  );
};


const MoveModal: React.FC<MoveModalProps> = ({ itemToMove, history, onClose, onMove }) => {
  const disabledIds = getDisabledIds(itemToMove);

  const handleSelectDestination = (destinationId: string | null) => {
    onMove(itemToMove.id, destinationId);
    onClose();
  };

  return (
    <div className="move-modal-overlay" onClick={onClose}>
      <div className="move-modal-content" onClick={(e) => e.stopPropagation()}>
        <h3>Move "{itemToMove.title}" to...</h3>
        <div className="move-modal-list">
          <ul style={{ paddingLeft: '0' }}>
            <li className="move-modal-item">
              <button onClick={() => handleSelectDestination(null)}>
                (Root Folder)
              </button>
            </li>
          </ul>
          <FolderTree 
            nodes={history}
            level={0}
            onSelectDestination={handleSelectDestination}
            disabledIds={disabledIds}
          />
        </div>
        <div className="move-modal-footer">
          <button onClick={onClose} className="cancel-btn">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default MoveModal;