// ============================================================
// AI Story Foundry — Submit Action API
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';
import { parseActionLocally, createActionFromParsed, createSuggestedActionToAction } from '@/engine/actionParser';
import { processAction, checkForEnding } from '@/engine/ruleEngine';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  try {
    const { roomId } = await params;
    const body = await request.json() as {
      player_id: string;
      action_text?: string;
      source: import('@/types/story').ActionSource;
      suggested_action_id?: string;
      category?: import('@/types/story').ActionCategory;
      description?: string;
      target?: string;
    };

    const room = RoomManager.getRoom(roomId);
    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    if (room.status !== 'running') {
      return NextResponse.json({ success: false, error: '游戏未在运行中' });
    }

    if (!room.world_state) {
      return NextResponse.json({ success: false, error: '世界状态未初始化' });
    }

    const player = room.players.find(p => p.id === body.player_id);
    if (!player || !player.role_id) {
      return NextResponse.json({ success: false, error: '玩家未找到或未选择角色' });
    }

    const charState = room.world_state.characters[player.role_id];
    if (!charState) {
      return NextResponse.json({ success: false, error: '角色状态未找到' });
    }

    let action: import('@/types/story').StructuredAction;

    if (body.suggested_action_id) {
      // Action from suggested action
      const suggested = room.world_state.suggested_actions.find(
        sa => sa.id === body.suggested_action_id,
      );
      if (!suggested) {
        return NextResponse.json({ success: false, error: '推荐行动未找到' });
      }
      action = createSuggestedActionToAction(
        suggested,
        body.player_id,
        player.role_id,
        charState.location,
        room.world_state.turn,
      );
    } else if (body.action_text) {
      // Free action or chat action
      const parsed = parseActionLocally(
        body.action_text,
        player.role_id,
        charState.location,
      );
      action = createActionFromParsed(
        parsed,
        body.player_id,
        player.role_id,
        charState.location,
        body.source,
        room.world_state.turn,
      );
    } else if (body.category && body.description) {
      // Structured action from client
      action = {
        id: `action_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        player_id: body.player_id,
        role_id: player.role_id,
        category: body.category,
        description: body.description,
        target: body.target,
        location: charState.location,
        source: body.source,
        turn: room.world_state.turn,
      };
    } else {
      return NextResponse.json({ success: false, error: '请提供行动内容' });
    }

    // Process action through rule engine
    const result = await processAction(action, room.world_state, room.story_bible);

    // Update world state in room
    RoomManager.updateWorldState(roomId, (ws) => {
      Object.assign(ws, room.world_state);
    });

    // Check for ending
    const ending = checkForEnding(room.world_state, room.story_bible);
    if (ending) {
      RoomManager.setRoomStatus(roomId, 'finished');
    }

    return NextResponse.json({
      success: true,
      result,
      ending: ending || null,
    });
  } catch (error: unknown) {
    console.error('[Submit Action API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '行动处理失败',
    }, { status: 500 });
  }
}
