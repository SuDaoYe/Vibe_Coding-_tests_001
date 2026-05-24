// ============================================================
// AI Story Foundry — LLM Provider
// ============================================================

import { LLMClient, Config } from 'coze-coding-dev-sdk';

let llmClient: LLMClient | null = null;

function getLLMClient(): LLMClient {
  if (!llmClient) {
    const config = new Config();
    llmClient = new LLMClient(config);
  }
  return llmClient;
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMOptions {
  temperature?: number;
}

export async function chatCompletion(
  messages: LLMMessage[],
  options?: LLMOptions,
): Promise<string> {
  const client = getLLMClient();

  try {
    const result = await client.invoke(
      messages.map(m => ({
        role: m.role as 'system' | 'user' | 'assistant',
        content: m.content,
      })),
      {
        temperature: options?.temperature,
      },
    );

    if (result && result.content) {
      return result.content;
    }

    return '';
  } catch (error: unknown) {
    console.error('[LLM Provider] Chat completion error:', error);
    throw new Error(`LLM 调用失败: ${error instanceof Error ? error.message : '未知错误'}`);
  }
}

export async function chatCompletionStream(
  messages: LLMMessage[],
  onChunk: (chunk: string) => void,
  options?: LLMOptions,
): Promise<string> {
  const client = getLLMClient();

  try {
    let fullText = '';
    const stream = client.stream(
      messages.map(m => ({
        role: m.role as 'system' | 'user' | 'assistant',
        content: m.content,
      })),
      {
        temperature: options?.temperature,
      },
    );

    for await (const chunk of stream) {
      if (chunk.content) {
        const text = chunk.content.toString();
        fullText += text;
        onChunk(text);
      }
    }

    return fullText;
  } catch (error: unknown) {
    console.error('[LLM Provider] Stream chat error:', error);
    throw new Error(`LLM 流式调用失败: ${error instanceof Error ? error.message : '未知错误'}`);
  }
}

// Helper: generate structured JSON from LLM
export async function generateStructuredOutput<T>(
  systemPrompt: string,
  userPrompt: string,
  parseFn: (text: string) => T,
): Promise<T> {
  const messages: LLMMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  const response = await chatCompletion(messages, { temperature: 0.7 });

  try {
    const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/) ||
                      response.match(/\{[\s\S]*\}/) ||
                      response.match(/\[[\s\S]*\]/);
    
    if (jsonMatch) {
      const jsonStr = jsonMatch[1] || jsonMatch[0];
      return parseFn(jsonStr);
    }
    
    return parseFn(response);
  } catch {
    console.error('[LLM Provider] Failed to parse structured output:', response);
    throw new Error('AI 返回了无效的结构化数据');
  }
}
