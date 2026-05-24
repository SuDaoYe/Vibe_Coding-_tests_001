// ============================================================
// AI Story Foundry — Story Generation API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import type { StorySeed, StoryBible, PlayabilityReport } from '@/types/story';
import { DEMO_STORY_BIBLE } from '@/engine/demoStoryBible';
import { validateStoryBible } from '@/engine/storyBibleValidator';
import { RoomManager } from '@/lib/roomManager';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as StorySeed & { player_name?: string };

    // Demo mode
    if (body.is_demo) {
      const validation = validateStoryBible(DEMO_STORY_BIBLE);
      if (!validation.valid) {
        return NextResponse.json({
          success: false,
          error: `Demo Story Bible 校验失败: ${validation.issues.map(i => i.message).join('; ')}`,
        });
      }

      // Create room with demo story
      const { room, playerId } = RoomManager.createRoom(
        DEMO_STORY_BIBLE,
        body.player_name || '玩家',
      );

      return NextResponse.json({
        success: true,
        story_bible: DEMO_STORY_BIBLE,
        validation,
        playability: {
          score: 8,
          has_conflict: true,
          has_factions: true,
          has_relationships: true,
          has_investigation: true,
          has_resource_management: false,
          has_pressure: true,
          suggestions: [],
          genre_modules: ['investigation', 'horror', 'faction', 'knowledge_boundary'],
        } as PlayabilityReport,
        room_code: room.code,
        room_id: room.id,
        player_id: playerId,
      });
    }

    // Full generation mode (placeholder - requires AI generation pipeline)
    // For MVP, we also return demo if no proper story is provided
    if (!body.idea && !body.full_text) {
      return NextResponse.json({
        success: false,
        error: '请提供故事创意或完整剧本',
      });
    }

    // For now, create a room with the demo story bible
    // In production, this would call the AI story generation pipeline
    const { room, playerId } = RoomManager.createRoom(
      DEMO_STORY_BIBLE,
      body.player_name || '玩家',
    );

    return NextResponse.json({
      success: true,
      story_bible: DEMO_STORY_BIBLE,
      validation: validateStoryBible(DEMO_STORY_BIBLE),
      playability: {
        score: 8,
        has_conflict: true,
        has_factions: true,
        has_relationships: true,
        has_investigation: true,
        has_resource_management: false,
        has_pressure: true,
        suggestions: [],
        genre_modules: ['investigation', 'horror', 'faction', 'knowledge_boundary'],
      } as PlayabilityReport,
      room_code: room.code,
      room_id: room.id,
      player_id: playerId,
    });
  } catch (error: unknown) {
    console.error('[Story Generate API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '故事生成失败',
    }, { status: 500 });
  }
}
