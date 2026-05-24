// ============================================================
// AI Story Foundry — API 配置面板组件
// 支持 OpenAI 兼容 API 端点配置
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

export function ApiConfigPanel({ config, onUpdate, onClear, hasCustomConfig }: ApiConfigPanelProps) {
  const [expanded, setExpanded] = useState(hasCustomConfig);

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
        {hasCustomConfig && !expanded && (
          <span className="text-xs text-amber-500/80 font-serif">已配置</span>
        )}
      </div>

      {/* 配置表单 */}
      {expanded && (
        <div className="space-y-3 p-4 rounded-lg bg-slate-800/30 border border-amber-900/20">
          <p className="text-xs text-slate-500 font-serif mb-2">
            配置你自己的 OpenAI 兼容 API。留空则使用内置 AI 服务。
            支持所有兼容 OpenAI 格式的服务商。
          </p>

          <div className="space-y-1.5">
            <Label className="text-xs text-slate-400 font-serif">
              API 地址
              <span className="text-slate-600 ml-1">（如 https://api.openai.com/v1）</span>
            </Label>
            <Input
              value={config.api_endpoint}
              onChange={(e) => onUpdate({ api_endpoint: e.target.value })}
              placeholder="https://api.openai.com/v1"
              className="bg-slate-900/50 border-slate-700/50 text-slate-200 placeholder:text-slate-600 text-sm h-9"
            />
            <p className="text-[10px] text-slate-600 font-serif">
              只需输入到 /v1 即可，系统会自动补全 /chat/completions
            </p>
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
            <Label className="text-xs text-slate-400 font-serif">
              模型名称
              <span className="text-slate-600 ml-1">（直接输入，如 gpt-4o、deepseek-chat 等）</span>
            </Label>
            <Input
              value={config.model}
              onChange={(e) => onUpdate({ model: e.target.value })}
              placeholder="gpt-4o"
              className="bg-slate-900/50 border-slate-700/50 text-slate-200 placeholder:text-slate-600 text-sm h-9"
            />
          </div>

          {hasCustomConfig && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-green-600/80 font-serif">配置已保存到本地</span>
              <Button
                onClick={onClear}
                variant="ghost"
                size="sm"
                className="text-xs text-slate-500 hover:text-red-400 font-serif"
              >
                清除配置
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
