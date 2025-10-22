/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import type { Instruction } from '../App';
import mathTutorNeoInstruction from '../instructions/math-tutor-neo';
import test2Instruction from '../instructions/test2';
import markdownMindmapInstruction from '../instructions/markdown-mindmap';
import summarizeConversationInstruction from '../instructions/summarize-conversation';
import quizMeInstruction from '../instructions/quiz-me';

/**
 * Loads all available instructions.
 * To add a new instruction:
 * 1. Create a new file in the `../instructions` directory (e.g., `my-instruction.ts`).
 * 2. The file must export an `Instruction` object as its default export.
 * 3. Import the new instruction file here and add it to the `allInstructions` array.
 * @returns A promise that resolves to an array of `Instruction` objects.
 */
export const loadInstructions = async (): Promise<Instruction[]> => {
  const allInstructions: Instruction[] = [
    mathTutorNeoInstruction,
    test2Instruction,
    markdownMindmapInstruction,
    summarizeConversationInstruction,
    quizMeInstruction,
    // To add more instructions, import them and add them to this array.
  ];

  // Validate instructions
  const validInstructions = allInstructions.filter(instruction => {
    if (instruction && instruction.name && instruction.content) {
      if (!instruction.id) {
          console.warn(`Instruction "${instruction.name}" is missing an ID.`);
          instruction.id = `instr-${instruction.name.replace(/\s+/g, '-')}-${Date.now()}`;
      }
      return true;
    } else {
      console.warn(`An invalid instruction object was found and ignored.`);
      return false;
    }
  });
  
  // Sort instructions alphabetically.
  validInstructions.sort((a, b) => a.name.localeCompare(b.name));

  const noneInstruction: Instruction = {
    id: 'none',
    name: 'None (no instruction)',
    content: ''
  };

  return [noneInstruction, ...validInstructions];
};