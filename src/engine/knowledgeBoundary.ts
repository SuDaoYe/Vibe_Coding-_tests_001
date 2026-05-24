// ============================================================
// AI Story Foundry — Knowledge Boundary & Display Sanitizer
// ============================================================

import type { StoryBible, WorldState, CharacterState } from '@/types/story';

export interface PlayerView {
  role: {
    id: string;
    name: string;
    title: string;
    description: string;
    personality: string;
    status: CharacterState['status'];
    location: string;
    stats: Record<string, number>;
    skills: string[];
  };
  known_facts: string[];
  known_npcs: { id: string; name: string; title: string; description: string; location_hint: string }[];
  known_locations: { id: string; name: string; description: string }[];
  visible_metrics: { id: string; name: string; value: string; hint: string }[];
  unlocked_events: { id: string; name: string; description: string }[];
  suggested_actions: import('@/types/story').SuggestedAction[];
  current_narrative: string;
  current_chapter: { title: string; description: string; objectives: string[] };
  visible_factions: { id: string; name: string; description: string; visible_members: string[] }[];
  evidence: string[];
  turn: number;
}

export function buildPlayerView(
  playerId: string,
  worldState: WorldState,
  bible: StoryBible,
): PlayerView | null {
  const player = Object.entries(worldState.characters).find(
    ([, state]) => state.role_id && bible.roles.find(r => r.id === state.role_id)?.is_playable
  );
  
  // Find character state by matching through room players
  // Actually we need the role_id from the player context
  // For now, we accept the role_id directly
  const charState = worldState.characters[playerId];
  if (!charState) return null;

  const role = bible.roles.find(r => r.id === playerId);
  if (!role) return null;

  // Build known facts
  const knownFacts = charState.knowledge.map(kId => {
    const entry = bible.knowledge.find(k => k.id === kId);
    return entry ? `${entry.title}: ${entry.content}` : kId;
  });

  // Build known NPCs (only those the player has encountered or knows about)
  const knownNpcs: PlayerView['known_npcs'] = [];
  for (const [npcId, npcState] of Object.entries(worldState.npc_states)) {
    const npc = bible.npcs.find(n => n.id === npcId);
    if (npc && npcState.status !== 'dead') {
      // Player knows NPC if they are in the same location or have interacted
      const sameLocation = npcState.location === charState.location;
      const hasKnowledge = charState.knowledge.some(k => k.includes(npcId));
      if (sameLocation || hasKnowledge || worldState.turn <= 1) {
        knownNpcs.push({
          id: npc.id,
          name: npc.name,
          title: npc.title,
          description: npc.description,
          location_hint: sameLocation ? '与你同处一室' : '不知去向',
        });
      }
    }
  }

  // Build known locations
  const knownLocations = bible.world_setting.key_locations
    .filter(loc => !loc.hidden || charState.knowledge.includes(`location:${loc.id}`))
    .map(loc => ({ id: loc.id, name: loc.name, description: loc.description }));

  // Build visible metrics
  const visibleMetrics: PlayerView['visible_metrics'] = [];
  for (const [metricId, metricState] of Object.entries(worldState.metrics)) {
    const metricDef = bible.metrics.find(m => m.id === metricId);
    if (!metricDef) continue;

    let displayValue: string;
    let hint: string;

    if (metricDef.is_hidden) {
      // Fuzzy display for hidden metrics
      const val = typeof metricState.current_value === 'number' ? metricState.current_value : 0;
      if (metricDef.display_hint === 'vague') {
        if (val <= 3) { displayValue = '平静'; hint = '一切似乎很正常'; }
        else if (val <= 6) { displayValue = '不安'; hint = '你感到有些不对劲'; }
        else { displayValue = '危机'; hint = '危险正在逼近！'; }
      } else {
        displayValue = '???'; hint = '你无法感知这个指标';
      }
    } else if (metricDef.display_hint === 'range') {
      const val = typeof metricState.current_value === 'number' ? metricState.current_value : 0;
      if (val <= 3) { displayValue = '低'; hint = '相对安全'; }
      else if (val <= 6) { displayValue = '中'; hint = '需要警惕'; }
      else { displayValue = '高'; hint = '非常危险！'; }
    } else {
      displayValue = String(metricState.current_value);
      hint = metricDef.description;
    }

    visibleMetrics.push({ id: metricId, name: metricDef.name, value: displayValue, hint });
  }

  // Build unlocked events
  const unlockedEvents = bible.events
    .filter(e => !e.is_hidden || worldState.triggered_events.includes(e.id))
    .filter(e => worldState.triggered_events.includes(e.id))
    .map(e => ({ id: e.id, name: e.name, description: e.description }));

  // Build visible factions
  const visibleFactions: PlayerView['visible_factions'] = [];
  for (const faction of bible.factions) {
    if (faction.is_hidden) {
      // Only show hidden faction if player has relevant knowledge
      const hasIntel = charState.knowledge.some(k => k.includes(faction.id));
      if (!hasIntel) continue;
    }
    visibleFactions.push({
      id: faction.id,
      name: faction.name,
      description: faction.description,
      visible_members: faction.members.filter(m => {
        // Only show members the player knows about
        return knownNpcs.some(n => n.id === m) || worldState.characters[m];
      }),
    });
  }

  // Build evidence list from knowledge
  const evidence = charState.knowledge.filter(k => {
    const entry = bible.knowledge.find(ke => ke.id === k);
    return entry && (entry.category === 'clue' || entry.category === 'secret');
  });

  // Current chapter
  const chapter = bible.chapters[worldState.chapter_index] || bible.chapters[0];

  return {
    role: {
      id: role.id,
      name: role.name,
      title: role.title,
      description: role.description,
      personality: role.personality,
      status: charState.status,
      location: charState.location,
      stats: charState.stats,
      skills: role.skills || [],
    },
    known_facts: knownFacts,
    known_npcs: knownNpcs,
    known_locations: knownLocations,
    visible_metrics: visibleMetrics,
    unlocked_events: unlockedEvents,
    suggested_actions: worldState.suggested_actions,
    current_narrative: worldState.current_narrative,
    current_chapter: {
      title: chapter?.title || '序章',
      description: chapter?.description || '',
      objectives: chapter?.objectives || [],
    },
    visible_factions: visibleFactions,
    evidence,
    turn: worldState.turn,
  };
}
