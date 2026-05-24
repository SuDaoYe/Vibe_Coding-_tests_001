// ============================================================
// AI Story Foundry — API 配置面板组件
// ============================================================

'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { ApiConfig } from '@/lib/useApiConfig';

interface ApiConfigPanelProps {
  config: ApiConfig;
  onUpdate: (partial: Partial<ApiConfig>) => void;
  onClear: () => void;
  hasCustomConfig: boolean;
}

const PRESET_MODELS = [
  { label: 'GPT-4o', value: 'gpt-4o' },
  { label: 'GPT-4o Mini', value: 'gpt-4o-mini' },
  { label: 'GPT-4 Turbo', value: 'gpt-4-turbo' },
  { label: 'DeepSeek Chat', value: 'deepseek-chat' },
  { label: 'DeepSeek Reasoner', value: 'deepseek-reasoner' },
  { label: 'Claude 3.5 Sonnet', value: 'claude-3-5-sonnet-20241022' },
  { label: 'Qwen-Max', value: 'qwen-max' },
  { label: 'Qwen-Plus', value: 'qwen-plus' },
  { label: 'GLM-4', value: 'glm-4' },
];

export function ApiConfigPanel({ config, onUpdate, onClear, hasCustomConfig }: ApiConfigPanelProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="w-full space-y-3">
      {/* 开关行 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Switch
            checked={expanded}
            onCheckedChange={setExpanded}
            className="data-[state=checked]:bg-amber-600"
          />
          <Label className="text-sm text-slate-400 font-serif cursor-pointer" onClick={() => setExpanded(!expanded)}>
            自定义 AI 接口
          </Label>
        </div>
        {hasCustomConfig && (
          <span className="text-xs text-amber-500/80 font-serif">已配置自定义接口</span>
        )}
      </div>

      {/* 配置表单 */}
      {expanded && (
        <div className="space-y-3 p-4 rounded-lg bg-slate-800/30 border border-amber-900/20">
          <p className="text-xs text-slate-500 font-serif mb-2">
            配置你自己的 OpenAI 兼容 API 端点。留空则使用内置 AI 服务。
          </p>

          <div className="space-y-1.5">
            <Label className="text-xs text-slate-400 font-serif">API 地址</Label>
            <Input
              value={config.api_endpoint}
              onChange={(e) => onUpdate({ api_endpoint: e.target.value })}
              placeholder="https://api.openai.com/v1/chat/completions"
              className="bg-slate-900/50 border-slate-700/50 text-slate-200 placeholder:text-slate-600 text-sm h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-slate-400 font-serif">API Key</Label>
            <Input
              type="password"
              value={config.api_key}
              onChange={(e) => onUpdate({ api_key: e.target.value })}
              placeholder="sk-..."
              className="bg-slate-900/50 border-slate-700/50 text-slate-200 placeholder:text-slate-600 text-sm h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-slate-400 font-serif">模型</Label>
            <div className="flex gap-2">
              <Input
                value={config.model}
                onChange={(e) => onUpdate({ model: e.target.value })}
                placeholder="gpt-4o"
                className="bg-slate-900/50 border-slate-700/50 text-slate-200 placeholder:text-slate-600 text-sm h-9 flex-1"
              />
              <select
                value={config.model}
                onChange={(e) => onUpdate({ model: e.target.value })}
                className="bg-slate-900/50 border border-slate-700/50 text-slate-200 text-sm h-9 px-2 rounded-md cursor-pointer"
              >
                <option value="">预设模型</option>
                {PRESET_MODELS.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
          </div>

          {hasCustomConfig && (
            <Button
              onClick={onClear}
              variant="ghost"
              size="sm"
              className="text-xs text-slate-500 hover:text-red-400 font-serif"
            >
              清除配置
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
