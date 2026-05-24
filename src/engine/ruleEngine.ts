// ============================================================
// AI Story Foundry — Rule Engine
// ============================================================

import type {
  StoryBible, WorldState, StructuredAction, ActionResult, SuggestedAction,
  CharacterState, EventDef, EndingDef, MetricState,
} from '@/types/story';
import { chatCompletion } from '@/lib/llmProvider';

// --- Risk & Success Calculation ---

function calculateSuccessRate(action: StructuredAction, worldState: WorldState, bible: StoryBible): number {
  let baseRate = 0.7; // Default 70% success

  const charState = worldState.characters[action.role_id];
  if (!charState) return baseRate;

  // Stat-based modifiers
  const stats = charState.stats;
  const category = action.category;

  if (['talk', 'persuade', 'ally', 'confess'].includes(category)) {
    baseRate += (stats.charm || 5) * 0.02;
  } else if (['investigate', 'search', 'decode', 'gather_intelligence'].includes(category)) {
    baseRate += (stats.reasoning || 5) * 0.02;
  } else if (['attack', 'defend', 'duel', 'ambush'].includes(category)) {
    baseRate += (stats.courage || 5) * 0.02;
  } else if (['eavesdrop', 'spy', 'track'].includes(category)) {
    baseRate += (stats.intuition || 5) * 0.02;
  }

  // Tension modifier: higher tension = harder actions
  const tension = worldState.metrics['tension'];
  if (tension && typeof tension.current_value === 'number') {
    baseRate -= tension.current_value * 0.02;
  }

  // Fear modifier
  const fear = worldState.metrics['fear'];
  if (fear && typeof fear.current_value === 'number') {
    baseRate -= fear.current_value * 0.015;
  }

  // Clamp between 0.1 and 0.95
  return Math.max(0.1, Math.min(0.95, baseRate));
}

function rollSuccess(rate: number): { success: boolean; degree: ActionResult['degree'] } {
  const roll = Math.random();

  if (roll >= rate + 0.2) return { success: false, degree: 'critical_failure' };
  if (roll >= rate) return { success: false, degree: 'failure' };
  if (roll >= rate - 0.15) return { success: true, degree: 'partial' };
  if (roll <= 0.05) return { success: true, degree: 'critical_success' };
  return { success: true, degree: 'success' };
}

// --- Metric Changes based on action category ---

function calculateMetricChanges(
  action: StructuredAction,
  degree: ActionResult['degree'],
  worldState: WorldState,
): { metric_id: string; change: number; reason: string }[] {
  const changes: { metric_id: string; change: number; reason: string }[] = [];

  const multiplier = degree === 'critical_success' ? 1.5 :
                     degree === 'success' ? 1 :
                     degree === 'partial' ? 0.5 :
                     degree === 'failure' ? -0.3 : -0.5;

  switch (action.category) {
    case 'investigate':
    case 'search':
    case 'decode':
      changes.push({ metric_id: 'suspicion', change: Math.round(multiplier * 1), reason: '调查增加了对真相的了解' });
      if (degree === 'critical_success' || degree === 'success') {
        changes.push({ metric_id: 'tension', change: 1, reason: '新发现增加了紧张气氛' });
      }
      break;
    case 'talk':
    case 'persuade':
      if (degree === 'success' || degree === 'critical_success') {
        changes.push({ metric_id: 'trust', change: Math.round(multiplier), reason: '成功的社交互动增加了信任' });
      } else {
        changes.push({ metric_id: 'trust', change: -1, reason: '失败的社交互动减少了信任' });
      }
      break;
    case 'threaten':
    case 'deceive':
      changes.push({ metric_id: 'tension', change: 1, reason: '对抗性行为增加了紧张度' });
      if (degree === 'failure' || degree === 'critical_failure') {
        changes.push({ metric_id: 'trust', change: -2, reason: '被识破的欺骗严重损害信任' });
      }
      break;
    case 'attack':
    case 'assassinate':
    case 'duel':
    case 'ambush':
      changes.push({ metric_id: 'tension', change: 2, reason: '暴力行为大幅增加紧张度' });
      changes.push({ metric_id: 'trust', change: -2, reason: '暴力行为损害信任' });
      break;
    default:
      changes.push({ metric_id: 'tension', change: 0.5, reason: '行动推进了局势' });
  }

  // Round all changes to integers
  for (const change of changes) {
    change.change = Math.round(change.change);
  }

  return changes;
}

// --- Event Checking ---

