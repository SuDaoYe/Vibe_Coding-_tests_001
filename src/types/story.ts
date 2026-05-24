// ============================================================
// AI Story Foundry — Core Type Definitions
// ============================================================

// --- Story Bible Types ---

export interface WorldSetting {
  name: string;
  era: string;
  description: string;
  atmosphere: string;
  key_locations: LocationDef[];
  laws?: string[];
  taboos?: string[];
}

export interface LocationDef {
  id: string;
  name: string;
  description: string;
  parent_location?: string;
  accessible?: boolean;
  hidden?: boolean;
}

export interface RoleDef {
  id: string;
  name: string;
  title: string;
  description: string;
  background: string;
  personality: string;
  starting_location: string;
  starting_knowledge: string[];
  stats?: Record<string, number>;
  skills?: string[];
  secrets?: string[];
  is_playable: boolean;
  faction_id?: string;
}

export interface NPCDef {
  id: string;
  name: string;
  title: string;
  description: string;
  personality: string;
  location: string;
  goals: string[];
  knowledge_scope: string[];
  alliances: string[];
  dialogue_style: string;
  is_ghost?: boolean;
  can_die?: boolean;
  faction_id?: string;
}

export interface FactionDef {
  id: string;
  name: string;
  description: string;
  ideology: string;
  members: string[];
  leader?: string;
  is_hidden?: boolean;
}

export interface ChapterDef {
  id: string;
  title: string;
  description: string;
  trigger_conditions: string[];
  objectives: string[];
  events: string[];
  narrative_hint: string;
}

export interface EventDef {
  id: string;
  name: string;
  description: string;
  trigger: EventTrigger;
  effects: EventEffect[];
  is_hidden: boolean;
  one_time: boolean;
}

export interface EventTrigger {
  type: 'chapter' | 'metric' | 'flag' | 'location' | 'relationship' | 'action' | 'knowledge';
  conditions: string[];
}

export interface EventEffect {
  type: 'metric_change' | 'flag_set' | 'flag_clear' | 'reveal' | 'npc_move' | 'relationship_change' | 'chapter_advance' | 'ending_trigger';
  target: string;
  value?: string | number | boolean;
}

export interface EndingDef {
  id: string;
  title: string;
  description: string;
  conditions: EndingCondition[];
  is_victory: boolean;
  narrative: string;
}

export interface EndingCondition {
  type: 'metric' | 'flag' | 'relationship' | 'chapter' | 'action_count';
  target: string;
  operator: 'gte' | 'lte' | 'eq' | 'neq' | 'contains';
  value: string | number;
}

export interface MetricDef {
  id: string;
  name: string;
  description: string;
  type: 'counter' | 'gauge' | 'enum';
  initial: number | string;
  min?: number;
  max?: number;
  is_hidden: boolean;
  enum_values?: string[];
  display_hint?: 'exact' | 'range' | 'vague';
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
  category: string;
  is_secret: boolean;
  related_entities?: string[];
}

export interface UIWidget {
  key: string;
  position: 'left' | 'center' | 'right';
  priority: number;
  config?: Record<string, unknown>;
}

export interface UIConfig {
  layout: 'three-column' | 'two-column' | 'single';
  widgets: UIWidget[];
  theme_overrides?: Record<string, string>;
}

export interface RuntimeModule {
  name: string;
  enabled: boolean;
  config: Record<string, unknown>;
}

export interface RelationshipDef {
  source: string;
  target: string;
  type: string;
  initial_value: number;
  is_hidden: boolean;
}

export interface VictoryCondition {
  faction_id?: string;
  role_id?: string;
  conditions: EndingCondition[];
  description: string;
}

export interface StoryBible {
  title: string;
  genre: string;
  premise: string;
  world_setting: WorldSetting;
  roles: RoleDef[];
  npcs: NPCDef[];
  factions: FactionDef[];
  chapters: ChapterDef[];
  events: EventDef[];
  endings: EndingDef[];
  metrics: MetricDef[];
  rules: string[];
  knowledge: KnowledgeEntry[];
  ui_config: UIConfig;
  runtime_modules: RuntimeModule[];
  relationships: RelationshipDef[];
  victory_conditions: VictoryCondition[];
  consequence_mode: string;
  opening_narrative: string;
}

// --- Room Types ---

export type RoomStatus = 'waiting' | 'ready' | 'running' | 'paused' | 'finished';

export interface Player {
  id: string;
  name: string;
  role_id: string | null;
  is_host: boolean;
  connected: boolean;
  joined_at: number;
}

export interface Room {
  id: string;
  code: string;
  story_bible: StoryBible;
  host_id: string;
  players: Player[];
  status: RoomStatus;
  world_state: WorldState | null;
  created_at: number;
  current_chapter: number;
  /** Track which roles are controlled by AI NPCs */
  ai_controlled_roles: string[];
}

// --- World State Types ---

