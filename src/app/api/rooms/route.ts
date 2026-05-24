// ============================================================
// AI Story Foundry — Room API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';
import { DEMO_STORY_BIBLE } from '@/engine/demoStoryBible';
import { validateStoryBible } from '@/engine/storyBibleValidator';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { player_name: string; story_bible?: import('@/types/story').StoryBible };

    const bible = body.story_bible || DEMO_STORY_BIBLE;
    const validation = validateStoryBible(bible);

    if (!validation.valid) {
      return NextResponse.json({
        success: false,
        error: `Story Bible 校验失败: ${validation.issues.filter(i => i.severity === 'error').map(i => i.message).join('; ')}`,
      });
    }

    const { room, playerId } = RoomManager.createRoom(bible, body.player_name || '玩家');

    return NextResponse.json({
      success: true,
      room_code: room.code,
      room_id: room.id,
      player_id: playerId,
    });
  } catch (error: unknown) {
    console.error('[Room Create API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '创建房间失败',
    }, { status: 500 });
  }
}
