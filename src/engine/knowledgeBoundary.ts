// ============================================================
// AI Story Foundry — Knowledge Boundary & View Builder (v2)
// Features: Faction visibility, display name resolution, 
//   multi-channel chat support
// ============================================================

import type {
  StoryBible, WorldState, CharacterState, NPCRuntimeState,
  SuggestedAction, ChatChannel, ChannelType,
} from '@/types/story';
import { getStatDisplayName, getLocationDisplayName } from './ruleEngine';

// --- Display name resolution ---

function resolveRoleName(roleId: string, bible: StoryBible): string {
  return bible.roles.find(r => r.id === roleId)?.name || roleId;
}

function resolveNPCName(npcId: string, bible: StoryBible): string {
  return bible.npcs.find(n => n.id === npcId)?.name || npcId;
}

function resolveLocationName(locId: string, bible: StoryBible): string {
  return getLocationDisplayName(locId, bible);
}

function resolveFactionName(factionId: string, bible: StoryBible): string {
  return bible.factions.find(f => f.id === factionId)?.name || factionId;
}

function resolveKnowledgeTitle(knowledgeId: string, bible: StoryBible): string {
  return bible.knowledge.find(k => k.id === knowledgeId)?.title || knowledgeId;
}

function resolveMetricName(metricId: string, bible: StoryBible): string {
  return bible.metrics.find(m => m.id === metricId)?.name || metricId;
}

// --- Faction Visibility Rules ---

/**
 * Check if a player can see information about a character/NPC of a different faction.
 * Rules:
 * - Same faction: always visible
 * - Different faction: only visible if faction is publicly declared or successfully investigated
 * - No faction (e.g. romance/detective stories): always visible
 */
function canSeeFactionInfo(
  viewerRoleId: string,
  targetFactionId: string | undefined,
  worldState: WorldState,
  bible: StoryBible,
): boolean {
  if (!targetFactionId) return true; // No faction = always visible

  const viewerRole = bible.roles.find(r => r.id === viewerRoleId);
  const viewerFaction = viewerRole?.faction_id;

  // Same faction = always visible
  if (viewerFaction === targetFactionId) return true;

  // Check if the target faction has been publicly revealed
  if (worldState.global_flags[`faction_${targetFactionId}_revealed`]) return true;

  // Check if viewer has investigated this faction
  const viewerState = worldState.characters[viewerRoleId];
  if (viewerState?.knowledge.includes(`faction_${targetFactionId}_discovered`)) return true;

  // Hidden faction = not visible
  const factionDef = bible.factions.find(f => f.id === targetFactionId);
  if (factionDef?.is_hidden) return false;

  // Non-hidden faction = visible by default
  return true;
}

/**
 * Check if a private chat channel is available between two roles.
 * - Same faction: always available
 * - Different factions: requires an "acquaintance event" (shared interaction)
 */
export function canPrivateChat(
  roleA: string,
  roleB: string,
  worldState: WorldState,
  bible: StoryBible,
): { available: boolean; reason?: string } {
  const roleDefA = bible.roles.find(r => r.id === roleA);
  const roleDefB = bible.roles.find(r => r.id === roleB);

  // If story has no factions, private chat is always available
  const hasFactions = bible.factions.length > 0 && bible.factions.some(f => !f.is_hidden || true);
  const isFactionStory = bible.genre?.includes('阵营') || bible.factions.length >= 2;

  if (!isFactionStory) {
    return { available: true };
  }

  // Same faction
  if (roleDefA?.faction_id && roleDefA.faction_id === roleDefB?.faction_id) {
    return { available: true };
  }

  // Check for shared interaction (acquaintance event)
  const hasMet = worldState.global_flags[`met_${roleA}_${roleB}`] ||
                 worldState.global_flags[`met_${roleB}_${roleA}`] ||
                 worldState.global_flags[`shared_event_${roleA}_${roleB}`];

  if (hasMet) {
    return { available: true };
  }

  // Check if they're in the same location
  const stateA = worldState.characters[roleA];
  const stateB = worldState.characters[roleB];
  if (stateA?.location === stateB?.location) {
    return { available: true };
  }

  return {
    available: false,
    reason: '你们尚未有足够的交集来发起私聊。需要先在同一个地点互动或共同经历事件。',
  };
}

// --- Build available chat channels ---

