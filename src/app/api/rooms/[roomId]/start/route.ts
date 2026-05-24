// ============================================================
// AI Story Foundry — Start Game API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    const { roomId } = await params;
    const room = RoomManager.getRoom(roomId);

    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    if (room.status === 'running') {
      return NextResponse.json({ success: false, error: '游戏已经开始' });
    }

    // Check if at least one player has a role
    if (!room.players.some(p => p.role_id)) {
      return NextResponse.json({ success: false, error: '至少需要一个玩家选择角色' });
    }

    const worldState = RoomManager.startGame(roomId);
    if (!worldState) {
      return NextResponse.json({ success: false, error: '启动游戏失败' });
    }

    return NextResponse.json({
      success: true,
      opening_narrative: room.story_bible.opening_narrative,
      suggested_actions: worldState.suggested_actions,
      ai_controlled_roles: room.ai_controlled_roles.map(rId => {
        const role = room.story_bible.roles.find(r => r.id === rId);
        return { id: rId, name: role?.name || rId };
      }),
      max_actions_per_turn: 2,
    });
  } catch (error: unknown) {
    console.error('[Start Game API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '启动游戏失败',
    }, { status: 500 });
  }
}