export interface CharacterState {
  role_id: string;
  status: 'alive' | 'dead' | 'missing' | 'imprisoned' | 'ghost';
  location: string;
  knowledge: string[];
  flags: Record<string, boolean>;
  active_modifiers: ActiveModifier[];
  stats: Record<string, number>;
  /** Actions remaining this turn (max 2) */
  actions_remaining: number;
  /** Whether this character is AI-controlled */
  is_ai_controlled: boolean;
}

export interface ActiveModifier {
  id: string;
  name: string;
  effect: string;
  duration: number;
  remaining_turns: number;
}

export interface NPCRuntimeState {
  npc_id: string;
  location: string;
  status: 'alive' | 'dead' | 'missing' | 'hostile' | 'friendly' | 'neutral';
  knowledge: string[];
  flags: Record<string, boolean>;
  current_goal: string;
  attitude_toward_players: Record<string, number>;
}

export interface MetricState {
  id: string;
  current_value: number | string;
  history: { turn: number; value: number | string; reason: string }[];
}

/** Track per-turn actions for each character */
export interface TurnActionRecord {
  role_id: string;
  action_count: number;
  max_actions: number;
}

export interface WorldState {
  turn: number;
  chapter_index: number;
  characters: Record<string, CharacterState>;
  npc_states: Record<string, NPCRuntimeState>;
  metrics: Record<string, MetricState>;
  global_flags: Record<string, boolean | string>;
  triggered_events: string[];
  relationships: Record<string, number>;
  known_facts: Record<string, string[]>;
  current_narrative: string;
  suggested_actions: SuggestedAction[];
  last_action_result: ActionResult | null;
  /** Track who has acted this turn */
  turn_actions: Record<string, TurnActionRecord>;
  /** Actions log for AI NPC actions this turn */
  ai_action_log: { role_id: string; role_name: string; narrative: string; is_visible: boolean }[];
}

// --- Action Types ---

export type ActionCategory = 
  | 'talk' | 'persuade' | 'threaten' | 'deceive' | 'ally' | 'betray' | 'confess'
  | 'investigate' | 'search' | 'track' | 'eavesdrop' | 'interrogate' | 'decode' | 'spy' | 'divination' | 'gather_intelligence'
  | 'command' | 'summon_meeting' | 'gain_support' | 'coup' | 'impeach' | 'appoint'
  | 'attack' | 'assassinate' | 'duel' | 'ambush' | 'defend' | 'execute' | 'sacrifice'
  | 'buy' | 'trade' | 'steal' | 'transport' | 'build';

export type ActionSource = 'suggested_action' | 'free_action' | 'chat' | 'npc_planner' | 'ai_npc';

export interface StructuredAction {
  id: string;
  player_id: string;
  role_id: string;
  category: ActionCategory;
  description: string;
  target?: string;
  location: string;
  source: ActionSource;
  turn: number;
}

export interface SuggestedAction {
  id: string;
  label: string;
  category: ActionCategory;
  description: string;
  target?: string;
  risk_level?: 'low' | 'medium' | 'high' | 'extreme';
  /** Which ending direction this action pushes toward */
  ending_direction?: string;
}

export interface ActionResult {
  action: StructuredAction;
  success: boolean;
  degree: 'critical_success' | 'success' | 'partial' | 'failure' | 'critical_failure';
  narrative: string;
  metric_changes: { metric_id: string; change: number; reason: string }[];
  flag_changes: { flag: string; set: boolean; reason: string }[];
  knowledge_gained: string[];
  relationship_changes: { source: string; target: string; change: number }[];
  location_change?: string;
  status_change?: 'alive' | 'dead' | 'missing' | 'imprisoned' | 'ghost';
  events_triggered: string[];
  suggested_actions: SuggestedAction[];
}

// --- Chat Types ---

export type ChannelType = 'public' | 'faction' | 'private';

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  sender_role?: string;
  channel: ChannelType;
  channel_id: string;
  content: string;
  timestamp: number;
  is_action_hint?: boolean;
}

/** Chat channel definition for UI */
export interface ChatChannel {
  id: string;
  name: string;
  type: ChannelType;
  participants: string[];
  is_available: boolean;
  unavailable_reason?: string;
}

// --- Validation Types ---

export interface ValidationIssue {
  severity: 'error' | 'warning';
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

// --- Playability Types ---

export interface PlayabilityReport {
  score: number;
  has_conflict: boolean;
  has_factions: boolean;
  has_relationships: boolean;
  has_investigation: boolean;
  has_resource_management: boolean;
  has_pressure: boolean;
  suggestions: string[];
  genre_modules: string[];
}

// --- Story Seed (input) ---

export interface StorySeed {
  idea?: string;
  full_text?: string;
  genre?: string;
  opening?: string;
  ending_direction?: string;
  characters?: string;
  worldview?: string;
  is_demo?: boolean;
}
