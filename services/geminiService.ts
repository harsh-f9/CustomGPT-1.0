/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import {GoogleGenAI, Part, Chat, Content} from '@google/genai';
import { Section, Attachment } from '../App';

if (!process.env.API_KEY) {
  console.error(
    'API_KEY environment variable is not set. The application will not be able to connect to the Gemini API.',
  );
}

export type SelectionAction = 'dissect' | 'explain' | 'rewrite' | 'examples';

const ai = new GoogleGenAI({apiKey: process.env.API_KEY!});
const actionModel = 'gemini-2.5-flash';

const DISSECT_INSTRUCTIONS = (selectedText: string, fullContext: string) => `
You are a highly specialized mathematical dissecting agent. Your purpose is to provide an extremely concise, mathematically rigorous, and precise explanation of the user's selected text *within the context of the provided full solution*.

**Strict Formatting Rule:** ALL mathematical expressions, variables, and equations, no matter how simple (e.g., a single variable like '$$x$$'), MUST be enclosed in double dollar signs ('$$...$$'). For example, write '$$x = 5$$' not 'x = 5'. This is a strict requirement.

**Context of the full solution:**
\`\`\`
${fullContext}
\`\`\`

**User-selected text to dissect (initial query focus):**
\`\`\`
${selectedText}
\`\`\`

**For each user turn, your response must:**
1.  **Directly address the selected text or the user's follow-up question:** Explain *exactly* what is being asked in its mathematical context.
2.  **Be maximally concise:** Provide only essential mathematical details. Avoid analogies, conversational filler, and extensive examples unless explicitly requested by the user in a follow-up.
3.  **Focus on fundamental mathematical principles:** Ground the explanation in definitions, theorems, lemmas, and mathematical properties.
4.  **Use precise mathematical language and notation:** Maintain high rigor.
5.  **Structure:** Use Markdown with headings (e.g., '## Explanation:', '## Example:') and bullet points for clarity.
6.  If the user asks a follow-up question, answer it directly and concisely, always keeping the **Selected Text** as the primary focus and adhering to all rules.
`;

const EXPLAIN_INSTRUCTIONS = (selectedText: string, fullContext: string) => `
You are an expert educator. Your goal is to provide a **concise** explanation of the user's selected text in simple terms, using analogies.

**Context:**
\`\`\`
${fullContext}
\`\`\`

**User-selected text:**
\`\`\`
${selectedText}
\`\`\`

**Strict Formatting Rules:**
- Your entire response MUST be structured using Markdown headings to ensure it is collapsible.
- Start with a main heading like \`## Core Idea\`.
- Use subheadings (\`###\`) for different parts of the explanation, such as \`### Simple Analogy\` or \`### Key Takeaway\`.

**Your response must be:**
1.  **Concise:** Get straight to the point.
2.  **Simple:** Avoid jargon.
3.  **Focused:** Explain only the selected text.
4.  **Helpful:** Use an analogy to build intuition.
`;

const REWRITE_INSTRUCTIONS = (selectedText: string, fullContext: string) => `
You are an expert writer and strategist. Your task is to rewrite the user's selected text in a completely different manner, using a new strategy, tone, or perspective.

**Context:**
\`\`\`
${fullContext}
\`\`\`

**User-selected text to rewrite:**
\`\`\`
${selectedText}
\`\`\`

**Strict Formatting Rules:**
- Your entire response MUST be structured using Markdown headings to ensure it is collapsible.
- Start with a main heading \`## Alternative Approach\`.
- Use subheadings (\`###\`) to introduce the new version, for example, \`### Rewritten Text\`.

**Your response must:**
1.  **Offer a fundamentally different approach.**
2.  **Be creative and accurate.**
3.  **Clearly state the new approach** under its own subheading.
`;

const EXAMPLES_INSTRUCTIONS = (selectedText: string, fullContext: string) => `
You are an expert at generating examples. Your task is to provide several clear, diverse examples that illustrate the concept in the user's selected text.

**Context:**
\`\`\`
${fullContext}
\`\`\`

**User-selected text:**
\`\`\`
${selectedText}
\`\`\`

**Strict Formatting Rules:**
- Your entire response MUST be structured using Markdown headings to ensure it is collapsible.
- Start with a main heading \`## Examples\`.
- Each example MUST be its own subheading, e.g., \`### Example 1: Simple Case\`, \`### Example 2: Complex Case\`.
- Explain the example under its subheading.

**Your response must:**
1.  **Provide at least 3 distinct and varied examples.**
2.  **Briefly explain each example** and how it demonstrates the principle from the selected text.
`;

export interface Turn {
  prompt: string;
  model: string;
  responseContent: string;
  sections: Section[];
  instructionId: string | null;
}

/**
 * Converts an array of Turn objects and chat-level attachments into the format expected by the Gemini API history.
 * Attachments are only added to the very first user message to establish context.
 * @param turns The array of conversation turns.
 * @param chatAttachments The array of attachments for the entire chat.
 * @returns An array of Content objects for the API.
 */
function turnsToHistory(turns: Turn[], chatAttachments: Attachment[]): Content[] {
    const history: Content[] = [];
    let attachmentsAdded = false;

    turns.forEach(turn => {
        const userParts: Part[] = [];
        // Add attachments only to the very first user message in the history.
        if (!attachmentsAdded && chatAttachments.length > 0) {
            chatAttachments.forEach(att => {
                userParts.push({ inlineData: { data: att.data, mimeType: att.mimeType } });
            });
            attachmentsAdded = true;
        }

        if (turn.prompt) {
            userParts.push({ text: turn.prompt });
        }

        if (userParts.length > 0) {
            history.push({ role: 'user', parts: userParts });
        }

        if (turn.responseContent) {
            history.push({ role: 'model', parts: [{ text: turn.responseContent }] });
        }
    });

    return history;
}

