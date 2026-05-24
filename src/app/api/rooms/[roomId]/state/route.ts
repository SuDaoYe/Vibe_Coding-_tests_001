import { NextRequest, NextResponse } from 'next/server';
import { RoomManager } from '@/lib/roomManager';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;

  try {
    const room = RoomManager.getRoom(roomId);
    if (!room) {
      return NextResponse.json({ success: false, error: '房间不存在' }, { status: 404 });
    }

    const playersInfo = room.players.map(p => {
      const role = p.role_id ? room.story_bible.roles.find(r => r.id === p.role_id) : null;
      return {
        id: p.id,
        name: p.name,
        role_id: p.role_id,
        role_name: role?.name || null,
        is_host: p.is_host,
        is_connected: p.connected,
      };
    });

    // Available roles = roles not selected by any player and not yet AI-controlled
    const selectedRoles = new Set(room.players.filter(p => p.role_id).map(p => p.role_id));
    const availableRoles = room.story_bible.roles
      .filter(r => r.is_playable && !selectedRoles.has(r.id))
      .map(r => ({
        id: r.id,
        name: r.name,
        title: r.title,
        description: r.description,
        faction: r.faction_id ? room.story_bible.factions.find(f => f.id === r.faction_id)?.name : undefined,
      }));

    // AI-controlled roles info
    const aiControlledInfo = room.ai_controlled_roles.map(rId => {
      const role = room.story_bible.roles.find(r => r.id === rId);
      return {
        id: rId,
        name: role?.name || rId,
        title: role?.title || '',
      };
    });

    return NextResponse.json({
      success: true,
      room_id: room.id,
      code: room.code,
      status: room.status,
      players: playersInfo,
      available_roles: availableRoles,
      ai_controlled_roles: aiControlledInfo,
      current_chapter: room.current_chapter,
      story_title: room.story_bible.title,
      has_factions: room.story_bible.factions.length > 0,
      max_actions_per_turn: 2,
    });
  } catch (error) {
    console.error('[Room State API] Error:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
