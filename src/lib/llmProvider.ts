// ============================================================
// AI Story Foundry — LLM Provider
// 支持 coze-coding-dev-sdk（默认）和 OpenAI 兼容 API（自定义配置）
// ============================================================

import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';
import type { NextRequest } from 'next/server';

// ---- 自定义 API 配置 ----

export interface CustomApiConfig {
  api_endpoint: string;  // e.g. https://api.openai.com/v1/chat/completions
  api_key: string;
  model: string;         // e.g. gpt-4o, deepseek-chat
}

export interface LLMCallOptions {
  temperature?: number;
  model?: string;
  custom_config?: CustomApiConfig;
  forward_headers?: Record<string, string>;
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

// ---- Coze SDK 模式 ----

function getLLMClient(forwardHeaders?: Record<string, string>): LLMClient {
  // 每次创建新实例以支持不同的 forward headers
  const config = new Config();
  return new LLMClient(config, forwardHeaders);
}

// ---- OpenAI 兼容模式 ----

/**
 * 自动补全 API 端点路径
 * 用户可能输入：
 *   https://api.openai.com/v1
 *   https://api.deepseek.com
 *   https://api.siliconflow.cn/v1
 * 需要自动追加 /chat/completions
 */
function normalizeApiEndpoint(endpoint: string): string {
  let url = endpoint.trim();

  // 移除末尾斜杠
  url = url.replace(/\/+$/, '');

  // 如果已经包含 /chat/completions，直接返回
  if (url.endsWith('/chat/completions')) {
    return url;
  }

  // 常见路径结尾：/v1, /v1beta1 等 → 追加 /chat/completions
  if (/\/v\d+$/i.test(url)) {
    return `${url}/chat/completions`;
  }

  // 其他情况（如 https://api.deepseek.com）→ 追加 /v1/chat/completions
  return `${url}/v1/chat/completions`;
}

async function openAICompletion(
  messages: LLMMessage[],
  config: CustomApiConfig,
  options?: { temperature?: number },
): Promise<string> {
  const endpoint = normalizeApiEndpoint(config.api_endpoint);

  const body = {
    model: config.model,
    messages: messages.map(m => ({ role: m.role, content: m.content })),
    temperature: options?.temperature ?? 0.7,
  };

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.api_key}`,
      },
      body: JSON.stringify(body),
    });
  } catch (fetchError: unknown) {
    const msg = fetchError instanceof Error ? fetchError.message : '未知网络错误';
    throw new Error(`API 连接失败，请检查地址是否正确: ${msg}`);
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    let hint = '';
    if (response.status === 404) {
      hint = '（地址未找到，请确认 API 地址格式，如 https://api.openai.com/v1）';
    } else if (response.status === 401) {
      hint = '（认证失败，请检查 API Key 是否正确）';
    } else if (response.status === 429) {
      hint = '（请求频率超限，请稍后重试）';
    }
    throw new Error(`API 调用失败 (${response.status})${hint}: ${errorText.slice(0, 200)}`);
  }

  const data = await response.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('自定义 API 返回了空内容');
  }
  return content;
}

async function openAIStream(
  messages: LLMMessage[],
  config: CustomApiConfig,
  onChunk: (chunk: string) => void,
  options?: { temperature?: number },
): Promise<string> {
  const endpoint = normalizeApiEndpoint(config.api_endpoint);

  const body = {
    model: config.model,
    messages: messages.map(m => ({ role: m.role, content: m.content })),
    temperature: options?.temperature ?? 0.7,
    stream: true,
  };

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.api_key}`,
      },
      body: JSON.stringify(body),
    });
  } catch (fetchError: unknown) {
    const msg = fetchError instanceof Error ? fetchError.message : '未知网络错误';
    throw new Error(`API 连接失败，请检查地址是否正确: ${msg}`);
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    let hint = '';
    if (response.status === 404) {
      hint = '（地址未找到，请确认 API 地址格式）';
    } else if (response.status === 401) {
      hint = '（认证失败，请检查 API Key）';
    }
    throw new Error(`API 调用失败 (${response.status})${hint}: ${errorText.slice(0, 200)}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('无法读取流式响应');

  const decoder = new TextDecoder();
  let fullText = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);
      if (data === '[DONE]') continue;

      try {
        const parsed = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) {
          fullText += content;
          onChunk(content);
        }
      } catch {
        // 忽略解析错误的行
      }
    }
  }

  return fullText;
}

// ---- 统一接口 ----

export async function chatCompletion(
  messages: LLMMessage[],
  options?: LLMCallOptions,
): Promise<string> {
  // 自定义 API 模式
  if (options?.custom_config?.api_endpoint && options.custom_config.api_key) {
    return openAICompletion(messages, options.custom_config, { temperature: options.temperature });
  }

  // Coze SDK 模式（默认）
  const client = getLLMClient(options?.forward_headers);

  try {
    const result = await client.invoke(
      messages.map(m => ({
        role: m.role as 'system' | 'user' | 'assistant',
        content: m.content,
      })),
      {
        temperature: options?.temperature,
        model: options?.model,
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
  options?: LLMCallOptions,
): Promise<string> {
  // 自定义 API 模式
  if (options?.custom_config?.api_endpoint && options.custom_config.api_key) {
    return openAIStream(messages, options.custom_config, onChunk, { temperature: options.temperature });
  }

  // Coze SDK 模式（默认）
  const client = getLLMClient(options?.forward_headers);

  try {
    let fullText = '';
    const stream = client.stream(
      messages.map(m => ({
        role: m.role as 'system' | 'user' | 'assistant',
        content: m.content,
      })),
      {
        temperature: options?.temperature,
        model: options?.model,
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

// Helper: 修复被截断的 JSON
export function repairJSON(text: string): string {
  let str = text.trim();
  
  // 移除 markdown 代码块包裹
  const codeBlockMatch = str.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (codeBlockMatch) {
    str = codeBlockMatch[1].trim();
  }

  // 尝试直接解析
  try {
    JSON.parse(str);
    return str;
  } catch {
    // 继续修复
  }

  // 尝试提取最外层的 { ... }
  const firstBrace = str.indexOf('{');
  if (firstBrace === -1) return str;
  
  // 从末尾找到最后一个完整的键值对
  // 策略：逐步移除尾部不完整的内容，直到 JSON 可解析
  let depth = 0;
  let lastCompletePos = -1;
  
  for (let i = firstBrace; i < str.length; i++) {
    const ch = str[i];
    if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 0) {
        // 找到完整的顶层对象
        const candidate = str.substring(firstBrace, i + 1);
        try {
          JSON.parse(candidate);
          return candidate;
        } catch {
          // 继续找
        }
      }
    }
    // 记录深度为1时的完整键值对位置
    if (depth === 1 && ch === ',' && i > 0) {
      lastCompletePos = i;
    }
  }

  // 如果没有找到完整的闭合括号，截断到最后一个完整键值对
  if (lastCompletePos > firstBrace) {
    const truncated = str.substring(firstBrace, lastCompletePos) + '\n}';
    try {
      JSON.parse(truncated);
      return truncated;
    } catch {
      // 继续尝试
    }
  }

  // 最后尝试：简单地关闭所有未闭合的括号
  let result = str.substring(firstBrace);
  let openBraces = 0;
  let openBrackets = 0;
  
  for (const ch of result) {
    if (ch === '{') openBraces++;
    else if (ch === '}') openBraces--;
    else if (ch === '[') openBrackets++;
    else if (ch === ']') openBrackets--;
  }

  // 移除尾部不完整的字符串
  result = result.replace(/"[^"\\]*$/, '');
  
  result += ']'.repeat(Math.max(0, openBrackets));
  result += '}'.repeat(Math.max(0, openBraces));

  return result;
}

// Helper: 从请求中提取 API 配置
export function extractApiConfig(request: NextRequest): {
  custom_config?: CustomApiConfig;
  forward_headers: Record<string, string>;
} {
  const forward_headers = HeaderUtils.extractForwardHeaders(request.headers);

  const custom_endpoint = request.headers.get('x-api-endpoint');
  const custom_key = request.headers.get('x-api-key');
  const custom_model = request.headers.get('x-api-model');

  if (custom_endpoint && custom_key) {
    return {
      custom_config: {
        api_endpoint: custom_endpoint,
        api_key: custom_key,
        model: custom_model || 'gpt-4o-mini',
      },
      forward_headers,
    };
  }

  return { forward_headers };
}

// Helper: generate structured JSON from LLM
export async function generateStructuredOutput<T>(
  systemPrompt: string,
  userPrompt: string,
  parseFn: (text: string) => T,
  options?: LLMCallOptions,
): Promise<T> {
  const messages: LLMMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  const response = await chatCompletion(messages, options);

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
