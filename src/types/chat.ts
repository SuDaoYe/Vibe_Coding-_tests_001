// ============================================================
// AI Story Foundry — Chat Type Definitions
// ============================================================

import type { ChatMessage, ChannelType } from './story';

export type { ChatMessage, ChannelType };

export interface SendMessageRequest {
  player_id: string;
  content: string;
  channel: ChannelType;
  channel_id: string;
}

export interface SendMessageResponse {
  success: boolean;
  message?: ChatMessage;
  action_hint?: {
    suggested_action: string;
    original_message: string;
  };
  error?: string;
}

export interface ChatHistoryResponse {
  messages: ChatMessage[];
  available_channels: {
    id: string;
    name: string;
    type: ChannelType;
    members?: string[];
  }[];
}
