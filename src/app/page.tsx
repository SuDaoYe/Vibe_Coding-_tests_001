'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ApiConfigPanel } from '@/components/ApiConfigPanel';
import { useApiConfig } from '@/lib/useApiConfig';

type TabKey = 'quick' | 'generate' | 'import' | 'join';

export default function HomePage() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('quick');

  // 自定义生成
  const [storyIdea, setStoryIdea] = useState('');
  const [storyGenre, setStoryGenre] = useState('');

  // 导入故事
  const [storyText, setStoryText] = useState('');

  // API 配置
  const { config, updateConfig, clearConfig, getHeaders, hasCustomConfig } = useApiConfig();

  const savePlayerInfo = useCallback((name: string, id?: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('player_name', name);
      if (id) localStorage.setItem('player_id', id);
    }
  }, []);

  // 快速体验
  const handleDemoStart = useCallback(async () => {
    const name = playerName.trim() || '冒险者';
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/stories/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_demo: true, player_name: name }),
      });
      const data = await res.json();
      if (data.success) {
        savePlayerInfo(name, data.player_id);
        router.push(`/room/${data.room_id}?pid=${data.player_id}`);
      } else {
        setError(data.error || '启动失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  }, [playerName, savePlayerInfo, router]);

  // 自定义生成剧本
  const handleGenerate = useCallback(async () => {
    const name = playerName.trim() || '冒险者';
    if (!storyIdea.trim()) { setError('请描述你的故事创意'); return; }
    if (hasCustomConfig && (!config.api_endpoint || !config.api_key || !config.model)) {
      setError('请完整填写 API 地址、Key 和模型名称，或关闭自定义接口');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/stories/generate', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          idea: storyIdea.trim(),
          genre: storyGenre.trim() || undefined,
          player_name: name,
        }),
      });
      const data = await res.json();
      if (data.success) {
        savePlayerInfo(name, data.player_id);
        router.push(`/room/${data.room_id}?pid=${data.player_id}`);
      } else {
        setError(data.error || '生成失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  }, [playerName, storyIdea, storyGenre, savePlayerInfo, router, getHeaders]);

  // 导入故事
  const handleImport = useCallback(async () => {
    const name = playerName.trim() || '冒险者';
    if (!storyText.trim()) { setError('请粘贴故事文本'); return; }
    if (storyText.trim().length < 50) { setError('故事文本至少需要50字'); return; }
    if (hasCustomConfig && (!config.api_endpoint || !config.api_key || !config.model)) {
      setError('请完整填写 API 地址、Key 和模型名称，或关闭自定义接口');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/stories/import', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          story_text: storyText.trim(),
          player_name: name,
        }),
      });
      const data = await res.json();
      if (data.success) {
        savePlayerInfo(name, data.player_id);
        router.push(`/room/${data.room_id}?pid=${data.player_id}`);
      } else {
        setError(data.error || '导入失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  }, [playerName, storyText, savePlayerInfo, router, getHeaders]);

  // 加入房间
  const handleJoinRoom = useCallback(async () => {
    const name = playerName.trim();
    const code = roomCode.trim().toUpperCase();
    if (!name) { setError('请输入你的名字'); return; }
    if (!code) { setError('请输入房间号'); return; }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room_code: code, player_name: name }),
      });
      const data = await res.json();
      if (data.success) {
        savePlayerInfo(name, data.player_id);
        router.push(`/room/${data.room_id}?pid=${data.player_id}`);
      } else {
        setError(data.error || '加入失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  }, [playerName, roomCode, savePlayerInfo, router]);

  const tabs: { key: TabKey; label: string; icon: string }[] = [
    { key: 'quick', label: '快速体验', icon: '⚡' },
    { key: 'generate', label: '生成剧本', icon: '✦' },
    { key: 'import', label: '导入故事', icon: '📖' },
    { key: 'join', label: '加入房间', icon: '🚪' },
  ];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0f172a] via-[#1a1f3a] to-[#0f172a]" />
      <div className="absolute inset-0 opacity-10" style={{
        backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(217,119,6,0.3) 0%, transparent 50%), radial-gradient(circle at 80% 30%, rgba(217,119,6,0.2) 0%, transparent 40%)',
      }} />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center gap-6 px-4 max-w-xl w-full py-8">
        {/* Title */}
        <div className="text-center space-y-3">
          <h1 className="font-cinzel text-4xl md:text-5xl font-bold text-amber-500 tracking-wider">
            AI Story Foundry
          </h1>
          <p className="text-lg text-slate-300/80 font-serif">
            互动叙事工坊 — 每个选择，书写你的命运
          </p>
        </div>

        {/* API Config */}
        <ApiConfigPanel
          config={config}
          onUpdate={updateConfig}
          onClear={clearConfig}
          hasCustomConfig={hasCustomConfig}
        />

        {/* Player name */}
        <div className="w-full space-y-1.5">
          <label className="text-sm text-slate-400 font-serif">你的名字</label>
          <Input
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="输入你在故事中的名字..."
            className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50"
            maxLength={20}
          />
        </div>

        {/* Tab bar */}
        <div className="flex w-full gap-1 p-1 rounded-lg bg-slate-800/40">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setError(''); }}
              className={`flex-1 py-2 px-2 rounded-md text-sm font-serif transition-all duration-200 ${
                activeTab === tab.key
                  ? 'bg-amber-600/20 text-amber-400 shadow-inner'
                  : 'text-slate-400 hover:text-slate-300 hover:bg-slate-700/30'
              }`}
            >
              <span className="mr-1">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab panels */}
        <div className="w-full min-h-[200px]">
          {/* Quick start */}
          {activeTab === 'quick' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-slate-800/20 border border-amber-900/15">
                <h3 className="text-amber-400/90 font-serif text-sm mb-2">失落圣杯之夜</h3>
                <p className="text-slate-400 text-xs font-serif leading-relaxed">
                  在一座与世隔绝的古堡中，传说中拥有神奇力量的圣杯突然失踪。暴风雪封锁了所有出路，而古堡中的贵族们各怀鬼胎。你必须在黎明前找到圣杯，否则古堡将陷入永恒的黑暗……
                </p>
              </div>
              <Button
                onClick={handleDemoStart}
                disabled={loading}
                className="w-full h-14 text-lg font-serif bg-amber-600 hover:bg-amber-500 text-slate-900 font-semibold rounded-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
              >
                {loading ? '正在进入...' : '开始冒险'}
              </Button>
            </div>
          )}

          {/* Generate */}
          {activeTab === 'generate' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm text-slate-400 font-serif">故事创意</label>
                <Textarea
                  value={storyIdea}
                  onChange={(e) => setStoryIdea(e.target.value)}
                  placeholder="描述你想要的故事世界... 例如：赛博朋克城市的赏金猎人，追踪一个能改写现实的AI程序"
                  className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50 min-h-[120px] font-serif"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm text-slate-400 font-serif">类型偏好（可选）</label>
                <Input
                  value={storyGenre}
                  onChange={(e) => setStoryGenre(e.target.value)}
                  placeholder="推理恐怖、科幻冒险、奇幻史诗..."
                  className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50"
                />
              </div>
              <Button
                onClick={handleGenerate}
                disabled={loading || !storyIdea.trim()}
                className="w-full h-12 font-serif bg-amber-600 hover:bg-amber-500 text-slate-900 font-semibold rounded-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? 'AI 正在编织故事...' : '生成剧本'}
              </Button>
              {hasCustomConfig ? (
                <p className="text-xs text-amber-500/70 font-serif text-center">
                  使用自定义 AI 接口 · 模型: {config.model || '未设置'}
                </p>
              ) : (
                <p className="text-xs text-slate-500 font-serif text-center">
                  使用内置 AI 服务生成 · 也可在上方配置自己的 AI 接口
                </p>
              )}
            </div>
          )}

          {/* Import */}
          {activeTab === 'import' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm text-slate-400 font-serif">故事文本</label>
                <Textarea
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  placeholder="粘贴你的故事文本、小说片段、故事大纲或剧本... AI 会将其解析为可游玩的互动叙事剧本。&#10;&#10;例如：一个关于深海考察站的故事，6名科学家发现了一种古老的海洋文明遗迹..."
                  className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50 min-h-[200px] font-serif"
                />
              </div>
              <Button
                onClick={handleImport}
                disabled={loading || !storyText.trim() || storyText.trim().length < 50}
                className="w-full h-12 font-serif bg-amber-600 hover:bg-amber-500 text-slate-900 font-semibold rounded-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? 'AI 正在解析故事...' : '导入并生成剧本'}
              </Button>
              {hasCustomConfig ? (
                <p className="text-xs text-amber-500/70 font-serif text-center">
                  使用自定义 AI 接口 · 模型: {config.model || '未设置'}
                </p>
              ) : (
                <p className="text-xs text-slate-500 font-serif text-center">
                  使用内置 AI 服务解析 · 也可在上方配置自己的 AI 接口
                </p>
              )}
            </div>
          )}

          {/* Join room */}
          {activeTab === 'join' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-slate-800/20 border border-amber-900/15 text-center">
                <p className="text-slate-400 text-sm font-serif">
                  输入朋友的6位房间号，加入正在进行的冒险
                </p>
              </div>
              <Input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="输入6位房间号"
                className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50 text-center text-lg tracking-[0.3em] font-mono"
                maxLength={6}
              />
              <Button
                onClick={handleJoinRoom}
                disabled={loading || !roomCode.trim()}
                variant="outline"
                className="w-full h-12 font-serif border-amber-700/50 text-amber-400 hover:bg-amber-900/20 hover:text-amber-300"
              >
                加入房间
              </Button>
            </div>
          )}
        </div>

        {/* Error message */}
        {error && (
          <p className="text-red-400 text-sm font-serif">{error}</p>
        )}

        {/* Footer */}
        <p className="text-xs text-slate-600 font-serif text-center mt-4">
          AI 驱动的互动叙事 · 单机与联机 · 创建或加入故事
        </p>
      </div>
    </div>
  );
}
