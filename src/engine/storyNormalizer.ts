// ============================================================
// AI Story Foundry — LLM 输出规范化器
// 将 LLM 生成的 JSON 转换为标准 StoryBible 类型
// ============================================================

import type { StoryBible, RoleDef, NPCDef, FactionDef, EventDef, MetricDef, EndingDef, KnowledgeEntry, ChapterDef, WorldSetting, EventTrigger, EventEffect, EndingCondition } from '@/types/story';

// LLM 可能输出的各种非标准字段名的映射
interface RawStoryBible {
  title?: string;
  genre?: string;
  premise?: string;
  world_setting?: Record<string, unknown>;
  playable_characters?: RawRole[];
  characters?: RawRole[];
  roles?: RawRole[];
  npcs?: RawNPC[];
  factions?: RawFaction[];
  chapters?: RawChapter[];
  events?: RawEvent[];
  endings?: RawEnding[];
  metrics?: RawMetric[];
  knowledge?: RawKnowledge[];
  rules?: string[];
  opening_narrative?: string;
  relationships?: unknown[];
  victory_conditions?: unknown[];
  ui_config?: Record<string, unknown>;
  runtime_modules?: unknown[];
  consequence_mode?: string;
  [key: string]: unknown;
}

interface RawRole {
  id?: string;
  name?: string;
  title?: string;
  description?: string;
  background?: string;
  personality?: string;
  starting_location?: string;
  location?: string;
  starting_knowledge?: string[];
  stats?: Record<string, number | { value: number; display_name?: string }>;
  skills?: string[];
  secrets?: string[];
  secret?: string;
  goals?: string[];
  is_playable?: boolean;
  faction_id?: string;
  faction?: string;
  [key: string]: unknown;
}

interface RawNPC {
  id?: string;
  name?: string;
  title?: string;
  description?: string;
  personality?: string;
  location?: string;
  goals?: string[];
  knowledge?: string[];
  knowledge_scope?: string[];
  alliances?: string[];
  dialogue_style?: string;
  is_hostile?: boolean;
  attitude?: string;
  faction_id?: string;
  faction?: string;
  [key: string]: unknown;
}

interface RawFaction {
  id?: string;
  name?: string;
  description?: string;
  ideology?: string;
  goals?: string[];
  members?: string[];
  leader?: string;
  is_hidden?: boolean;
  is_secret?: boolean;
  public_alignment?: string;
  [key: string]: unknown;
}

interface RawChapter {
  id?: string;
  title?: string;
  description?: string;
  trigger_conditions?: string[] | unknown[];
  objectives?: string[];
  events?: string[];
  narrative_hint?: string;
  advancement_conditions?: unknown[];
  [key: string]: unknown;
}

interface RawEvent {
  id?: string;
  name?: string;
  description?: string;
  trigger?: EventTrigger | unknown;
  trigger_conditions?: unknown[];
  effects?: EventEffect[] | unknown;
  narrative?: string;
  is_hidden?: boolean;
  one_time?: boolean;
  [key: string]: unknown;
}

interface RawEnding {
  id?: string;
  title?: string;
  description?: string;
  conditions?: (EndingCondition | unknown)[];
  narrative?: string;
  is_victory?: boolean;
  [key: string]: unknown;
}

interface RawMetric {
  id?: string;
  name?: string;
  description?: string;
  type?: string;
  initial?: number | string;
  initial_value?: number | string;
  min?: number;
  max?: number;
  thresholds?: Record<string, number>;
  is_hidden?: boolean;
  [key: string]: unknown;
}

interface RawKnowledge {
  id?: string;
  name?: string;
  title?: string;
  content?: string;
  category?: string;
  type?: string;
  is_secret?: boolean;
  related_entities?: string[];
  related_factions?: string[];
  access_conditions?: string[];
  [key: string]: unknown;
}

