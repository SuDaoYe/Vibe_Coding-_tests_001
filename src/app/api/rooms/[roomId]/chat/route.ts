import { NextRequest, NextResponse } from 'next/server';
import type { ChatMessage, ChannelType } from '@/types/story';
import { RoomManager } from '@/lib/roomManager';
import { canPrivateChat } from '@/engine/knowledgeBoundary';

// In-memory chat storage
const chatMessages = new Map<string, ChatMessage[]>();

function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;

  try {
    const room = RoomManager.getRoom(roomId);
    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    const body = await request.json() as {
      player_id: string;
      content?: string;
      message?: string;
      channel?: string;
    };

    const { player_id, channel = 'public' } = body;
    const content = body.content || body.message || '';

    if (!player_id || !content) {
      return NextResponse.json({ success: false, error: '缺少必要参数' }, { status: 400 });
    }

    const player = room.players.find(p => p.id === player_id);
    if (!player) {
      return NextResponse.json({ success: false, error: '玩家不在房间中' }, { status: 400 });
    }

    // Validate channel access
    const channelType: ChannelType = channel.startsWith('faction_') ? 'faction'
      : channel.startsWith('private_') ? 'private'
      : 'public';

    // For private channels, verify access
    if (channelType === 'private') {
      const parts = channel.replace('private_', '').split('_');
      if (parts.length >= 2 && player.role_id) {
        const otherRoleId = parts.find(p => p !== player.role_id);
        if (otherRoleId) {
          const { available, reason } = canPrivateChat(player.role_id, otherRoleId, room.world_state!, room.story_bible);
          if (!available) {
            return NextResponse.json({ success: false, error: reason || '无法发起私聊' }, { status: 403 });
          }
        }
      }
    }

    // For faction channels, verify the player is in that faction
    if (channelType === 'faction' && player.role_id) {
      const playerFaction = room.story_bible.roles.find(r => r.id === player.role_id)?.faction_id;
      const channelFaction = channel.replace('faction_', '');
      if (playerFaction !== channelFaction) {
        return NextResponse.json({ success: false, error: '你不是该阵营成员' }, { status: 403 });
      }
    }

    const role = player.role_id ? room.story_bible.roles.find(r => r.id === player.role_id) : null;

    const message: ChatMessage = {
      id: generateMessageId(),
      room_id: roomId,
      sender_id: player_id,
      sender_name: player.name,
      sender_role: role?.name || player.name,
      channel: channelType,
      channel_id: channel,
      content,
      timestamp: Date.now(),
    };

    // Store message (chat doesn't consume action budget)
    if (!chatMessages.has(roomId)) {
      chatMessages.set(roomId, []);
    }
    chatMessages.get(roomId)!.push(message);

    return NextResponse.json({ success: true, message });
  } catch (error) {
    console.error('[Chat API] Error:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;

  try {
    const searchParams = request.nextUrl.searchParams;
    const playerId = searchParams.get('player_id');
    const channel = searchParams.get('channel') || 'public';

    const room = RoomManager.getRoom(roomId);
    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    const messages = chatMessages.get(roomId) || [];

    // Filter messages based on channel access
    let filteredMessages = messages;
    const player = playerId ? room.players.find(p => p.id === playerId) : null;
    const playerRole = player?.role_id ? room.story_bible.roles.find(r => r.id === player.role_id) : null;
    const playerFaction = playerRole?.faction_id;

    if (channel !== 'all') {
      filteredMessages = messages.filter(msg => {
        if (msg.channel_id === channel) return true;
        if (channel === 'public' && msg.channel === 'public') return true;
        return false;
      });
    } else {
      // For "all" mode, show messages the player can see
      filteredMessages = messages.filter(msg => {
        // Public messages always visible
        if (msg.channel === 'public') return true;
        // Faction messages visible to same faction
        if (msg.channel === 'faction' && playerFaction && msg.channel_id === `faction_${playerFaction}`) return true;
        // Private messages visible to participants
        if (msg.channel === 'private' && player?.role_id && msg.channel_id.includes(player.role_id)) return true;
        return false;
      });
    }

    return NextResponse.json({ success: true, messages: filteredMessages.slice(-50) });
  } catch (error) {
    console.error('[Chat API GET] Error:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
