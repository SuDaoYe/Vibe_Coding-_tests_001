// ============================================================
// AI Story Foundry — Room State API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';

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

    // Build available roles
    const takenRoleIds = new Set(room.players.map(p => p.role_id).filter(Boolean));
    const availableRoles = room.story_bible.roles.filter(
      r => r.is_playable && !takenRoleIds.has(r.id),
    );

    return NextResponse.json({
      success: true,
      room_id: room.id,
      code: room.code,
      status: room.status,
      players: room.players.map(p => ({
        id: p.id,
        name: p.name,
        role_id: p.role_id,
        is_host: p.is_host,
        role_name: p.role_id ? room.story_bible.roles.find(r => r.id === p.role_id)?.name : null,
      })),
      available_roles: availableRoles.map(r => ({
        id: r.id,
        name: r.name,
        title: r.title,
        description: r.description,
      })),
      current_chapter: room.current_chapter,
      story_title: room.story_bible.title,
    });
  } catch (error: unknown) {
    console.error('[Room State API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取房间状态失败',
    }, { status: 500 });
  }
}
