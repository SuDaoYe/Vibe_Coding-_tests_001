// ============================================================
// AI Story Foundry — Room Manager (v2)
// Features: AI-controlled roles, 2-action turns, 
//   faction-aware chat channels
// ============================================================

import type {
  StoryBible, Room, Player, WorldState, CharacterState,
  NPCRuntimeState, MetricState, RoomStatus,
} from '@/types/story';

// Use globalThis to persist rooms across HMR restarts in dev mode
const globalForRooms = globalThis as unknown as {
  __rooms?: Map<string, Room>;
  __playerRoomMap?: Map<string, string>;
};

const rooms = globalForRooms.__rooms ?? new Map<string, Room>();
globalForRooms.__rooms = rooms;

const playerRoomMap = globalForRooms.__playerRoomMap ?? new Map<string, string>();
globalForRooms.__playerRoomMap = playerRoomMap;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function generatePlayerId(): string {
  return `player_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const MAX_ACTIONS_PER_TURN = 2;

/** Create initial world state from a Story Bible */
export function createWorldState(bible: StoryBible): WorldState {
  const characters: Record<string, CharacterState> = {};

  for (const role of bible.roles) {
    if (!role.is_playable) continue;
    characters[role.id] = {
      role_id: role.id,
      status: 'alive',
      location: role.starting_location,
      knowledge: [...role.starting_knowledge],
      flags: {},
      active_modifiers: [],
      stats: { ...(role.stats || {}) },
      actions_remaining: MAX_ACTIONS_PER_TURN,
      is_ai_controlled: true, // Will be set to false when a human selects this role
    };
  }

  const npcStates: Record<string, NPCRuntimeState> = {};
  for (const npc of bible.npcs) {
    npcStates[npc.id] = {
      npc_id: npc.id,
      location: npc.location,
      status: 'alive',
      knowledge: [...npc.knowledge_scope],
      flags: {},
      current_goal: npc.goals[0] || '观察局势',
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
    relationships[`${rel.source}_${rel.target}`] = rel.initial_value;
  }

  const knownFacts: Record<string, string[]> = {};
  for (const role of bible.roles) {
    if (role.is_playable) {
      knownFacts[role.id] = [...role.starting_knowledge];
    }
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
    suggested_actions: [],
    last_action_result: null,
    turn_actions: {},
    ai_action_log: [],
  };
}

/** Generate basic suggested actions for initial state */
function generateInitialSuggestedActions(bible: StoryBible): { id: string; label: string; category: import('@/types/story').ActionCategory; description: string; target?: string; risk_level?: 'low' | 'medium' | 'high' | 'extreme'; ending_direction?: string }[] {
  const actions: { id: string; label: string; category: import('@/types/story').ActionCategory; description: string; target?: string; risk_level?: 'low' | 'medium' | 'high' | 'extreme'; ending_direction?: string }[] = [];

  for (const loc of bible.world_setting.key_locations.slice(0, 2)) {
    if (!loc.accessible) continue;
    actions.push({
      id: `sa_search_${loc.id}`,
      label: `搜查${loc.name}`,
      category: 'search',
      description: `仔细搜查${loc.name}中的每一个角落，寻找可能与剧情有关的线索。`,
      target: loc.id,
      risk_level: 'low',
    });
  }
  for (const npc of bible.npcs.slice(0, 2)) {
    actions.push({
      id: `sa_talk_${npc.id}`,
      label: `与${npc.name}交谈`,
      category: 'talk',
      description: `找${npc.name}聊聊，看看他知道些什么。`,
      target: npc.id,
      risk_level: 'low',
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
      ai_controlled_roles: [], // Will be populated on game start
    };

    rooms.set(roomId, room);
    playerRoomMap.set(playerId, roomId);

    return { room, playerId };
  },

  joinRoom(roomCode: string, playerName: string): { room: Room; playerId: string } | null {
    const room = Array.from(rooms.values()).find(r => r.code === roomCode);
    if (!room) return null;
    if (room.status === 'running' || room.status === 'finished') return null;
    if (room.players.length >= room.story_bible.roles.filter(r => r.is_playable).length) return null;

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

    // Only set status to 'ready' if game hasn't started yet
    if (room.status === 'waiting' && room.players.some(p => p.role_id)) {
      room.status = 'ready';
    }

    return { room, playerId };
  },

  selectRole(roomId: string, playerId: string, roleId: string): boolean {
    const room = rooms.get(roomId);
    if (!room) {
      console.error('[RoomManager] selectRole: room not found', roomId);
      return false;
    }

    // Validate that the role exists
    const role = room.story_bible.roles.find(r => r.id === roleId && r.is_playable);
    if (!role) {
      console.error('[RoomManager] selectRole: role not found or not playable', roleId, 'available:', room.story_bible.roles.map(r => `${r.id}(playable:${r.is_playable})`));
      return false;
    }

    // Check if role is already taken
    if (room.players.some(p => p.role_id === roleId && p.id !== playerId)) {
      console.error('[RoomManager] selectRole: role already taken', roleId);
      return false;
    }

    const player = room.players.find(p => p.id === playerId);
    if (!player) {
      console.error('[RoomManager] selectRole: player not found', playerId, 'players:', room.players.map(p => p.id));
      return false;
    }

    player.role_id = roleId;

    // Only set status to 'ready' if game hasn't started yet
    if (room.status === 'waiting' && room.players.some(p => p.role_id)) {
      room.status = 'ready';
    }

    return true;
  },

  startGame(roomId: string): WorldState | null {
    const room = rooms.get(roomId);
    if (!room) return null;

    const worldState = createWorldState(room.story_bible);

    // Determine which roles are AI-controlled (not selected by human players)
    const selectedRoles = new Set(room.players.filter(p => p.role_id).map(p => p.role_id));
    const aiControlledRoles: string[] = [];

    for (const role of room.story_bible.roles) {
      if (role.is_playable && !selectedRoles.has(role.id)) {
        aiControlledRoles.push(role.id);
        // Mark character as AI-controlled
        if (worldState.characters[role.id]) {
          worldState.characters[role.id].is_ai_controlled = true;
        }
      } else if (role.is_playable && selectedRoles.has(role.id)) {
        // Mark as human-controlled
        if (worldState.characters[role.id]) {
          worldState.characters[role.id].is_ai_controlled = false;
        }
      }
    }

    room.ai_controlled_roles = aiControlledRoles;
    room.world_state = worldState;
    room.status = 'running';
    room.current_chapter = 0;

    // Generate initial suggested actions
    worldState.suggested_actions = generateInitialSuggestedActions(room.story_bible);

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

  setRoomStatus(roomId: string, status: RoomStatus): boolean {
    const room = rooms.get(roomId);
    if (!room) return false;
    room.status = status;
    return true;
  },

  getAllRooms(): Room[] {
    return Array.from(rooms.values());
  },

  /** Get list of AI-controlled role IDs for a room */
  getAIControlledRoles(roomId: string): string[] {
    const room = rooms.get(roomId);
    return room?.ai_controlled_roles || [];
  },
};