export function buildChatChannels(
  roleId: string,
  worldState: WorldState,
  bible: StoryBible,
  allPlayerRoles: string[],
): ChatChannel[] {
  const channels: ChatChannel[] = [];
  const viewerRole = bible.roles.find(r => r.id === roleId);
  const viewerFaction = viewerRole?.faction_id;

  // 1. Public channel (always available)
  channels.push({
    id: 'public',
    name: '公共频道',
    type: 'public',
    participants: allPlayerRoles,
    is_available: true,
  });

  // 2. Faction channel (if applicable)
  if (viewerFaction) {
    const faction = bible.factions.find(f => f.id === viewerFaction);
    const factionMembers = allPlayerRoles.filter(rId => {
      const r = bible.roles.find(ro => ro.id === rId);
      return r?.faction_id === viewerFaction;
    });

    channels.push({
      id: `faction_${viewerFaction}`,
      name: `${faction?.name || '阵营'}频道`,
      type: 'faction',
      participants: factionMembers,
      is_available: factionMembers.length > 0,
    });
  }

  // 3. Private chat channels
  for (const otherRoleId of allPlayerRoles) {
    if (otherRoleId === roleId) continue;

    const otherRole = bible.roles.find(r => r.id === otherRoleId);
    const { available, reason } = canPrivateChat(roleId, otherRoleId, worldState, bible);

    channels.push({
      id: `private_${[roleId, otherRoleId].sort().join('_')}`,
      name: `与${otherRole?.name || otherRoleId}私聊`,
      type: 'private',
      participants: [roleId, otherRoleId],
      is_available: available,
      unavailable_reason: reason,
    });
  }

  return channels;
}

// --- Player View (the main output for the client) ---

export interface PlayerView {
  role: {
    id: string;
    name: string;
    title: string;
    description: string;
    personality: string;
    status: CharacterState['status'];
    location: string; // Display name
    location_id: string; // Internal ID (not shown in UI)
    stats: Record<string, { value: number; display_name: string }>;
    skills: string[];
    faction?: string; // Display name
    actions_remaining: number;
  };
  known_facts: string[];
  known_npcs: Array<{
    name: string;
    title: string;
    description: string;
    location_hint: string;
    faction?: string; // Only shown if faction is visible
  }>;
  visible_characters: Array<{
    name: string;
    title: string;
    location_hint: string;
    faction?: string;
    status: string;
  }>;
  current_narrative: string;
  suggested_actions: SuggestedAction[];
  ai_action_hints: string[];
  metrics: Record<string, {
    display_name: string;
    current_value: number | string;
    description: string;
  }>;
  visible_factions: Array<{
    id: string;
    name: string;
    description: string;
    visible_members: string[];
  }>;
  evidence: string[];
  metric_names: Record<string, string>;
  known_locations: Array<{
    id: string;
    name: string;
  }>;
  current_chapter: {
    title: string;
    objectives: string[];
  };
  chat_channels: ChatChannel[];
  turn: number;
  chapter: string;
  actions_this_turn: number;
  max_actions_per_turn: number;
}