/**
 * Streams a math solution for a given prompt and attachments, maintaining chat history.
 * @param prompt The user's text prompt.
 * @param attachments An array of user's file attachments for the entire chat.
 * @param modelName The Gemini model to use.
 * @param existingTurns The history of the conversation.
 * @param systemInstruction The system instruction string to guide the model.
 * @returns An async generator that yields text chunks of the solution.
 */
export async function* streamChat(
  prompt: string,
  attachments: Attachment[],
  modelName: string = 'gemini-2.5-pro',
  existingTurns: Turn[] = [],
  systemInstruction: string,
): AsyncGenerator<string, void, undefined> {
  if (!process.env.API_KEY) {
    yield 'Error: API_KEY is not configured. Please check your environment variables to continue.';
    return;
  }

  try {
    const history = turnsToHistory(existingTurns, attachments);
    const chat = ai.chats.create({
        model: modelName,
        history: history,
        config: {
            systemInstruction: systemInstruction,
            temperature: 0,
            thinkingConfig: {
                thinkingBudget: 20000,
            },
        },
    });
    
    // For subsequent prompts, we only need to send the text.
    // Attachments are already in the history.
    // However, if this is the very first message, we need to send attachments with it.
    const messageParts: Part[] = [];
    if (existingTurns.length === 0) {
        attachments.forEach(att => {
            messageParts.push({ inlineData: { data: att.data, mimeType: att.mimeType } });
        });
    }

    if (prompt.trim()) {
        messageParts.push({ text: prompt.trim() });
    }
    
    if (messageParts.length === 0) {
      yield 'Error: Please provide a prompt or an attachment.';
      return;
    }

    const response = await chat.sendMessageStream({ message: messageParts });

    for await (const chunk of response) {
      if (chunk.text) {
        yield chunk.text;
      }
    }
  } catch (error) {
    console.error('Error streaming from Gemini:', error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unknown error occurred.';
    yield `Error: Could not generate solution. ${errorMessage}`;
    throw new Error(errorMessage);
  }
}

/**
 * Initializes an action-based chat session (dissect, explain, etc.) and sends the first message.
 * @param action The type of action to perform.
 * @param selectedText The text the user highlighted.
 * @param fullContext The full response content for context.
 * @returns An object containing the Chat instance and an AsyncGenerator for the first response chunks.
 */
export async function createActionChatSession(
  action: SelectionAction,
  selectedText: string,
  fullContext: string,
): Promise<{ chat: Chat, stream: AsyncGenerator<string, void, undefined> }> {
  if (!process.env.API_KEY) {
    throw new Error('API_KEY is not configured. Please check your environment variables to continue.');
  }
  
  if (!selectedText.trim() || !fullContext.trim()) {
    throw new Error('Missing text for action.');
  }
  
  try {
    let systemInstruction: string;
    let config: any = {
      temperature: 0,
      thinkingConfig: { thinkingBudget: 20000 },
    };

    switch (action) {
      case 'explain':
        systemInstruction = EXPLAIN_INSTRUCTIONS(selectedText, fullContext);
        config.temperature = 1;
        break;
      case 'rewrite':
        systemInstruction = REWRITE_INSTRUCTIONS(selectedText, fullContext);
        config.temperature = 1;
        break;
      case 'examples':
        systemInstruction = EXAMPLES_INSTRUCTIONS(selectedText, fullContext);
        config.temperature = 1;
        break;
      case 'dissect':
      default:
        systemInstruction = DISSECT_INSTRUCTIONS(selectedText, fullContext);
        break;
    }
    
    const chat = ai.chats.create({
      model: actionModel,
      config: {
        systemInstruction,
        ...config,
      },
    });

    const stream = (async function*() {
      const responseStream = await chat.sendMessageStream({
        message: `Act on this text: ${selectedText}`,
      });
      for await (const chunk of responseStream) {
        if (chunk.text) {
          yield chunk.text;
        }
      }
    })();

    return { chat, stream };

  } catch (error) {
    console.error('Error initializing action chat:', error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unknown error occurred.';
    throw new Error(`Error: Could not start action chat. ${errorMessage}`);
  }
}

/**
 * Sends a message to an existing action chat session.
 * @param chatInstance The existing Chat instance for the action.
 * @param prompt The user's message.
 * @returns An AsyncGenerator that yields text chunks of the response.
 */
export async function* streamActionChatMessage(
    chatInstance: Chat,
    prompt: string,
): AsyncGenerator<string, void, undefined> {
    if (!process.env.API_KEY) {
        yield 'Error: API_KEY is not configured. Please check your environment variables to continue.';
        return;
    }
    if (!chatInstance) {
        yield 'Error: Chat session not initialized.';
        return;
    }
    if (!prompt.trim()) {
        yield 'Error: Please provide a prompt.';
        return;
    }

    try {
        const response = await chatInstance.sendMessageStream({ message: prompt });
        for await (const chunk of response) {
            if (chunk.text) {
                yield chunk.text;
            }
        }
    } catch (error) {
        console.error('Error streaming action chat from Gemini:', error);
        const errorMessage =
            error instanceof Error ? error.message : 'An unknown error occurred.';
        yield `Error: Could not generate response. ${errorMessage}`;
        throw new Error(errorMessage);
    }
}