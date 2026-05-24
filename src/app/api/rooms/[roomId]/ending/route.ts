// ============================================================
// AI Story Foundry — Ending API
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

    const endingId = request.nextUrl.searchParams.get('ending_id');

    // Find ending in story bible
    const ending = endingId
      ? room.story_bible.endings.find(e => e.id === endingId)
      : room.story_bible.endings[0];

    if (!ending) {
      return NextResponse.json({ success: false, error: '结局未找到' });
    }

    return NextResponse.json({
      success: true,
      ending: {
        id: ending.id,
        title: ending.title,
        description: ending.description,
        narrative: ending.narrative,
        is_victory: ending.is_victory,
      },
    });
  } catch (error: unknown) {
    console.error('[Ending API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取结局失败',
    }, { status: 500 });
  }
}
