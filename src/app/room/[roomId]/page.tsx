'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import type { ActionResult, SuggestedAction } from '@/types/story';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { WsMessage } from '@/lib/ws-client';

// --- Stat name mapping ---
const STAT_NAMES: Record<string, string> = {
  reasoning: '推理', intuition: '直觉', courage: '勇气', charm: '魅力',
  strength: '力量', agility: '敏捷', wisdom: '智慧', charisma: '魅力',
  intelligence: '智力', dexterity: '灵巧', constitution: '体质',
};

// --- Widget Components ---

function NarrativePanel({ narrative }: { narrative: string }) {
  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-2">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">GM 叙事</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="narrative-text-dark whitespace-pre-wrap text-sm leading-relaxed">
          {narrative}
        </div>
      </CardContent>
    </Card>
  );
}

function RolePanel({ role, charState, actionsRemaining }: { role: { name: string; title: string; description: string; personality: string; skills: string[]; stats: Record<string, number | { value: number; display_name: string }> }; charState?: { status: string; location: string }; actionsRemaining?: number }) {
  // 规范化 stats 为 {name, value} 数组，确保不泄露内部 ID
  const normalizedStats = Object.entries(role.stats || {}).map(([key, val]) => ({
    key,
    name: typeof val === 'object' && val !== null && 'display_name' in val ? val.display_name : (STAT_NAMES[key] || key),
    value: typeof val === 'object' && val !== null && 'value' in val ? val.value : val as number,
  }));

  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-2">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">角色</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-2">
          <h3 className="font-serif text-slate-200 font-semibold">{role.name}</h3>
          <Badge variant="outline" className="text-amber-400 border-amber-700/50 text-xs">{role.title}</Badge>
        </div>
        <p className="text-xs text-slate-400 font-serif">{role.description}</p>
        <div className="flex gap-1 flex-wrap">
          {role.skills.map(skill => (
            <Badge key={skill} className="bg-amber-900/30 text-amber-300 text-xs">{skill}</Badge>
          ))}
        </div>
        {charState && (
          <div className="space-y-1 mt-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">状态</span>
              <span className={charState.status === 'alive' ? 'text-green-400' : 'text-red-400'}>
                {charState.status === 'alive' ? '存活' : charState.status === 'dead' ? '死亡' : charState.status}
              </span>
            </div>
            {actionsRemaining !== undefined && (
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">剩余行动</span>
                <span className={actionsRemaining > 0 ? 'text-amber-300' : 'text-slate-500'}>
                  {actionsRemaining}/2
                </span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1">
              {normalizedStats.map(stat => (
                <div key={stat.key} className="flex justify-between text-xs">
                  <span className="text-slate-500">{stat.name}</span>
                  <span className="text-amber-300">{stat.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MetricPanel({ metrics }: { metrics: { id: string; name: string; value: string; hint: string }[] }) {
  const safeMetrics = metrics || [];
  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-2">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">指标</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {safeMetrics.map(m => (
          <div key={m.name} className="space-y-0.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">{m.name}</span>
              <span className="text-amber-300 font-semibold">{m.value}</span>
            </div>
            <p className="text-xs text-slate-600">{m.hint}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function EventPanel({ events }: { events: { id: string; name: string; description: string }[] }) {
  if (!events || events.length === 0) return null;
  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-2">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">已触发事件</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {(events || []).map((e, i) => (
          <div key={`${e.name}-${i}`} className="p-2 bg-amber-900/10 rounded border border-amber-800/20 pulse-glow">
            <p className="text-xs font-serif text-amber-300 font-semibold">{e.name}</p>
            <p className="text-xs text-slate-400">{e.description}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function SuggestedActionsPanel({
  actions,
  onAction,
  disabled,
}: {
  actions: SuggestedAction[];
  onAction: (action: SuggestedAction) => void;
  disabled: boolean;
}) {
  if (actions.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="font-cinzel text-amber-500 text-sm tracking-wider">推荐行动</h3>
      <div className="flex flex-wrap gap-2">
        {(actions || []).map((action, i) => (
          <Button
            key={`${action.id}-${i}`}
            onClick={() => onAction(action)}
            disabled={disabled}
            variant="outline"
            size="sm"
            className="border-amber-700/50 text-amber-300 hover:bg-amber-900/20 hover:text-amber-200 font-serif text-xs"
          >
            {action.label}
            {action.risk_level && action.risk_level !== 'low' && (
              <Badge className={`ml-1 text-[10px] px-1 ${
                action.risk_level === 'high' ? 'bg-red-900/50 text-red-300' :
                action.risk_level === 'extreme' ? 'bg-red-800/50 text-red-200' :
                'bg-yellow-900/50 text-yellow-300'
              }`}>
                {action.risk_level === 'medium' ? '中危' : action.risk_level === 'high' ? '高危' : '极危'}
              </Badge>
            )}
          </Button>
        ))}
      </div>
    </div>
  );
}

function FactionPanel({ factions = [] }: { factions?: { id: string; name: string; description: string; visible_members: string[] }[] }) {
  if (factions.length === 0) return null;
  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-2">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">阵营</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {(factions || []).map(f => (
          <div key={f.name} className="space-y-1">
            <p className="text-xs font-serif text-slate-200 font-semibold">{f.name}</p>
            <p className="text-xs text-slate-500">{f.description}</p>
            {f.visible_members.length > 0 && (
              <div className="flex gap-1 flex-wrap">
                {f.visible_members.map((m, i) => (
                  <Badge key={`${m}-${i}`} variant="outline" className="text-xs text-slate-400 border-slate-700">{m}</Badge>
                ))}
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function EvidencePanel({ evidence = [], knowledge = [] }: { evidence?: string[]; knowledge?: string[] }) {
  const allItems = [...new Set([...evidence, ...knowledge])];
  if (allItems.length === 0) return null;
  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-2">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">已知情报</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {allItems.slice(0, 8).map((item, i) => (
          <p key={`evidence-${i}`} className="text-xs text-slate-400 font-serif leading-relaxed">{item}</p>
        ))}
        {allItems.length > 8 && (
          <p className="text-xs text-slate-600">...还有 {allItems.length - 8} 条</p>
        )}
      </CardContent>
    </Card>
  );
}

function PlayerInfoPanel({ players, aiRoles, currentRoleId }: { players: { id: string; name: string; role_id: string | null; is_host: boolean; role_name: string | null }[]; aiRoles: { name: string; title: string }[]; currentRoleId: string | null }) {
  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-2">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">玩家</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {players.map(p => (
          <div key={p.id} className="flex items-center justify-between text-xs">
            <span className={`${p.role_id === currentRoleId ? 'text-amber-300' : 'text-slate-400'}`}>
              {p.is_host && '👑 '}{p.name}
            </span>
            <span className="text-slate-500">{p.role_name || '未选角色'}</span>
          </div>
        ))}
        {aiRoles.length > 0 && (
          <>
            <div className="border-t border-slate-700/30 my-1" />
            <p className="text-[10px] text-slate-600 mb-1">AI 扮演</p>
            {aiRoles.map((r, i) => (
              <div key={`ai-${i}`} className="flex items-center justify-between text-xs">
                <span className="text-slate-500 italic">{r.name}</span>
                <Badge variant="outline" className="text-[10px] text-slate-600 border-slate-700">{r.title}</Badge>
              </div>
            ))}
          </>
        )}
      </CardContent>
    </Card>
  );
}

// --- Multi-channel Chat Panel ---
type ChatChannel = 'public' | 'faction' | string;

function ChatPanel({
  roomId,
  playerId,
  hasFactions,
  factionName,
  privateChatTargets,
}: {
  roomId: string;
  playerId: string;
  hasFactions: boolean;
  factionName: string | null;
  privateChatTargets: { id: string; name: string }[];
}) {
  const [activeChannel, setActiveChannel] = useState<ChatChannel>('public');
  const [messages, setMessages] = useState<Record<string, { sender: string; content: string; time: string }[]>>({
    public: [],
    faction: [],
  });
  const [chatInput, setChatInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Build channel tabs
  const channels: { key: ChatChannel; label: string }[] = [
    { key: 'public', label: '公共频道' },
  ];
  if (hasFactions && factionName) {
    channels.push({ key: 'faction', label: `${factionName}阵营` });
  }
  privateChatTargets.forEach(t => {
    channels.push({ key: `private_${t.id}`, label: `私聊: ${t.name}` });
  });

  // Send message
  const handleSend = useCallback(async () => {
    const text = chatInput.trim();
    if (!text) return;
    try {
      await fetch(`/api/rooms/${roomId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_id: playerId,
          message: text,
          channel: activeChannel.startsWith('private_') ? 'private' : activeChannel,
          target_id: activeChannel.startsWith('private_') ? activeChannel.replace('private_', '') : undefined,
        }),
      });
      setMessages(prev => ({
        ...prev,
        [activeChannel]: [...(prev[activeChannel] || []), { sender: '你', content: text, time: new Date().toLocaleTimeString() }],
      }));
      setChatInput('');
    } catch {
      // ignore
    }
  }, [chatInput, roomId, playerId, activeChannel]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeChannel]);

  return (
    <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
      <CardHeader className="pb-1">
        <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">对话</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* Channel tabs */}
        <div className="flex gap-1 flex-wrap">
          {channels.map(ch => (
            <button
              key={ch.key}
              onClick={() => setActiveChannel(ch.key)}
              className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                activeChannel === ch.key
                  ? 'bg-amber-900/40 text-amber-300 border-amber-700/50'
                  : 'text-slate-500 border-slate-700/30 hover:text-slate-400'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
          {(messages[activeChannel] || []).map((msg, i) => (
            <div key={i} className="flex gap-1">
              <span className="text-amber-500 shrink-0">{msg.sender}:</span>
              <span className="text-slate-400">{msg.content}</span>
            </div>
          ))}
          {(messages[activeChannel] || []).length === 0 && (
            <p className="text-slate-600 text-[10px] italic">暂无消息</p>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="flex gap-1">
          <Input
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="输入对话..."
            className="h-7 text-xs bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-600 font-serif"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSend(); } }}
          />
          <Button onClick={handleSend} size="sm" className="h-7 px-3 text-xs bg-amber-700 hover:bg-amber-600 text-white">
            发送
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// --- Main Room Page ---

export default function RoomPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const roomId = params.roomId as string;
  const playerId = searchParams.get('pid') || '';

  const [roomState, setRoomState] = useState<{
    status: string;
    players: { id: string; name: string; role_id: string | null; is_host: boolean; role_name: string | null }[];
    available_roles: { id: string; name: string; title: string; description: string; faction?: string }[];
    ai_controlled_roles: { id: string; name: string; title: string }[];
    story_title: string;
    has_factions: boolean;
    max_actions_per_turn: number;
  } | null>(null);

  const [playerView, setPlayerView] = useState<{
    role: { id: string; name: string; title: string; description: string; personality: string; status: string; location: string; location_id: string; stats: Record<string, number | { value: number; display_name: string }>; skills: string[]; actions_remaining?: number };
    known_facts: string[];
    known_npcs: { id: string; name: string; title: string; description: string; location_hint: string }[];
    known_locations: { id: string; name: string; description: string }[];
    visible_metrics: { id: string; name: string; value: string; hint: string }[];
    unlocked_events: { id: string; name: string; description: string }[];
    suggested_actions: SuggestedAction[];
    current_narrative: string;
    current_chapter: { title: string; description: string; objectives: string[] };
    visible_factions: { id: string; name: string; description: string; visible_members: string[] }[];
    evidence: string[];
    turn: number;
    actions_remaining: number;
    metric_names: Record<string, string>;
    private_chat_targets: { id: string; name: string }[];
  } | null>(null);

  const [actionInput, setActionInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);
  const [ending, setEnding] = useState<{ id: string; title: string; narrative: string; is_victory: boolean } | null>(null);
  const [error, setError] = useState('');

  // WebSocket ref
  const wsRef = useRef<WebSocket | null>(null);

  // Fetch room state
  const fetchRoomState = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${roomId}/state`);
      const data = await res.json();
      if (data.success) {
        setRoomState(data);
      }
    } catch (err) {
      console.error('Fetch room state error:', err);
    }
  }, [roomId]);

  // Fetch player view
  const fetchPlayerView = useCallback(async () => {
    if (!playerId) return;
    try {
      const res = await fetch(`/api/rooms/${roomId}/players/${playerId}/view`);
      const data = await res.json();
      if (data.success) {
        setPlayerView(data.view);
        if (data.ending) {
          setEnding(data.ending);
        }
      }
    } catch (err) {
      console.error('Fetch player view error:', err);
    }
  }, [roomId, playerId]);

  // WebSocket connection for real-time updates
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/game`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join_room', payload: { room_id: roomId } }));
    };

    ws.onmessage = (event) => {
      try {
        const msg: WsMessage = JSON.parse(event.data);
        if (msg.type === 'pong') return;

        if (msg.type === 'state_update' || msg.type === 'action_result' || msg.type === 'player_joined' || msg.type === 'player_left') {
          fetchRoomState();
          if (playerId && roomState?.status === 'running') {
            fetchPlayerView();
          }
        }

        if (msg.type === 'action_result') {
          const payload = msg.payload as { result?: ActionResult; ending?: { id: string; title: string; narrative: string; is_victory: boolean } };
          if (payload.result) {
            setActionResult(payload.result);
          }
          if (payload.ending) {
            setEnding(payload.ending);
          }
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onclose = () => {
      setTimeout(() => {
        if (wsRef.current === ws) {
          // Will be reconnected on next render
        }
      }, 2000);
    };

    const heartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping', payload: null }));
      }
    }, 30000);

    return () => {
      clearInterval(heartbeat);
      ws.close();
      wsRef.current = null;
    };
  }, [roomId, playerId, fetchRoomState, fetchPlayerView, roomState?.status]);

  // Initial load
  useEffect(() => {
    fetchRoomState();
  }, [fetchRoomState]);

  useEffect(() => {
    if (roomState?.status === 'running' && playerId) {
      fetchPlayerView();
    }
  }, [roomState?.status, playerId, fetchPlayerView]);

  // Select role
  const handleSelectRole = useCallback(async (roleId: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/rooms/${roomId}/select-role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ player_id: playerId, role_id: roleId }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchRoomState();
      } else {
        setError(data.error || '角色选择失败');
      }
    } catch {
      setError('网络错误');
    } finally {
      setLoading(false);
    }
  }, [roomId, playerId, fetchRoomState]);

  // Start game
  const handleStartGame = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/rooms/${roomId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.success) {
        await fetchRoomState();
        await fetchPlayerView();
      } else {
        setError(data.error || '启动失败');
      }
    } catch {
      setError('网络错误');
    } finally {
      setLoading(false);
    }
  }, [roomId, fetchRoomState, fetchPlayerView]);

  // Submit action (suggested)
  const handleSuggestedAction = useCallback(async (action: SuggestedAction) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/rooms/${roomId}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_id: playerId,
          suggested_action_id: action.id,
          source: 'suggested_action',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionResult(data.result);
        if (data.ending) {
          setEnding(data.ending);
        }
        await fetchPlayerView();
      } else {
        setError(data.error || '行动失败');
      }
    } catch {
      setError('网络错误');
    } finally {
      setLoading(false);
    }
  }, [roomId, playerId, fetchPlayerView]);

  // Submit free action
  const handleFreeAction = useCallback(async () => {
    const text = actionInput.trim();
    if (!text) return;

    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/rooms/${roomId}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_id: playerId,
          action_text: text,
          source: 'free_action',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionResult(data.result);
        setActionInput('');
        if (data.ending) {
          setEnding(data.ending);
        }
        await fetchPlayerView();
      } else {
        setError(data.error || '行动失败');
      }
    } catch {
      setError('网络错误');
    } finally {
      setLoading(false);
    }
  }, [actionInput, roomId, playerId, fetchPlayerView]);

  // Redirect to ending page
  useEffect(() => {
    if (ending) {
      router.push(`/ending/${roomId}?pid=${playerId}&ending_id=${ending.id}`);
    }
  }, [ending, roomId, playerId, router]);

  // Lobby view
  if (roomState && roomState.status !== 'running') {
    const currentPlayer = roomState.players.find(p => p.id === playerId);
    const hasRole = !!currentPlayer?.role_id;

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0f172a] via-[#1a1f3a] to-[#0f172a] p-4 md:p-8">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <h1 className="font-cinzel text-3xl text-amber-500 tracking-wider">{roomState.story_title}</h1>
            <p className="text-slate-400 font-serif">房间号: <span className="font-mono text-amber-300 tracking-widest">{roomId.slice(-6).toUpperCase()}</span></p>
          </div>

          {/* Players list */}
          <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
            <CardHeader>
              <CardTitle className="font-cinzel text-amber-500 text-sm">玩家 ({roomState.players.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {roomState.players.map(p => (
                <div key={p.id} className="flex items-center justify-between p-2 rounded bg-slate-800/30">
                  <span className="text-sm text-slate-200 font-serif">
                    {p.is_host && '👑 '}{p.name}
                  </span>
                  <Badge variant={p.role_name ? 'default' : 'outline'} className={p.role_name ? 'bg-amber-700 text-white' : 'text-slate-500'}>
                    {p.role_name || '未选择角色'}
                  </Badge>
                </div>
              ))}
              {/* AI-controlled roles */}
              {roomState.ai_controlled_roles.length > 0 && (
                <>
                  <div className="border-t border-slate-700/30 pt-2 mt-2">
                    <p className="text-[10px] text-slate-600 mb-1">AI 将扮演以下角色</p>
                  </div>
                  {(roomState.ai_controlled_roles || []).map((r, i) => (
                    <div key={`ai-${i}`} className="flex items-center justify-between p-2 rounded bg-slate-800/20">
                      <span className="text-sm text-slate-400 font-serif italic">{r.name}</span>
                      <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-700">{r.title}</Badge>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>

          {/* Role selection */}
          {!hasRole && roomState.available_roles.length > 0 && (
            <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
              <CardHeader>
                <CardTitle className="font-cinzel text-amber-500 text-sm">选择你的角色</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {roomState.available_roles.map(role => (
                  <button
                    key={role.id}
                    onClick={() => handleSelectRole(role.id)}
                    disabled={loading}
                    className="p-3 rounded-lg border border-amber-800/30 bg-slate-800/30 hover:bg-amber-900/20 hover:border-amber-600/50 transition-all text-left"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-serif text-slate-200 font-semibold text-sm">{role.name}</span>
                      <Badge variant="outline" className="text-amber-400 border-amber-700/50 text-xs">{role.title}</Badge>
                    </div>
                    <p className="text-xs text-slate-400 font-serif line-clamp-2">{role.description}</p>
                    {role.faction && (
                      <p className="text-[10px] text-amber-600 mt-1">阵营: {role.faction}</p>
                    )}
                  </button>
                ))}
              </CardContent>
            </Card>
          )}

          {hasRole && (
            <div className="text-center">
              <p className="text-sm text-slate-400 font-serif mb-3">你已选择角色，等待房主开始游戏...</p>
              {roomState.ai_controlled_roles.length > 0 && (
                <p className="text-xs text-slate-500 font-serif">未选角色将由 AI 扮演</p>
              )}
            </div>
          )}

          {/* Start button (host only) */}
          {currentPlayer?.is_host && hasRole && (
            <Button
              onClick={handleStartGame}
              disabled={loading}
              className="w-full h-12 font-serif bg-amber-600 hover:bg-amber-500 text-slate-900 font-semibold amber-glow"
            >
              {loading ? '正在启动...' : '开始故事'}
            </Button>
          )}

          {error && <p className="text-red-400 text-sm font-serif text-center">{error}</p>}
        </div>
      </div>
    );
  }

  // Game view
  if (!playerView) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#0f172a] to-[#1a1f3a]">
        <p className="text-slate-400 font-serif">加载游戏数据中...</p>
      </div>
    );
  }

  const metricNames = playerView.metric_names || {};
  const factionName = (playerView.visible_factions?.length ?? 0) > 0 ? playerView.visible_factions[0].name : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f172a] via-[#1a1f3a] to-[#0f172a]">
      {/* Top bar */}
      <div className="sticky top-0 z-50 bg-[#0f172a]/90 backdrop-blur border-b border-amber-900/20 px-4 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="font-cinzel text-amber-500 text-sm tracking-wider">{roomState?.story_title}</h1>
            <Badge className="bg-amber-900/30 text-amber-300 text-xs">第 {playerView.turn} 回合</Badge>
            <Badge variant="outline" className="text-slate-400 border-slate-700 text-xs">{playerView.current_chapter?.title || '序章'}</Badge>
            <Badge variant="outline" className={`text-xs border ${playerView.actions_remaining > 0 ? 'text-amber-300 border-amber-700/50' : 'text-slate-500 border-slate-700'}`}>
              行动 {playerView.actions_remaining}/2
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-amber-400 border-amber-700/50 text-xs font-mono">
              {roomId.slice(-6).toUpperCase()}
            </Badge>
          </div>
        </div>
      </div>

      {/* Main game area - three column layout */}
      <div className="max-w-7xl mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left column */}
        <div className="lg:col-span-3 space-y-4">
          <RolePanel
            role={playerView.role}
            charState={{ status: playerView.role.status, location: playerView.role.location }}
            actionsRemaining={playerView.actions_remaining}
          />
          <MetricPanel metrics={playerView.visible_metrics || []} />
          <EventPanel events={playerView.unlocked_events || []} />
        </div>

        {/* Center column */}
        <div className="lg:col-span-6 space-y-4">
          <NarrativePanel narrative={playerView.current_narrative || ''} />

          {/* Action result */}
          {actionResult && (
            <Card className={`border ${
              actionResult.success ? 'border-green-800/30 bg-green-900/10' : 'border-red-800/30 bg-red-900/10'
            }`}>
              <CardContent className="py-3">
                <div className="flex items-center gap-2 mb-1">
                  <Badge className={`text-xs ${
                    actionResult.degree === 'critical_success' ? 'bg-emerald-700' :
                    actionResult.degree === 'success' ? 'bg-green-700' :
                    actionResult.degree === 'partial' ? 'bg-yellow-700' :
                    actionResult.degree === 'failure' ? 'bg-red-700' : 'bg-red-800'
                  }`}>
                    {actionResult.degree === 'critical_success' ? '大获成功' :
                     actionResult.degree === 'success' ? '成功' :
                     actionResult.degree === 'partial' ? '部分成功' :
                     actionResult.degree === 'failure' ? '失败' : '惨败'}
                  </Badge>
                  {actionResult.metric_changes.length > 0 && (
                    <div className="flex gap-1">
                      {actionResult.metric_changes.map((mc, i) => (
                        <span key={`mc-${i}`} className={`text-xs ${mc.change > 0 ? 'text-amber-400' : 'text-blue-400'}`}>
                          {mc.change > 0 ? '+' : ''}{mc.change} {metricNames[mc.metric_id] || mc.reason || ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {actionResult.narrative && (
                  <p className="text-xs text-slate-400 font-serif mt-1 whitespace-pre-wrap">{actionResult.narrative}</p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Suggested actions */}
          <SuggestedActionsPanel
            actions={playerView.suggested_actions || []}
            onAction={handleSuggestedAction}
            disabled={loading || playerView.actions_remaining <= 0}
          />

          {/* Free action input */}
          <div className="flex gap-2">
            <Input
              value={actionInput}
              onChange={(e) => setActionInput(e.target.value)}
              placeholder={playerView.actions_remaining > 0 ? '输入你的行动...' : '本回合行动已用尽'}
              className="bg-slate-800/50 border-amber-900/30 text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50 font-serif"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleFreeAction(); } }}
              disabled={loading || playerView.actions_remaining <= 0}
            />
            <Button
              onClick={handleFreeAction}
              disabled={loading || !actionInput.trim() || playerView.actions_remaining <= 0}
              className="bg-amber-600 hover:bg-amber-500 text-slate-900 font-serif font-semibold px-6"
            >
              {loading ? '...' : '行动'}
            </Button>
          </div>

          {/* Chat panel */}
          <ChatPanel
            roomId={roomId}
            playerId={playerId}
            hasFactions={roomState?.has_factions ?? false}
            factionName={factionName}
            privateChatTargets={playerView.private_chat_targets || []}
          />

          {/* Chapter objectives */}
          <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
            <CardContent className="py-3">
              <p className="text-xs text-amber-500 font-cinzel mb-1">当前目标</p>
              <ul className="space-y-1">
                {(playerView.current_chapter?.objectives || []).map((obj, i) => (
                  <li key={`obj-${i}`} className="text-xs text-slate-400 font-serif flex items-center gap-1">
                    <span className="text-amber-600">&#9670;</span> {obj}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <div className="lg:col-span-3 space-y-4">
          <PlayerInfoPanel
            players={roomState?.players || []}
            aiRoles={roomState?.ai_controlled_roles || []}
            currentRoleId={playerView.role.id}
          />
          <FactionPanel factions={playerView.visible_factions || []} />
          <EvidencePanel evidence={playerView.evidence} knowledge={playerView.known_facts} />

          {/* Known NPCs */}
          <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
            <CardHeader className="pb-2">
              <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">已知的NPC</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {playerView.known_npcs?.map?.((npc, i) => (
                <div key={`npc-${i}`} className="p-2 rounded bg-slate-800/30 border border-slate-700/20">
                  <p className="text-xs font-serif text-slate-200 font-semibold">{npc.name} <span className="text-slate-500">— {npc.title}</span></p>
                  <p className="text-xs text-slate-500">{npc.location_hint}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Known locations */}
          <Card className="bg-[#1a1f3a]/80 border-amber-900/20">
            <CardHeader className="pb-2">
              <CardTitle className="font-cinzel text-amber-500 text-sm tracking-wider">已知地点</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {playerView.known_locations?.map?.((loc, i) => (
                <div key={`loc-${i}`} className="text-xs">
                  <span className={`font-serif ${playerView.role.location === loc.id ? 'text-amber-300' : 'text-slate-400'}`}>
                    {playerView.role.location === loc.id && '▸ '}{loc.name}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
          <Card className="bg-red-900/80 border-red-700">
            <CardContent className="py-2 px-4">
              <p className="text-sm text-red-200 font-serif">{error}</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
