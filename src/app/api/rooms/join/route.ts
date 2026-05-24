// ============================================================
// AI Story Foundry — Join Room by Code API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { room_code: string; player_name: string };

    const result = RoomManager.joinRoom(body.room_code, body.player_name || '玩家');
    if (!result) {
      return NextResponse.json({
        success: false,
        error: '无法加入房间（房间码无效、房间已满或游戏已开始）',
      });
    }

    return NextResponse.json({
      success: true,
      room_id: result.room.id,
      player_id: result.playerId,
    });
  } catch (error: unknown) {
    console.error('[Join Room by Code API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '加入房间失败',
    }, { status: 500 });
  }
}
