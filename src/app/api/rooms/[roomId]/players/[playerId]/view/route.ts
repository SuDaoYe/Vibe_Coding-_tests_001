import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';
import { buildPlayerView } from '@/engine/knowledgeBoundary';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string; playerId: string }> },
) {
  const { roomId, playerId } = await params;

  try {
    const room = RoomManager.getRoom(roomId);
    if (!room || !room.world_state) {
      return NextResponse.json({ success: false, error: '房间不存在或游戏未开始' }, { status: 404 });
    }

    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.role_id) {
      return NextResponse.json({ success: false, error: '玩家未选择角色' }, { status: 400 });
    }

    // Get all human player role IDs for chat channel building
    const allPlayerRoleIds = room.players
      .filter(p => p.role_id)
      .map(p => p.role_id!);

    // Include AI-controlled roles in the visible characters list
    const allRoleIds = [...allPlayerRoleIds, ...room.ai_controlled_roles];

    const view = buildPlayerView(player.role_id, room.world_state, room.story_bible, allRoleIds);

    if (!view) {
      return NextResponse.json({ success: false, error: '无法构建玩家视图' }, { status: 500 });
    }

    return NextResponse.json({ success: true, view });
  } catch (error) {
    console.error('[Player View API] Error:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
