import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';
import { processAction, checkForEnding } from '@/engine/ruleEngine';
import { parseActionWithAI, createActionFromParsed, createSuggestedActionToAction } from '@/engine/actionParser';
import type { StructuredAction } from '@/types/story';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;

  try {
    const room = RoomManager.getRoom(roomId);
    if (!room || !room.world_state) {
      return NextResponse.json({ success: false, error: '房间不存在或游戏未开始' }, { status: 404 });
    }

    const body = await request.json() as {
      player_id: string;
      action_text?: string;
      action_id?: string;
      suggested_action_id?: string;
      source?: string;
    };

    const { player_id, action_text, action_id, suggested_action_id, source } = body;

    if (!player_id) {
      return NextResponse.json({ success: false, error: '缺少玩家ID' }, { status: 400 });
    }

    // Find player and their role
    const player = room.players.find(p => p.id === player_id);
    if (!player || !player.role_id) {
      return NextResponse.json({ success: false, error: '玩家未选择角色' }, { status: 400 });
    }

    // Check action budget
    const charState = room.world_state.characters[player.role_id];
    if (charState && charState.actions_remaining <= 0) {
      return NextResponse.json({
        success: false,
        error: '本回合行动次数已用完',
        actions_remaining: 0,
        max_actions: 2,
      }, { status: 400 });
    }

    // Parse action
    const effectiveActionId = action_id || suggested_action_id;
    let action: StructuredAction;
    if (effectiveActionId) {
      const suggested = room.world_state.suggested_actions.find(sa => sa.id === effectiveActionId);
      if (!suggested) {
        return NextResponse.json({ success: false, error: '无效的行动ID' }, { status: 400 });
      }
      action = createSuggestedActionToAction(
        suggested,
        player_id,
        player.role_id,
        charState?.location || '',
        room.world_state.turn,
      );
    } else if (action_text) {
      const parsed = await parseActionWithAI(
        action_text,
        player.role_id,
        charState?.location || '',
        `回合${room.world_state.turn}，${room.story_bible.title}`,
      );
      action = createActionFromParsed(
        parsed,
        player_id,
        player.role_id,
        charState?.location || '',
        (source || 'free_action') as StructuredAction['source'],
        room.world_state.turn,
      );
    } else {
      return NextResponse.json({ success: false, error: '请提供行动描述或选择推荐行动' }, { status: 400 });
    }

    // Get AI-controlled roles
    const aiControlledRoles = RoomManager.getAIControlledRoles(roomId);

    // Process action through rule engine
    const result = await processAction(action, room.world_state, room.story_bible, aiControlledRoles);

    // Update world state
    RoomManager.updateWorldState(roomId, (ws) => {
      // Merge all changes from processAction
      Object.assign(ws, room.world_state);
    });

    // Check for ending
    const ending = checkForEnding(room.world_state, room.story_bible);
    if (ending) {
      RoomManager.setRoomStatus(roomId, 'finished');
    }

    // Include action budget info in response
    const updatedCharState = room.world_state.characters[player.role_id];
    const turnRecord = room.world_state.turn_actions[player.role_id];

    return NextResponse.json({
      success: true,
      result,
      actions_remaining: updatedCharState?.actions_remaining ?? 0,
      max_actions_per_turn: 2,
      actions_this_turn: turnRecord?.action_count ?? 0,
      ending: ending || undefined,
      ai_action_hints: room.world_state.ai_action_log
        ?.filter(log => log.is_visible)
        .map(log => log.narrative) || [],
    });
  } catch (error) {
    console.error('[Actions API] Error:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
