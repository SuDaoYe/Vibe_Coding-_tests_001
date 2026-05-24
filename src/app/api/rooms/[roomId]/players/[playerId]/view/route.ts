import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';
import { buildPlayerView } from '@/engine/knowledgeBoundary';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string; playerId: string }> },
) {
  const { roomId, playerId } = await params;

  try {
    const room = RoomManager.getRoom(roomId);
    if (!room || !room.world_state) {
      return NextResponse.json({ success: false, error: '房间不存在或游戏未开始' }, { status: 404 });
    }

    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.role_id) {
      return NextResponse.json({ success: false, error: '玩家未选择角色' }, { status: 400 });
    }

    // Get all human player role IDs for chat channel building
    const allPlayerRoleIds = room.players
      .filter(p => p.role_id)
      .map(p => p.role_id!);

    // Include AI-controlled roles in the visible characters list
    const allRoleIds = [...allPlayerRoleIds, ...room.ai_controlled_roles];

    const view = buildPlayerView(player.role_id, room.world_state, room.story_bible, allRoleIds);

    if (!view) {
      return NextResponse.json({ success: false, error: '无法构建玩家视图' }, { status: 500 });
    }

    // Transform metrics from Record format to array format for frontend
    const visible_metrics = Object.entries(view.metrics).map(([id, m]) => ({
      id,
      name: m.display_name,
      value: String(m.current_value),
      hint: m.description,
    }));

    // Transform unlocked_events from world state
    const unlocked_events = (room.world_state.triggered_events || []).map(eId => {
      const eventDef = room.story_bible.events.find(e => e.id === eId);
      return eventDef
        ? { id: eventDef.id, name: eventDef.name, description: eventDef.description }
        : { id: eId, name: eId, description: '' };
    });

    // Build private chat targets from visible characters
    const private_chat_targets = (view.visible_characters || [])
      .filter(vc => vc.status === '存活')
      .map(vc => {
        // Find the matching role definition to get the ID
        const roleDef = room.story_bible.roles.find(r => r.name === vc.name);
        return { id: roleDef?.id || vc.name, name: vc.name };
      });

    // Build the response in the format frontend expects
    const response = {
      role: view.role,
      known_facts: view.known_facts,
      known_npcs: view.known_npcs.map(npc => ({
        name: npc.name,
        title: npc.title,
        description: npc.description,
        location_hint: npc.location_hint,
      })),
      known_locations: view.known_locations.map(loc => {
        const locDef = room.story_bible.world_setting.key_locations.find(l => l.id === loc.id);
        return { id: loc.id, name: loc.name, description: locDef?.description || '' };
      }),
      visible_metrics,
      unlocked_events,
      suggested_actions: view.suggested_actions,
      current_narrative: view.current_narrative,
      current_chapter: view.current_chapter,
      visible_factions: view.visible_factions,
      evidence: view.evidence,
      turn: view.turn,
      actions_remaining: view.role.actions_remaining,
      max_actions_per_turn: view.max_actions_per_turn,
      metric_names: view.metric_names,
      ai_action_hints: view.ai_action_hints,
      chat_channels: view.chat_channels,
      private_chat_targets,
      visible_characters: view.visible_characters,
    };

    return NextResponse.json({ success: true, view: response });
  } catch (error) {
    console.error('[Player View API] Error:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
