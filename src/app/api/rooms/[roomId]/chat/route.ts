// ============================================================
// AI Story Foundry — Chat API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';
import type { ChatMessage } from '@/types/story';

// In-memory chat storage per room
const chatHistory = new Map<string, ChatMessage[]>();

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    const { roomId } = await params;
    const room = RoomManager.getRoom(roomId);

    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    const messages = chatHistory.get(roomId) || [];

    // Build available channels
    const channels: { id: string; name: string; type: import('@/types/story').ChannelType; members?: string[] }[] = [
      { id: 'public', name: '公共频道', type: 'public' },
    ];

    // Add faction channels based on player roles
    for (const faction of room.story_bible.factions) {
      if (!faction.is_hidden) {
        channels.push({
          id: `faction_${faction.id}`,
          name: `${faction.name}频道`,
          type: 'faction',
          members: faction.members,
        });
      }
    }

    return NextResponse.json({
      success: true,
      messages: messages.slice(-50), // Last 50 messages
      available_channels: channels,
    });
  } catch (error: unknown) {
    console.error('[Chat GET API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取聊天记录失败',
    }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    const { roomId } = await params;
    const body = await request.json() as {
      player_id: string;
      content?: string;
      message?: string;
      channel?: import('@/types/story').ChannelType;
      channel_id?: string;
    };

    const content = body.content || body.message || '';
    const channel = body.channel || 'public';
    const channelId = body.channel_id || 'public';

    if (!content.trim()) {
      return NextResponse.json({ success: false, error: '消息内容不能为空' });
    }

    const room = RoomManager.getRoom(roomId);
    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    const player = room.players.find(p => p.id === body.player_id);
    if (!player) {
      return NextResponse.json({ success: false, error: '玩家不存在' });
    }

    const roleName = player.role_id
      ? room.story_bible.roles.find(r => r.id === player.role_id)?.name
      : undefined;

    const message: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      room_id: roomId,
      sender_id: body.player_id,
      sender_name: player.name,
      sender_role: roleName,
      channel: channel as import('@/types/story').ChannelType,
      channel_id: channelId,
      content,
      timestamp: Date.now(),
    };

    // Store message
    if (!chatHistory.has(roomId)) {
      chatHistory.set(roomId, []);
    }
    chatHistory.get(roomId)!.push(message);

    // Check if message looks like an action
    const actionKeywords = ['调查', '搜查', '检查', '攻击', '威胁', '偷窃', '去', '前往', '询问', '审问', '追踪', '偷听'];
    const isActionHint = actionKeywords.some(kw => content.includes(kw));

    return NextResponse.json({
      success: true,
      message,
      action_hint: isActionHint ? {
        suggested_action: `"${content}" 看起来像是一个正式行动。是否要将其转为正式行动？`,
        original_message: content,
      } : undefined,
    });
  } catch (error: unknown) {
    console.error('[Chat POST API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '发送消息失败',
    }, { status: 500 });
  }
}