function checkEvents(worldState: WorldState, bible: StoryBible, action: StructuredAction): EventDef[] {
  const triggered: EventDef[] = [];

  for (const event of bible.events) {
    if (event.one_time && worldState.triggered_events.includes(event.id)) continue;

    const trigger = event.trigger;
    let isTriggered = false;

    switch (trigger.type) {
      case 'chapter':
        isTriggered = trigger.conditions.some(c => {
          const chapterIndex = bible.chapters.findIndex(ch => ch.id === c);
          return chapterIndex <= worldState.chapter_index;
        });
        break;
      case 'metric':
        isTriggered = trigger.conditions.some(c => {
          const match = c.match(/(\w+)\s*([><=!]+)\s*(\d+)/);
          if (match) {
            const [, metricId, op, value] = match;
            const metric = worldState.metrics[metricId];
            if (metric && typeof metric.current_value === 'number') {
              const v = Number(value);
              switch (op) {
                case '>=': return metric.current_value >= v;
                case '<=': return metric.current_value <= v;
                case '>': return metric.current_value > v;
                case '<': return metric.current_value < v;
                case '==': case '=': return metric.current_value === v;
                default: return false;
              }
            }
          }
          // Simple turn-based check
          const turnMatch = c.match(/turn\s*>=\s*(\d+)/);
          if (turnMatch) return worldState.turn >= Number(turnMatch[1]);
          return false;
        });
        break;
      case 'flag':
        isTriggered = trigger.conditions.every(c => {
          if (c.startsWith('!')) {
            return !worldState.global_flags[c.slice(1)];
          }
          return !!worldState.global_flags[c];
        });
        break;
      case 'action':
        isTriggered = trigger.conditions.some(c => {
          const parts = c.split(':');
          if (parts.length >= 2) {
            return action.category === parts[0] && action.target === parts[1];
          }
          return action.category === c;
        });
        break;
      case 'location':
        isTriggered = trigger.conditions.some(c => action.location === c);
        break;
      default:
        break;
    }

    if (isTriggered) {
      triggered.push(event);
    }
  }

  return triggered;
}

// --- Ending Check ---

function checkEndings(worldState: WorldState, bible: StoryBible): EndingDef | null {
  for (const ending of bible.endings) {
    const allMet = ending.conditions.every(cond => {
      switch (cond.type) {
        case 'metric': {
          const metric = worldState.metrics[cond.target];
          if (!metric || typeof metric.current_value !== 'number') return false;
          const v = typeof cond.value === 'number' ? cond.value : Number(cond.value);
          switch (cond.operator) {
            case 'gte': return metric.current_value >= v;
            case 'lte': return metric.current_value <= v;
            case 'eq': return metric.current_value === v;
            case 'neq': return metric.current_value !== v;
            default: return false;
          }
        }
        case 'flag': {
          const flagValue = worldState.global_flags[cond.target];
          const targetValue = String(cond.value) === 'true';
          if (cond.operator === 'eq') return !!flagValue === targetValue;
          if (cond.operator === 'neq') return !!flagValue !== targetValue;
          return false;
        }
        default:
          return false;
      }
    });

    if (allMet) return ending;
  }

  return null;
}

// --- Apply Event Effects ---

function applyEventEffects(event: EventDef, worldState: WorldState): void {
  for (const effect of event.effects) {
    switch (effect.type) {
      case 'flag_set':
        if (typeof effect.target === 'string') {
          worldState.global_flags[effect.target] = true;
        }
        break;
      case 'flag_clear':
        if (typeof effect.target === 'string') {
          delete worldState.global_flags[effect.target];
        }
        break;
      case 'metric_change': {
        const metric = worldState.metrics[effect.target];
        if (metric && typeof metric.current_value === 'number' && typeof effect.value === 'number') {
          metric.current_value += effect.value;
          metric.history.push({ turn: worldState.turn, value: metric.current_value, reason: `事件: ${event.name}` });
        }
        break;
      }
      case 'reveal':
        // Add knowledge to all alive characters
        for (const charState of Object.values(worldState.characters)) {
          if (charState.status === 'alive' && !charState.knowledge.includes(effect.target)) {
            charState.knowledge.push(effect.target);
          }
        }
        break;
      case 'chapter_advance':
        worldState.chapter_index++;
        break;
      case 'ending_trigger':
        worldState.global_flags['ending_triggered'] = true;
        worldState.global_flags['ending_id'] = String(effect.target);
        break;
      default:
        break;
    }
  }

  worldState.triggered_events.push(event.id);
}

// --- AI GM Narrative Generation ---

