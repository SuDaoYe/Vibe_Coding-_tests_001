// ============================================================
// AI Story Foundry — Join Room API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    const { roomId } = await params;
    const body = await request.json() as { player_name: string };

    const room = RoomManager.getRoom(roomId);
    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    const result = RoomManager.joinRoom(room.code, body.player_name || '玩家');
    if (!result) {
      return NextResponse.json({
        success: false,
        error: '无法加入房间（房间已满或游戏已开始）',
      });
    }

    return NextResponse.json({
      success: true,
      room_id: result.room.id,
      player_id: result.playerId,
    });
  } catch (error: unknown) {
    console.error('[Join Room API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '加入房间失败',
    }, { status: 500 });
  }
}
