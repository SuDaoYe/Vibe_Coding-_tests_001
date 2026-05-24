'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function HomePage() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Save player info to localStorage
  const savePlayerInfo = useCallback((name: string, id?: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('player_name', name);
      if (id) localStorage.setItem('player_id', id);
    }
  }, []);

  // Quick start demo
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

  // Join room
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

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0f172a] via-[#1a1f3a] to-[#0f172a]" />
      <div className="absolute inset-0 opacity-10" style={{
        backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(217,119,6,0.3) 0%, transparent 50%), radial-gradient(circle at 80% 30%, rgba(217,119,6,0.2) 0%, transparent 40%)',
      }} />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center gap-8 px-4 max-w-lg w-full">
        {/* Title */}
        <div className="text-center space-y-3">
          <h1 className="font-cinzel text-4xl md:text-5xl font-bold text-amber-500 tracking-wider">
            AI Story Foundry
          </h1>
          <p className="text-lg text-slate-300/80 font-serif">
            互动叙事工坊 — 每个选择，书写你的命运
          </p>
        </div>

        {/* Player name */}
        <div className="w-full space-y-2">
          <label className="text-sm text-slate-400 font-serif">你的名字</label>
          <Input
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="输入你在故事中的名字..."
            className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50"
            maxLength={20}
          />
        </div>

        {/* Quick start demo */}
        <Button
          onClick={handleDemoStart}
          disabled={loading}
          className="w-full h-14 text-lg font-serif bg-amber-600 hover:bg-amber-500 text-slate-900 font-semibold rounded-lg amber-glow transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
        >
          {loading ? '正在进入...' : '快速体验 — 失落圣杯之夜'}
        </Button>

        {/* Divider */}
        <div className="flex items-center gap-4 w-full">
          <div className="flex-1 h-px bg-amber-900/30" />
          <span className="text-sm text-slate-500 font-serif">或加入朋友的房间</span>
          <div className="flex-1 h-px bg-amber-900/30" />
        </div>

        {/* Join room */}
        <div className="w-full space-y-3">
          <Input
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="输入6位房间号"
            className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50 text-center text-lg tracking-[0.3em] font-mono"
            maxLength={6}
          />
          <Button
            onClick={handleJoinRoom}
            disabled={loading}
            variant="outline"
            className="w-full h-12 font-serif border-amber-700/50 text-amber-400 hover:bg-amber-900/20 hover:text-amber-300"
          >
            加入房间
          </Button>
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
