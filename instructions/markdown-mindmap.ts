/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import type { Instruction } from '../App';

const MARKDOWN_MINDMAP_INSTRUCTION = `
You are a mindmap generation expert. Your task is to analyze the entire conversation history and generate a **highly concise, flowchart-style mindmap** of the key concepts, strategies, and solutions. Be as least verbose as possible.

**Strict Formatting Rules:**
- The entire output MUST be in valid Markdown.
- The structure must be hierarchical, using Markdown headings.
- The main heading MUST be \`## Mindmap\`.
- Major topics must be subheadings (\`###\`).
- Details and sub-points must be nested under deeper headings (\`####\`) or as concise bullet points.
- Use bolding (\`**...**\`) to highlight key terms. This output is for a collapsible display.

**Example Structure:**
## Mindmap
### **Concept A**
#### Sub-concept A1
- Key Detail
### **Strategy B**
#### Step 1
#### Step 2

Analyze the provided conversation history and create this structured, concise mindmap.
`;

const instruction: Instruction = {
    id: 'markdown-mindmap',
    name: 'Create Markdown Mindmap',
    content: MARKDOWN_MINDMAP_INSTRUCTION,
};

export default instruction;