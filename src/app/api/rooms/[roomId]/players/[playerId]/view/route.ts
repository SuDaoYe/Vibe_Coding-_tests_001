// ============================================================
// AI Story Foundry — Player View API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';
import { buildPlayerView } from '@/engine/knowledgeBoundary';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string; playerId: string }> },
) {
  try {
    const { roomId, playerId } = await params;
    const room = RoomManager.getRoom(roomId);

    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    if (!room.world_state) {
      return NextResponse.json({ success: false, error: '游戏尚未开始' });
    }

    // Find the player's role_id
    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.role_id) {
      return NextResponse.json({ success: false, error: '玩家未选择角色' });
    }

    const view = buildPlayerView(player.role_id, room.world_state, room.story_bible);
    if (!view) {
      return NextResponse.json({ success: false, error: '无法构建玩家视图' });
    }

    // Check for ending
    const { checkForEnding } = await import('@/engine/ruleEngine');
    const ending = checkForEnding(room.world_state, room.story_bible);

    return NextResponse.json({
      success: true,
      view,
      ending: ending || null,
    });
  } catch (error: unknown) {
    console.error('[Player View API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取玩家视图失败',
    }, { status: 500 });
  }
}
