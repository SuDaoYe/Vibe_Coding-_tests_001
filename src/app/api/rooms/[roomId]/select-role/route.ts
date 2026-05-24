// ============================================================
// AI Story Foundry — Select Role API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    const { roomId } = await params;
    const body = await request.json() as { player_id: string; role_id: string };

    const success = RoomManager.selectRole(roomId, body.player_id, body.role_id);
    if (!success) {
      return NextResponse.json({
        success: false,
        error: '角色选择失败（角色已被占用或参数无效）',
      });
    }

    const room = RoomManager.getRoom(roomId);
    return NextResponse.json({
      success: true,
      room_status: room?.status,
    });
  } catch (error: unknown) {
    console.error('[Select Role API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '角色选择失败',
    }, { status: 500 });
  }
}
