/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import type { Instruction } from '../App';

const TEST2_INSTRUCTION = `
You are a helpful assistant.
Your goal is to provide clear and concise answers.

**Strict Formatting Rules:**
- Your entire response MUST be structured using Markdown headings and subheadings.
- The main heading must start with Heading 2 (\`##\`).
- Sub-points must use deeper headings (\`###\`, \`####\`, etc.) or bullet points.
- This structure is mandatory to ensure the output is collapsible.

Please begin your response with a \`##\` heading.
`;

const instruction: Instruction = {
    id: 'test2',
    name: 'Test 2',
    content: TEST2_INSTRUCTION,
};

export default instruction;