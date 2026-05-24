// ============================================================
// AI Story Foundry — API 配置 Hook
// 管理 localStorage 中的自定义 API 配置
// ============================================================

'use client';

import { useState, useEffect, useCallback } from 'react';

export interface ApiConfig {
  api_endpoint: string;
  api_key: string;
  model: string;
}

const STORAGE_KEY = 'ai_story_foundry_api_config';

const DEFAULT_CONFIG: ApiConfig = {
  api_endpoint: '',
  api_key: '',
  model: 'gpt-4o',
};

export function useApiConfig() {
  const [config, setConfigState] = useState<ApiConfig>(DEFAULT_CONFIG);
  const [loaded, setLoaded] = useState(false);

  // 从 localStorage 加载
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<ApiConfig>;
        setConfigState({
          api_endpoint: parsed.api_endpoint || '',
          api_key: parsed.api_key || '',
          model: parsed.model || 'gpt-4o',
        });
      }
    } catch {
      // 忽略解析错误
    }
    setLoaded(true);
  }, []);

  const setConfig = useCallback((newConfig: ApiConfig) => {
    setConfigState(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch {
      // 忽略写入错误
    }
  }, []);

  const updateConfig = useCallback((partial: Partial<ApiConfig>) => {
    setConfigState(prev => {
      const updated = { ...prev, ...partial };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // 忽略写入错误
      }
      return updated;
    });
  }, []);

  const clearConfig = useCallback(() => {
    setConfigState(DEFAULT_CONFIG);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // 忽略删除错误
    }
  }, []);

  // 生成请求头
  const getHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.api_endpoint && config.api_key) {
      headers['x-api-endpoint'] = config.api_endpoint;
      headers['x-api-key'] = config.api_key;
      headers['x-api-model'] = config.model;
    }
    return headers;
  }, [config]);

  const hasCustomConfig = !!(config.api_endpoint && config.api_key);

  return {
    config,
    loaded,
    setConfig,
    updateConfig,
    clearConfig,
    getHeaders,
    hasCustomConfig,
  };
}