function ensureId(prefix: string, existing?: string, index?: number): string {
  if (existing && typeof existing === 'string' && existing.trim()) return existing.trim();
  return `${prefix}_${index ?? Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeRole(raw: RawRole, index: number): RoleDef {
  const id = ensureId('role', raw.id, index);
  return {
    id,
    name: raw.name || `角色${index + 1}`,
    title: raw.title || '',
    description: raw.description || raw.background || '',
    background: raw.background || raw.description || '',
    personality: raw.personality || '',
    starting_location: raw.starting_location || raw.location || 'unknown_location',
    starting_knowledge: Array.isArray(raw.starting_knowledge) ? raw.starting_knowledge.map(String) : [],
    stats: normalizeStats(raw.stats),
    skills: Array.isArray(raw.skills) ? raw.skills.map(String) : [],
    secrets: raw.secrets ? (Array.isArray(raw.secrets) ? raw.secrets.map(String) : [String(raw.secrets)]) : (raw.secret ? [String(raw.secret)] : []),
    is_playable: raw.is_playable !== false,
    faction_id: raw.faction_id || raw.faction || undefined,
  };
}

function normalizeStats(stats?: Record<string, number | { value: number; display_name?: string }>): Record<string, number> {
  if (!stats || typeof stats !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(stats)) {
    if (typeof val === 'number') {
      result[key] = val;
    } else if (typeof val === 'object' && val !== null && 'value' in val) {
      result[key] = (val as { value: number }).value;
    }
  }
  return result;
}

function normalizeNPC(raw: RawNPC, index: number): NPCDef {
  const id = ensureId('npc', raw.id, index);
  return {
    id,
    name: raw.name || `NPC${index + 1}`,
    title: raw.title || '',
    description: raw.description || '',
    personality: raw.personality || '',
    location: raw.location || 'unknown_location',
    goals: Array.isArray(raw.goals) ? raw.goals.map(String) : [],
    knowledge_scope: Array.isArray(raw.knowledge_scope) ? raw.knowledge_scope.map(String)
      : Array.isArray(raw.knowledge) ? raw.knowledge.map(String) : [],
    alliances: Array.isArray(raw.alliances) ? raw.alliances.map(String) : [],
    dialogue_style: raw.dialogue_style || raw.attitude || '',
    faction_id: raw.faction_id || raw.faction || undefined,
  };
}

function normalizeFaction(raw: RawFaction, index: number): FactionDef {
  const id = ensureId('faction', raw.id, index);
  return {
    id,
    name: raw.name || `阵营${index + 1}`,
    description: raw.description || '',
    ideology: raw.ideology || raw.public_alignment || '',
    members: Array.isArray(raw.members) ? raw.members.map(String) : [],
    leader: raw.leader || undefined,
    is_hidden: raw.is_hidden || raw.is_secret || false,
  };
}

function normalizeChapter(raw: RawChapter, index: number): ChapterDef {
  const id = ensureId('chapter', raw.id, index);
  const triggerConditions = Array.isArray(raw.trigger_conditions)
    ? raw.trigger_conditions.map(c => typeof c === 'string' ? c : JSON.stringify(c))
    : [];
  const objectives = Array.isArray(raw.objectives) ? raw.objectives.map(String) : [];
  const events = Array.isArray(raw.events) ? raw.events.map(String) : [];

  return {
    id,
    title: raw.title || `第${index + 1}章`,
    description: raw.description || '',
    trigger_conditions: triggerConditions,
    objectives,
    events,
    narrative_hint: raw.narrative_hint || '',
  };
}

function normalizeEvent(raw: RawEvent, index: number): EventDef {
  const id = ensureId('event', raw.id, index);
  
  let trigger: EventTrigger;
  if (raw.trigger && typeof raw.trigger === 'object' && 'type' in (raw.trigger as object)) {
    trigger = raw.trigger as EventTrigger;
  } else if (Array.isArray(raw.trigger_conditions) && raw.trigger_conditions.length > 0) {
    // 从 trigger_conditions 数组推断类型
    const firstCond = raw.trigger_conditions[0];
    let triggerType: EventTrigger['type'] = 'metric';
    if (typeof firstCond === 'object' && firstCond !== null) {
      const condType = (firstCond as Record<string, unknown>).type;
      if (condType === 'metric_threshold') triggerType = 'metric';
      else if (condType === 'flag_set' || condType === 'flag_clear') triggerType = 'flag';
      else if (typeof condType === 'string') triggerType = condType as EventTrigger['type'];
    }
    trigger = {
      type: triggerType,
      conditions: raw.trigger_conditions.map(c => typeof c === 'string' ? c : JSON.stringify(c)),
    };
  } else {
    trigger = { type: 'chapter', conditions: [] };
  }

  let effects: EventEffect[];
  if (Array.isArray(raw.effects)) {
    effects = raw.effects.map((e: unknown) => {
      if (typeof e === 'object' && e !== null && 'type' in (e as object)) {
        return e as EventEffect;
      }
      return { type: 'flag_set' as const, target: 'unknown', value: true };
    });
  } else if (raw.effects && typeof raw.effects === 'object') {
    // effects 可能是 { metric_changes: [...], flag_changes: [...] } 格式
    const effectsObj = raw.effects as Record<string, unknown>;
    const result: EventEffect[] = [];
    
    const metricChanges = Array.isArray(effectsObj.metric_changes) ? effectsObj.metric_changes : [];
    for (const mc of metricChanges) {
      if (typeof mc === 'object' && mc !== null) {
        const m = mc as Record<string, unknown>;
        result.push({ type: 'metric_change', target: String(m.metric_id || m.target || ''), value: Number(m.change || m.value || 0) });
      }
    }
    
    const flagChanges = Array.isArray(effectsObj.flag_changes) ? effectsObj.flag_changes : [];
    for (const fc of flagChanges) {
      if (typeof fc === 'object' && fc !== null) {
        const f = fc as Record<string, unknown>;
        result.push({ type: f.set === false ? 'flag_clear' : 'flag_set', target: String(f.flag || f.target || '') });
      }
    }

    effects = result.length > 0 ? result : [{ type: 'flag_set', target: id, value: true }];
  } else {
    effects = [{ type: 'flag_set', target: id, value: true }];
  }

  return {
    id,
    name: raw.name || `事件${index + 1}`,
    description: raw.description || raw.narrative || '',
    trigger,
    effects,
    is_hidden: raw.is_hidden || false,
    one_time: raw.one_time !== false,
  };
}

function normalizeMetric(raw: RawMetric, index: number): MetricDef {
  const id = ensureId('metric', raw.id, index);
  
  let metricType: MetricDef['type'] = 'gauge';
  if (raw.type === 'counter' || raw.type === 'enum') {
    metricType = raw.type;
  }

  return {
    id,
    name: raw.name || `指标${index + 1}`,
    description: raw.description || '',
    type: metricType,
    initial: raw.initial ?? raw.initial_value ?? 50,
    min: raw.min ?? (metricType === 'gauge' ? 0 : undefined),
    max: raw.max ?? (metricType === 'gauge' ? 100 : undefined),
    is_hidden: raw.is_hidden || false,
  };
}

function normalizeEnding(raw: RawEnding, index: number): EndingDef {
  const id = ensureId('ending', raw.id, index);
  
  const conditions: EndingCondition[] = [];
  if (Array.isArray(raw.conditions)) {
    for (const cond of raw.conditions) {
      if (typeof cond === 'object' && cond !== null && 'type' in (cond as object)) {
        const c = cond as Record<string, unknown>;
        conditions.push({
          type: (c.type === 'metric_threshold' ? 'metric' : 
                 c.type === 'flag_set' ? 'flag' : 
                 (c.type as EndingCondition['type'])) || 'metric',
          target: String(c.metric_id || c.flag || c.target || ''),
          operator: (c.operator === '>=' ? 'gte' : c.operator === '<=' ? 'lte' : 
                     c.operator === '==' ? 'eq' : c.operator as EndingCondition['operator']) || 'gte',
          value: typeof c.value === 'string' || typeof c.value === 'number' ? c.value : 0,
        });
      }
    }
  }

  // 如果没有条件，添加一个基于指标的默认条件
  if (conditions.length === 0) {
    conditions.push({
      type: 'flag',
      target: `ending_${id}_reached`,
      operator: 'eq',
      value: 1,
    });
  }

  return {
    id,
    title: raw.title || `结局${index + 1}`,
    description: raw.description || '',
    conditions,
    narrative: raw.narrative || raw.description || '',
    is_victory: raw.is_victory !== false,
  };
}

function normalizeKnowledge(raw: RawKnowledge, index: number): KnowledgeEntry {
  const id = ensureId('know', raw.id, index);
  return {
    id,
    title: raw.title || raw.name || `知识${index + 1}`,
    content: raw.content || '',
    category: raw.category || raw.type || 'general',
    is_secret: raw.is_secret || false,
    related_entities: Array.isArray(raw.related_entities) ? raw.related_entities.map(String) :
                      Array.isArray(raw.related_factions) ? raw.related_factions.map(String) : [],
  };
}

function normalizeWorldSetting(raw?: Record<string, unknown>): WorldSetting {
  if (!raw) {
    return {
      name: '未知世界',
      era: '未知',
      description: '',
      atmosphere: '',
      key_locations: [],
    };
  }

  const locations = Array.isArray(raw.key_locations) 
    ? raw.key_locations.map((loc: unknown, i: number) => {
        if (typeof loc === 'object' && loc !== null) {
          const l = loc as Record<string, unknown>;
          return {
            id: ensureId('loc', String(l.id || ''), i),
            name: String(l.name || `地点${i + 1}`),
            description: String(l.description || ''),
            accessible: l.accessible !== false,
          };
        }
        return { id: `loc_${i}`, name: `地点${i + 1}`, description: '', accessible: true };
      })
    : [];

  return {
    name: String(raw.name || '未知世界'),
    era: String(raw.era || '未知'),
    description: String(raw.description || ''),
    atmosphere: String(raw.atmosphere || ''),
    key_locations: locations,
  };
}

/**
 * 将 LLM 生成的原始 JSON 规范化为标准 StoryBible 格式
 */
export function normalizeStoryBible(raw: RawStoryBible): StoryBible {
  // 合并 playable_characters/characters/roles
  const rawRoles: RawRole[] = (
    (raw.playable_characters as RawRole[]) ||
    (raw.characters as RawRole[]) ||
    (raw.roles as RawRole[]) ||
    []
  );

  const rawNPCs: RawNPC[] = (raw.npcs as RawNPC[]) || [];
  const rawFactions: RawFaction[] = (raw.factions as RawFaction[]) || [];
  const rawChapters: RawChapter[] = (raw.chapters as RawChapter[]) || [];
  const rawEvents: RawEvent[] = (raw.events as RawEvent[]) || [];
  const rawMetrics: RawMetric[] = (raw.metrics as RawMetric[]) || [];
  const rawEndings: RawEnding[] = (raw.endings as RawEnding[]) || [];
  const rawKnowledge: RawKnowledge[] = (raw.knowledge as RawKnowledge[]) || [];

  const roles = rawRoles.map((r, i) => normalizeRole(r, i));
  const npcs = rawNPCs.map((n, i) => normalizeNPC(n, i));
  const factions = rawFactions.map((f, i) => normalizeFaction(f, i));
  const chapters = rawChapters.map((c, i) => normalizeChapter(c, i));
  const events = rawEvents.map((e, i) => normalizeEvent(e, i));
  const metrics = rawMetrics.map((m, i) => normalizeMetric(m, i));
  const endings = rawEndings.map((e, i) => normalizeEnding(e, i));
  const knowledge = rawKnowledge.map((k, i) => normalizeKnowledge(k, i));

  // 确保至少有基本的必需数据
  if (roles.length === 0) {
    roles.push({
      id: 'default_role',
      name: '主角',
      title: '冒险者',
      description: '故事的默认主角',
      background: '',
      personality: '',
      starting_location: roles.length > 0 ? 'unknown_location' : (normalizeWorldSetting(raw.world_setting as Record<string, unknown>).key_locations[0]?.id || 'unknown_location'),
      starting_knowledge: ['你来到了这个世界'],
      stats: { strength: 5, intelligence: 5, charisma: 5 },
      skills: ['观察', '交谈', '行动'],
      secrets: [],
      is_playable: true,
    });
  }

  if (endings.length === 0) {
    endings.push({
      id: 'default_ending',
      title: '旅程终点',
      description: '你的冒险结束了',
      conditions: [{ type: 'flag', target: 'story_complete', operator: 'eq', value: 1 }],
      narrative: '故事结束了。',
      is_victory: true,
    });
  }

  if (metrics.length === 0) {
    metrics.push({
      id: 'story_progress',
      name: '故事进度',
      description: '整体故事推进程度',
      type: 'gauge',
      initial: 0,
      min: 0,
      max: 100,
      is_hidden: false,
    });
  }

  if (factions.length === 0 && roles.length > 1) {
    factions.push({
      id: 'faction_neutral',
      name: '中立',
      description: '不属于任何阵营的角色',
      ideology: '保持中立',
      members: roles.map(r => r.id),
      is_hidden: false,
    });
  }

  const worldSetting = normalizeWorldSetting(raw.world_setting as Record<string, unknown>);

  return {
    title: raw.title || '未命名故事',
    genre: raw.genre || '冒险',
    premise: raw.premise || '',
    world_setting: worldSetting,
    roles,
    npcs,
    factions,
    chapters,
    events,
    endings,
    metrics,
    knowledge,
    rules: Array.isArray(raw.rules) ? raw.rules.map(String) : [],
    opening_narrative: raw.opening_narrative || `你来到了${worldSetting.name}。${worldSetting.atmosphere || ''}`,
    relationships: Array.isArray(raw.relationships) ? raw.relationships as StoryBible['relationships'] : [],
    victory_conditions: Array.isArray(raw.victory_conditions) ? raw.victory_conditions as StoryBible['victory_conditions'] : [],
    ui_config: (raw.ui_config ? (raw.ui_config as unknown as StoryBible['ui_config']) : { layout: 'three-column' as const, widgets: [] }),
    runtime_modules: (raw.runtime_modules ? (raw.runtime_modules as unknown as StoryBible['runtime_modules']) : []),
    consequence_mode: raw.consequence_mode as string || 'moderate',
  };
}
