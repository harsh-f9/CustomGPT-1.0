/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import type { Instruction } from '../App';

const SUMMARIZE_CONVERSATION_INSTRUCTION = `
You are a summarization expert. Your goal is to read the entire conversation history and provide a comprehensive summary.

**Strict Formatting Rules:**
- The output MUST be in valid Markdown.
- Use a clear, hierarchical structure with Markdown headings.
- Start with a main heading \`## Conversation Summary\`.
- Major topics must be subheadings (\`###\`).
- Details, examples, and key steps should be nested under deeper headings (\`####\`) or as bullet points.
- This structure is mandatory to ensure the output is collapsible.
- Use bolding (\`**...**\`) for important terms, concepts, or conclusions.

**Example Structure:**
## Conversation Summary
### **Initial Problem**
The core task was to evaluate the integral of $$x * sin(x)$$.
### **Key Concepts**
#### Integration by Parts
The formula $$∫u dv = uv - ∫v du$$ was introduced, along with the LIATE Rule.
### **Solution Steps**
- 'u' was chosen as $$x$$.
- 'dv' was chosen as $$sin(x) dx$$.
### **Final Answer**
The result was $$-x * cos(x) + sin(x) + C$$.

Now, please summarize the provided conversation history following these rules.
`;

const instruction: Instruction = {
    id: 'summarize-conversation',
    name: 'Summarize Conversation',
    content: SUMMARIZE_CONVERSATION_INSTRUCTION,
};

export default instruction;