async function generateGMNarrative(
  action: StructuredAction,
  result: { success: boolean; degree: ActionResult['degree'] },
  worldState: WorldState,
  bible: StoryBible,
  triggeredEvents: EventDef[],
): Promise<string> {
  const chapter = bible.chapters[worldState.chapter_index] || bible.chapters[0];
  const charState = worldState.characters[action.role_id];

  const degreeDesc: Record<string, string> = {
    critical_success: '大获成功',
    success: '成功',
    partial: '部分成功',
    failure: '失败',
    critical_failure: '惨败',
  };

  const systemPrompt = `你是一位经验丰富的游戏主持人(GM)，正在主持一场互动叙事游戏"${bible.title}"。
你的风格是：氛围感强、细节丰富、沉浸感强烈。用第二人称"你"来叙事。
保持哥特式恐怖的氛围：阴暗、压抑、充满未知。
叙事应该包含环境描写、角色感受和后果反馈，但不要替玩家做决定。
叙事长度控制在2-4个自然段。用中文写作。`;

  const userPrompt = `当前章节: ${chapter?.title || '序章'} - ${chapter?.description || ''}
玩家角色: ${charState ? bible.roles.find(r => r.id === action.role_id)?.name : action.role_id}
玩家位置: ${charState?.location || action.location}
行动: ${action.description} (${action.category})
结果: ${degreeDesc[result.degree] || result.degree}

当前指标:
${Object.entries(worldState.metrics).map(([id, m]) => `- ${m.id}: ${m.current_value}`).join('\n')}

${triggeredEvents.length > 0 ? `触发的事件: ${triggeredEvents.map(e => e.name + ' - ' + e.description).join('; ')}` : ''}

请生成GM叙事：`;

  try {
    return await chatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.8 });
  } catch {
    // Fallback narrative
    const successText = result.success ? '事情比预想的顺利' : '事情没有按计划进行';
    const eventText = triggeredEvents.length > 0
      ? `\n\n与此同时，${triggeredEvents.map(e => e.description).join('。')}`
      : '';

    return `你${action.description}。${successText}。${eventText}`;
  }
}

// --- Generate Suggested Actions ---

function generateSuggestedActions(
  action: StructuredAction,
  worldState: WorldState,
  bible: StoryBible,
): SuggestedAction[] {
  const actions: SuggestedAction[] = [];
  const charState = worldState.characters[action.role_id];
  if (!charState) return actions;

  // Investigation actions for accessible locations
  const location = bible.world_setting.key_locations.find(l => l.id === charState.location);
  if (location) {
    actions.push({
      id: `sa_search_${charState.location}`,
      label: `仔细搜查${location.name}`,
      category: 'search',
      description: `在${location.name}中仔细搜寻，寻找可能遗漏的线索。`,
      risk_level: 'low',
    });
  }

  // Move to other accessible locations
  for (const loc of bible.world_setting.key_locations.slice(0, 3)) {
    if (loc.id !== charState.location && loc.accessible !== false) {
      actions.push({
        id: `sa_move_${loc.id}`,
        label: `前往${loc.name}`,
        category: 'investigate',
        description: `前往${loc.name}${loc.description ? '——' + loc.description.slice(0, 20) : ''}`,
        target: loc.id,
        risk_level: 'low',
      });
    }
  }

  // Talk to NPCs in same location
  for (const [npcId, npcState] of Object.entries(worldState.npc_states)) {
    if (npcState.location === charState.location && npcState.status === 'alive') {
      const npc = bible.npcs.find(n => n.id === npcId);
      if (npc) {
        actions.push({
          id: `sa_talk_${npcId}`,
          label: `与${npc.name}交谈`,
          category: 'talk',
          description: `找${npc.name}聊一聊，看看他知道些什么。`,
          target: npcId,
          risk_level: 'low',
        });
      }
    }
  }

  // Special actions based on chapter
  const chapter = bible.chapters[worldState.chapter_index];
  if (chapter) {
    actions.push({
      id: `sa_objective_${chapter.id}`,
      label: `推进: ${chapter.objectives[0] || '当前目标'}`,
      category: 'investigate',
      description: `专注于完成当前章节的目标：${chapter.objectives[0] || '探索并发现真相'}`,
      risk_level: 'medium',
    });
  }

  return actions.slice(0, 5); // Max 5 suggested actions
}

// --- Main Process Action ---

