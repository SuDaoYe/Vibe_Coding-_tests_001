// ============================================================
// AI Story Foundry — Room Manager (in-memory store)
// ============================================================

import type { Room, Player, WorldState, StoryBible, CharacterState, NPCRuntimeState, MetricState } from '@/types/story';

const rooms = new Map<string, Room>();
const playerRoomMap = new Map<string, string>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  // Ensure uniqueness
  if (Array.from(rooms.values()).some(r => r.code === code)) {
    return generateRoomCode();
  }
  return code;
}

function generatePlayerId(): string {
  return `player_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

function createWorldState(bible: StoryBible): WorldState {
  const characters: Record<string, CharacterState> = {};
  for (const role of bible.roles) {
    if (role.is_playable) {
      characters[role.id] = {
        role_id: role.id,
        status: 'alive',
        location: role.starting_location,
        knowledge: [...role.starting_knowledge],
        flags: {},
        active_modifiers: [],
        stats: { ...(role.stats || {}) },
      };
    }
  }

  const npcStates: Record<string, NPCRuntimeState> = {};
  for (const npc of bible.npcs) {
    npcStates[npc.id] = {
      npc_id: npc.id,
      location: npc.location,
      status: 'alive',
      knowledge: [...npc.knowledge_scope],
      flags: {},
      current_goal: npc.goals[0] || '',
      attitude_toward_players: {},
    };
  }

  const metrics: Record<string, MetricState> = {};
  for (const metric of bible.metrics) {
    metrics[metric.id] = {
      id: metric.id,
      current_value: metric.initial,
      history: [{ turn: 0, value: metric.initial, reason: '初始值' }],
    };
  }

  const relationships: Record<string, number> = {};
  for (const rel of bible.relationships) {
    relationships[`${rel.source}->${rel.target}`] = rel.initial_value;
  }

  const knownFacts: Record<string, string[]> = {};
  for (const role of bible.roles.filter(r => r.is_playable)) {
    knownFacts[role.id] = [...role.starting_knowledge];
  }

  return {
    turn: 0,
    chapter_index: 0,
    characters,
    npc_states: npcStates,
    metrics,
    global_flags: {},
    triggered_events: [],
    relationships,
    known_facts: knownFacts,
    current_narrative: bible.opening_narrative,
    suggested_actions: generateInitialSuggestedActions(bible),
    last_action_result: null,
  };
}

function generateInitialSuggestedActions(bible: StoryBible): { id: string; label: string; category: import('@/types/story').ActionCategory; description: string; target?: string; risk_level?: 'low' | 'medium' | 'high' | 'extreme' }[] {
  const actions = [];
  // Investigation actions based on world
  for (const loc of bible.world_setting.key_locations.slice(0, 3)) {
    if (loc.accessible !== false) {
      actions.push({
        id: `sa_investigate_${loc.id}`,
        label: `调查${loc.name}`,
        category: 'investigate' as const,
        description: `仔细搜查${loc.name}中的每一个角落，寻找可能与圣杯失踪有关的线索。`,
        target: loc.id,
        risk_level: 'low' as const,
      });
    }
  }
  // Talk to NPCs
  for (const npc of bible.npcs.slice(0, 2)) {
    actions.push({
      id: `sa_talk_${npc.id}`,
      label: `与${npc.name}交谈`,
      category: 'talk' as const,
      description: `找${npc.name}聊聊，看看他知道些什么。`,
      target: npc.id,
      risk_level: 'low' as const,
    });
  }
  return actions;
}

export const RoomManager = {
  createRoom(bible: StoryBible, hostName: string): { room: Room; playerId: string } {
    const code = generateRoomCode();
    const roomId = `room_${Date.now()}`;
    const playerId = generatePlayerId();

    const host: Player = {
      id: playerId,
      name: hostName,
      role_id: null,
      is_host: true,
      connected: true,
      joined_at: Date.now(),
    };

    const room: Room = {
      id: roomId,
      code,
      story_bible: bible,
      host_id: playerId,
      players: [host],
      status: 'waiting',
      world_state: null,
      created_at: Date.now(),
      current_chapter: 0,
    };

    rooms.set(roomId, room);
    playerRoomMap.set(playerId, roomId);

    return { room, playerId };
  },

  joinRoom(roomCode: string, playerName: string): { room: Room; playerId: string } | null {
    const room = Array.from(rooms.values()).find(r => r.code === roomCode);
    if (!room) return null;
    if (room.status === 'running' || room.status === 'finished') return null;

    const playerId = generatePlayerId();
    const player: Player = {
      id: playerId,
      name: playerName,
      role_id: null,
      is_host: false,
      connected: true,
      joined_at: Date.now(),
    };

    room.players.push(player);
    playerRoomMap.set(playerId, room.id);

    // Update status to ready if all playable roles are taken or at least one player has a role
    if (room.players.some(p => p.role_id)) {
      room.status = 'ready';
    }

    return { room, playerId };
  },

  selectRole(roomId: string, playerId: string, roleId: string): boolean {
    const room = rooms.get(roomId);
    if (!room) return false;

    // Check if role is already taken
    if (room.players.some(p => p.role_id === roleId && p.id !== playerId)) {
      return false;
    }

    const player = room.players.find(p => p.id === playerId);
    if (!player) return false;

    player.role_id = roleId;

    // Update room status
    if (room.players.some(p => p.role_id)) {
      room.status = 'ready';
    }

    return true;
  },

  startGame(roomId: string): WorldState | null {
    const room = rooms.get(roomId);
    if (!room) return null;

    const worldState = createWorldState(room.story_bible);
    room.world_state = worldState;
    room.status = 'running';
    room.current_chapter = 0;

    return worldState;
  },

  getRoom(roomId: string): Room | undefined {
    return rooms.get(roomId);
  },

  getRoomByCode(code: string): Room | undefined {
    return Array.from(rooms.values()).find(r => r.code === code);
  },

  getRoomByPlayerId(playerId: string): Room | undefined {
    const roomId = playerRoomMap.get(playerId);
    if (!roomId) return undefined;
    return rooms.get(roomId);
  },

  updateWorldState(roomId: string, updater: (ws: WorldState) => void): boolean {
    const room = rooms.get(roomId);
    if (!room || !room.world_state) return false;
    updater(room.world_state);
    return true;
  },

  setRoomStatus(roomId: string, status: Room['status']): boolean {
    const room = rooms.get(roomId);
    if (!room) return false;
    room.status = status;
    return true;
  },

  getAllRooms(): Room[] {
    return Array.from(rooms.values());
  },
};
