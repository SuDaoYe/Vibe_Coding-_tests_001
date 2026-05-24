// ============================================================
// AI Story Foundry — Action Type Definitions
// ============================================================

import type { StructuredAction, ActionResult, ActionCategory, ActionSource } from './story';

export type { StructuredAction, ActionResult, ActionCategory, ActionSource };

export interface SubmitActionRequest {
  player_id: string;
  action_text: string;
  source: ActionSource;
  suggested_action_id?: string;
}

export interface SubmitActionResponse {
  success: boolean;
  result?: ActionResult;
  error?: string;
}

export interface ParseActionRequest {
  text: string;
  role_id: string;
  location: string;
  context: string;
}

export interface ParsedAction {
  category: ActionCategory;
  description: string;
  target?: string;
  confidence: number;
}