export async function processAction(
  action: StructuredAction,
  worldState: WorldState,
  bible: StoryBible,
): Promise<ActionResult> {
  // 1. Check if player can act
  const charState = worldState.characters[action.role_id];
  if (!charState || charState.status === 'dead') {
    return {
      action,
      success: false,
      degree: 'failure',
      narrative: charState?.status === 'dead' ? '你已经不在人世了……' : '无法执行行动。',
      metric_changes: [],
      flag_changes: [],
      knowledge_gained: [],
      relationship_changes: [],
      events_triggered: [],
      suggested_actions: [],
    };
  }

  // 2. Calculate success
  const successRate = calculateSuccessRate(action, worldState, bible);
  const { success, degree } = rollSuccess(successRate);

  // 3. Calculate metric changes
  const metricChanges = calculateMetricChanges(action, degree, worldState);

  // 4. Apply metric changes to world state
  for (const mc of metricChanges) {
    const metric = worldState.metrics[mc.metric_id];
    if (metric && typeof metric.current_value === 'number') {
      metric.current_value = Math.max(
        bible.metrics.find(m => m.id === mc.metric_id)?.min ?? -Infinity,
        Math.min(bible.metrics.find(m => m.id === mc.metric_id)?.max ?? Infinity, metric.current_value + mc.change)
      );
      metric.history.push({ turn: worldState.turn, value: metric.current_value, reason: mc.reason });
    }
  }

  // 5. Knowledge gains for investigation actions
  const knowledgeGained: string[] = [];
  if (success && ['investigate', 'search', 'decode', 'eavesdrop', 'interrogate'].includes(action.category)) {
    // Find relevant knowledge entries
    const relevantKnowledge = bible.knowledge.filter(k =>
      !k.is_secret || (success && degree === 'critical_success')
    ).filter(k =>
      action.target ? k.related_entities?.some(e => e.includes(action.target || '')) : true
    );

    for (const entry of relevantKnowledge.slice(0, 2)) {
      if (!charState.knowledge.includes(entry.id)) {
        charState.knowledge.push(entry.id);
        knowledgeGained.push(entry.id);
      }
    }
  }

  // 6. Increment turn
  worldState.turn++;

  // 7. Check and trigger events
  const triggeredEvents = checkEvents(worldState, bible, action);
  for (const event of triggeredEvents) {
    applyEventEffects(event, worldState);
  }

  // 8. Check chapter advancement
  const currentChapter = bible.chapters[worldState.chapter_index];
  if (currentChapter) {
    const nextChapter = bible.chapters[worldState.chapter_index + 1];
    if (nextChapter) {
      const nextChapterReady = nextChapter.trigger_conditions.some(c => {
        if (c === 'game_start') return true;
        if (c.startsWith('turn >= ')) return worldState.turn >= Number(c.split('>= ')[1]);
        if (c.startsWith('flag:')) return !!worldState.global_flags[c.replace('flag:', '')];
        if (c.startsWith('metric:')) {
          const match = c.match(/metric:(\w+)\s*>=\s*(\d+)/);
          if (match) {
            const metric = worldState.metrics[match[1]];
            return metric && typeof metric.current_value === 'number' && metric.current_value >= Number(match[2]);
          }
        }
        return false;
      });

      if (nextChapterReady && worldState.chapter_index < bible.chapters.length - 1) {
        worldState.chapter_index++;
      }
    }
  }

  // 9. Generate GM narrative
  const narrative = await generateGMNarrative(action, { success, degree }, worldState, bible, triggeredEvents);

  // 10. Generate new suggested actions
  const suggestedActions = generateSuggestedActions(action, worldState, bible);

  // 11. Update world state narrative
  worldState.current_narrative = narrative;
  worldState.suggested_actions = suggestedActions;

  // 12. Build flag changes list
  const flagChanges: { flag: string; set: boolean; reason: string }[] = [];
  for (const event of triggeredEvents) {
    for (const effect of event.effects) {
      if (effect.type === 'flag_set') {
        flagChanges.push({ flag: effect.target, set: true, reason: `事件: ${event.name}` });
      } else if (effect.type === 'flag_clear') {
        flagChanges.push({ flag: effect.target, set: false, reason: `事件: ${event.name}` });
      }
    }
  }

  return {
    action,
    success,
    degree,
    narrative,
    metric_changes: metricChanges,
    flag_changes: flagChanges,
    knowledge_gained: knowledgeGained,
    relationship_changes: [],
    events_triggered: triggeredEvents.map(e => e.id),
    suggested_actions: suggestedActions,
  };
}

// --- Check for ending ---

export function checkForEnding(worldState: WorldState, bible: StoryBible): EndingDef | null {
  return checkEndings(worldState, bible);
}
