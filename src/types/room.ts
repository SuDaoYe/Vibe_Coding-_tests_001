// ============================================================
// AI Story Foundry — Room Type Definitions
// ============================================================

import type { Room, Player, RoomStatus } from './story';

export type { Room, Player, RoomStatus };

export interface CreateRoomRequest {
  story_bible_id?: string;
  story_bible?: import('./story').StoryBible;
  host_name: string;
}

export interface CreateRoomResponse {
  success: boolean;
  room_code: string;
  room_id: string;
  player_id: string;
  error?: string;
}

export interface JoinRoomRequest {
  room_code: string;
  player_name: string;
}

export interface JoinRoomResponse {
  success: boolean;
  room_id: string;
  player_id: string;
  error?: string;
}

export interface SelectRoleRequest {
  player_id: string;
  role_id: string;
}

export interface RoomStateResponse {
  room_id: string;
  code: string;
  status: RoomStatus;
  players: Player[];
  available_roles: import('./story').RoleDef[];
  current_chapter: number;
  story_title: string;
}

export interface StartGameResponse {
  success: boolean;
  opening_narrative: string;
  world_state: import('./story').WorldState;
  error?: string;
}