export function buildPlayerView(
  roleId: string,
  worldState: WorldState,
  bible: StoryBible,
  allPlayerRoleIds: string[] = [],
): PlayerView | null {
  const charState = worldState.characters[roleId];
  if (!charState) return null;

  const roleDef = bible.roles.find(r => r.id === roleId);
  if (!roleDef) return null;

  const chapter = bible.chapters[worldState.chapter_index] || bible.chapters[0];

  // --- Role info ---
  const factionDisplay = roleDef.faction_id && canSeeFactionInfo(roleId, roleDef.faction_id, worldState, bible)
    ? resolveFactionName(roleDef.faction_id, bible)
    : undefined;

  const statsDisplay: Record<string, { value: number; display_name: string }> = {};
  for (const [key, value] of Object.entries(charState.stats)) {
    statsDisplay[key] = {
      value,
      display_name: getStatDisplayName(key),
    };
  }

  // --- Known facts (resolve IDs to titles, or pass through descriptive text) ---
  const knownFacts = charState.knowledge
    .map(kId => {
      // Try to resolve as knowledge entry ID
      const entry = bible.knowledge.find(k => k.id === kId);
      if (entry) return `${entry.title}: ${entry.content}`;
      // Handle faction discovery
      if (kId.startsWith('faction_') && kId.endsWith('_discovered')) {
        const fId = kId.replace('faction_', '').replace('_discovered', '');
        const faction = bible.factions.find(f => f.id === fId);
        if (faction) return `发现了${faction.name}阵营的存在`;
      }
      // If it looks like a descriptive text (not an internal ID), pass it through
      // Internal IDs typically contain underscores and are lowercase English
      if (kId.length > 5 && /[\u4e00-\u9fff]/.test(kId)) {
        return kId; // Chinese text, pass through
      }
      // Skip unknown internal IDs to prevent leakage
      return null;
    })
    .filter((f): f is string => f !== null);

  // --- Known NPCs (only visible if in accessible location or previously met) ---
  const knownNPCs = Object.entries(worldState.npc_states)
    .filter(([, ns]) => {
      // Always visible if in same location
      if (ns.location === charState.location) return true;
      // Visible if previously met
      if (worldState.global_flags[`met_${roleId}_npc_${ns.npc_id}`]) return true;
      // Visible if in an accessible location and not hidden
      const loc = bible.world_setting.key_locations.find(l => l.id === ns.location);
      return loc && !loc.hidden && loc.accessible !== false && ns.status === 'alive';
    })
    .map(([npcId, ns]) => {
      const npcDef = bible.npcs.find(n => n.id === npcId);
      if (!npcDef) return null;

      const npcFactionVisible = canSeeFactionInfo(roleId, npcDef.faction_id, worldState, bible);
      const sameLocation = ns.location === charState.location;

      return {
        name: npcDef.name,
        title: npcDef.title,
        description: npcDef.description,
        location_hint: sameLocation ? '与你同处一室' : `可能在${resolveLocationName(ns.location, bible)}`,
        faction: npcFactionVisible && npcDef.faction_id
          ? resolveFactionName(npcDef.faction_id, bible)
          : undefined,
      };
    })
    .filter(Boolean) as PlayerView['known_npcs'];

  // --- Visible other characters ---
  const visibleCharacters = Object.entries(worldState.characters)
    .filter(([cId, cs]) => cId !== roleId && cs.status !== 'dead')
    .map(([cId, cs]) => {
      const cRole = bible.roles.find(r => r.id === cId);
      if (!cRole) return null;

      // Check faction visibility
      const targetFactionVisible = canSeeFactionInfo(roleId, cRole.faction_id, worldState, bible);
      const sameLocation = cs.location === charState.location;

      return {
        name: cRole.name,
        title: cRole.title,
        location_hint: sameLocation ? '与你同处一室' : '不在你附近',
        faction: targetFactionVisible && cRole.faction_id
          ? resolveFactionName(cRole.faction_id, bible)
          : undefined,
        status: cs.status === 'alive' ? '存活' : cs.status,
      };
    })
    .filter(Boolean) as PlayerView['visible_characters'];

  // --- AI action hints (narrative hints for hidden NPC actions) ---
  const aiActionHints = (worldState.ai_action_log || [])
    .filter(log => log.is_visible || log.role_id === roleId) // Show visible actions or own actions
    .map(log => log.narrative);

  // --- Metrics (resolve display names) ---
  const metricsDisplay: Record<string, { display_name: string; current_value: number | string; description: string }> = {};
  for (const [metricId, metricState] of Object.entries(worldState.metrics)) {
    const metricDef = bible.metrics.find(m => m.id === metricId);
    if (metricDef && !metricDef.is_hidden) {
      metricsDisplay[metricId] = {
        display_name: metricDef.name,
        current_value: metricState.current_value,
        description: metricDef.description,
      };
    }
  }

  // --- Chat channels ---
  const chatChannels = buildChatChannels(roleId, worldState, bible, allPlayerRoleIds);

  // --- Turn info ---
  const turnRecord = worldState.turn_actions[roleId];
  const actionsThisTurn = turnRecord?.action_count || 0;

  return {
    role: {
      id: roleDef.id,
      name: roleDef.name,
      title: roleDef.title,
      description: roleDef.description,
      personality: roleDef.personality,
      status: charState.status,
      location: resolveLocationName(charState.location, bible),
      location_id: charState.location,
      stats: statsDisplay,
      skills: roleDef.skills || [],
      faction: factionDisplay,
      actions_remaining: charState.actions_remaining,
    },
    known_facts: knownFacts,
    known_npcs: knownNPCs,
    visible_characters: visibleCharacters,
    current_narrative: worldState.current_narrative,
    suggested_actions: worldState.suggested_actions || [],
    ai_action_hints: aiActionHints,
    metrics: metricsDisplay,
    visible_factions: bible.factions
      .filter(f => canSeeFactionInfo(roleId, f.id, worldState, bible))
      .map(f => ({
        id: f.id,
        name: f.name,
        description: f.description,
        visible_members: bible.roles
          .filter(r => r.faction_id === f.id)
          .map(r => r.name),
      })),
    evidence: charState.knowledge
      .filter(kId => {
        const entry = bible.knowledge.find(k => k.id === kId);
        return entry && entry.category === 'evidence';
      })
      .map(kId => {
        const entry = bible.knowledge.find(k => k.id === kId)!;
        return `${entry.title}: ${entry.content}`;
      }),
    metric_names: Object.fromEntries(
      bible.metrics.map(m => [m.id, m.name])
    ),
    known_locations: bible.world_setting.key_locations
      .filter(l => l.accessible !== false && !l.hidden)
      .map(l => ({ id: l.id, name: l.name })),
    current_chapter: {
      title: chapter?.title || '序章',
      objectives: chapter?.objectives || [],
    },
    chat_channels: chatChannels,
    turn: worldState.turn,
    chapter: chapter?.title || '序章',
    actions_this_turn: actionsThisTurn,
    max_actions_per_turn: 2,
  };
}
