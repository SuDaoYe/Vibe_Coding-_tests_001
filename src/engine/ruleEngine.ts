// ============================================================
// AI Story Foundry — Rule Engine (v2)
// Features: Smart NPC, 2-action turns, AI recommended actions,
//   faction visibility, GM balance, plot advancement
// ============================================================

import type {
  StoryBible, WorldState, StructuredAction, ActionResult, SuggestedAction,
  CharacterState, EventDef, EndingDef, MetricState,
} from '@/types/story';
import { chatCompletion } from '@/lib/llmProvider';

const MAX_ACTIONS_PER_TURN = 2;

// --- Stat name i18n mapping ---
const STAT_NAMES: Record<string, string> = {
  reasoning: '推理', intuition: '直觉', courage: '勇气', charm: '魅力',
  strength: '力量', agility: '敏捷', wisdom: '智慧', charisma: '魅力',
  intelligence: '智力', dexterity: '灵巧', constitution: '体质',
};

// --- Risk & Success Calculation ---

function calculateSuccessRate(action: StructuredAction, worldState: WorldState, bible: StoryBible): number {
  let baseRate = 0.7;
  const charState = worldState.characters[action.role_id];
  if (!charState) return baseRate;

  const stats = charState.stats;
  const category = action.category;

  if (['talk', 'persuade', 'ally', 'confess'].includes(category)) {
    baseRate += (stats.charm || stats.charisma || 5) * 0.02;
  } else if (['investigate', 'search', 'decode', 'gather_intelligence'].includes(category)) {
    baseRate += (stats.reasoning || stats.intelligence || 5) * 0.02;
  } else if (['attack', 'defend', 'duel', 'ambush'].includes(category)) {
    baseRate += (stats.courage || stats.strength || 5) * 0.02;
  } else if (['eavesdrop', 'spy', 'track'].includes(category)) {
    baseRate += (stats.intuition || stats.wisdom || 5) * 0.02;
  }

  // Tension modifier
  const tension = worldState.metrics['tension'];
  if (tension && typeof tension.current_value === 'number') {
    baseRate -= tension.current_value * 0.02;
  }
  const fear = worldState.metrics['fear'];
  if (fear && typeof fear.current_value === 'number') {
    baseRate -= fear.current_value * 0.015;
  }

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
  bible: StoryBible,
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
      if (worldState.metrics['suspicion']) {
        changes.push({ metric_id: 'suspicion', change: Math.round(multiplier * 2), reason: '调查深入，真相逐渐浮现' });
      }
      if ((degree === 'critical_success' || degree === 'success') && worldState.metrics['tension']) {
        changes.push({ metric_id: 'tension', change: 1, reason: '新发现增加了紧张气氛' });
      }
      break;
    case 'talk':
    case 'persuade':
      if (worldState.metrics['trust']) {
        if (degree === 'success' || degree === 'critical_success') {
          changes.push({ metric_id: 'trust', change: Math.round(multiplier), reason: '成功的社交互动增加了信任' });
        } else {
          changes.push({ metric_id: 'trust', change: -1, reason: '失败的社交互动减少了信任' });
        }
      }
      break;
    case 'threaten':
    case 'deceive':
      if (worldState.metrics['tension']) {
        changes.push({ metric_id: 'tension', change: 1, reason: '对抗性行为增加了紧张度' });
      }
      if (worldState.metrics['trust'] && (degree === 'failure' || degree === 'critical_failure')) {
        changes.push({ metric_id: 'trust', change: -2, reason: '被识破的欺骗严重损害信任' });
      }
      break;
    case 'attack':
    case 'assassinate':
    case 'duel':
    case 'ambush':
      if (worldState.metrics['tension']) {
        changes.push({ metric_id: 'tension', change: 2, reason: '暴力行为大幅增加紧张度' });
      }
      if (worldState.metrics['trust']) {
        changes.push({ metric_id: 'trust', change: -2, reason: '暴力行为损害信任' });
      }
      break;
    default:
      if (worldState.metrics['tension']) {
        changes.push({ metric_id: 'tension', change: 1, reason: '行动推进了局势' });
      }
  }

  // Also apply any metric changes defined in chapter objectives
  const chapter = bible.chapters[worldState.chapter_index];
  if (chapter && (degree === 'success' || degree === 'critical_success')) {
    // Small progress toward chapter metrics on success
    for (const metric of bible.metrics) {
      if (metric.id !== 'tension' && metric.id !== 'trust' && metric.id !== 'suspicion') {
        const currentValue = worldState.metrics[metric.id];
        if (currentValue && typeof currentValue.current_value === 'number') {
          // Check if any ending requires this metric to increase
          const relevantEnding = bible.endings.find(e => 
            e.conditions.some(c => c.type === 'metric' && c.target === metric.id && c.operator === 'gte')
          );
          if (relevantEnding) {
            changes.push({
              metric_id: metric.id,
              change: Math.round(multiplier * 1),
              reason: `${action.description}推进了局势`,
            });
          }
        }
      }
    }
  }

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
  const role = bible.roles.find(r => r.id === action.role_id);
  const location = bible.world_setting.key_locations.find(l => l.id === charState?.location);

  const degreeDesc: Record<string, string> = {
    critical_success: '大获成功',
    success: '成功',
    partial: '部分成功',
    failure: '失败',
    critical_failure: '惨败',
  };

  const systemPrompt = `你是一位经验丰富的游戏主持人(GM)，正在主持一场互动叙事游戏"${bible.title}"。
你的风格是：氛围感强、细节丰富、沉浸感强烈。用第二人称"你"来叙事。
保持故事设定的氛围。叙事应该包含环境描写、角色感受和后果反馈。
重要的是：叙事必须推动剧情发展，揭示新信息，或者改变局势。不要只描述行动本身，要让世界对行动做出反应。
叙事长度控制在2-4个自然段。用中文写作。`;

  const metricsSummary = Object.entries(worldState.metrics)
    .map(([, m]) => {
      const def = bible.metrics.find(md => md.id === m.id);
      return def ? `${def.name}: ${m.current_value}` : '';
    })
    .filter(Boolean)
    .join('、');

  const userPrompt = `当前章节: ${chapter?.title || '序章'} - ${chapter?.description || ''}
玩家角色: ${role?.name || action.role_id}
玩家位置: ${location?.name || charState?.location || '未知'}
行动: ${action.description} (${action.category})
行动结果: ${degreeDesc[result.degree] || result.degree}

当前局势: ${metricsSummary}
${triggeredEvents.length > 0 ? `触发的事件: ${triggeredEvents.map(e => e.name + ' - ' + e.description).join('; ')}` : ''}

可用结局方向: ${bible.endings.map(e => `${e.title}(${e.is_victory ? '胜利' : '失败'})`).join('、')}

请生成GM叙事（务必推动剧情发展，而不仅仅是描述行动本身）：`;

  try {
    return await chatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.8 });
  } catch {
    const successText = result.success ? '事情比预想的顺利，局势有了新的变化' : '事情没有按计划进行，但世界仍在运转';
    const eventText = triggeredEvents.length > 0
      ? `\n\n与此同时，${triggeredEvents.map(e => e.description).join('。')}`
      : '';
    return `你${action.description}。${successText}。${eventText}`;
  }
}

// --- AI-Generated Suggested Actions (replaces template-based) ---

async function generateAISuggestedActions(
  worldState: WorldState,
  bible: StoryBible,
  roleId: string,
): Promise<SuggestedAction[]> {
  const charState = worldState.characters[roleId];
  if (!charState) return [];

  const role = bible.roles.find(r => r.id === roleId);
  const chapter = bible.chapters[worldState.chapter_index] || bible.chapters[0];
  const location = bible.world_setting.key_locations.find(l => l.id === charState.location);

  const endingDirections = bible.endings.map(e =>
    `- "${e.title}" (${e.is_victory ? '胜利结局' : '失败结局'}): ${e.description}`
  ).join('\n');

  const knownNPCsInLocation = Object.entries(worldState.npc_states)
    .filter(([, ns]) => ns.location === charState.location && ns.status === 'alive')
    .map(([id]) => bible.npcs.find(n => n.id === id)?.name || id);

  const systemPrompt = `你是游戏"${bible.title}"的GM助手。根据当前剧情进展，为玩家生成3个推荐行动选项。
每个选项必须：
1. 符合角色设定和当前处境
2. 能推进剧情往某个结局方向发展（不同选项推往不同方向）
3. 包含具体的行为描述，不要模糊泛指
4. 标注风险等级和推动的结局方向

返回JSON数组格式：
[{"label":"行动简述","category":"行动类别","description":"具体行动描述","risk_level":"low/medium/high/extreme","ending_direction":"推动的结局方向"}]`;

  const userPrompt = `角色: ${role?.name || '未知'} (${role?.title || ''})
位置: ${location?.name || '未知'}
当前章节: ${chapter?.title || '序章'}
章节目标: ${chapter?.objectives?.join('、') || '探索发现'}
同处NPC: ${knownNPCsInLocation.join('、') || '无'}
当前指标: ${Object.entries(worldState.metrics).map(([, m]) => {
    const def = bible.metrics.find(md => md.id === m.id);
    return def ? `${def.name}=${m.current_value}` : '';
  }).filter(Boolean).join('、')}

可用结局方向:
${endingDirections}

请生成3个推荐行动：`;

  try {
    const response = await withTimeout(
      chatCompletion([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ], { temperature: 0.7 }),
      10000, // 10s timeout for suggested actions
      null,
    );

    if (!response) return generateFallbackSuggestedActions(worldState, bible, roleId);

    // Parse JSON from response
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as Array<{
        label: string;
        category: string;
        description: string;
        risk_level: string;
        ending_direction: string;
      }>;

      return parsed.map((item, i) => ({
        id: `sa_ai_${Date.now()}_${i}`,
        label: item.label,
        category: (item.category || 'investigate') as SuggestedAction['category'],
        description: item.description,
        risk_level: (['low', 'medium', 'high', 'extreme'].includes(item.risk_level) ? item.risk_level : 'medium') as SuggestedAction['risk_level'],
        ending_direction: item.ending_direction,
      }));
    }
  } catch {
    // Fallback to basic actions
  }

  // Fallback: basic context-aware actions
  return generateFallbackSuggestedActions(worldState, bible, roleId);
}

function generateFallbackSuggestedActions(
  worldState: WorldState,
  bible: StoryBible,
  roleId: string,
): SuggestedAction[] {
  const charState = worldState.characters[roleId];
  if (!charState) return [];

  const chapter = bible.chapters[worldState.chapter_index] || bible.chapters[0];
  const location = bible.world_setting.key_locations.find(l => l.id === charState.location);

  const actions: SuggestedAction[] = [];
  if (location) {
    actions.push({
      id: `sa_search_${charState.location}`,
      label: `搜查${location.name}`,
      category: 'search',
      description: `在${location.name}中仔细搜寻线索`,
      risk_level: 'low',
    });
  }
  if (chapter?.objectives?.[0]) {
    actions.push({
      id: `sa_objective_${chapter.id}`,
      label: `推进: ${chapter.objectives[0]}`,
      category: 'investigate',
      description: `专注于当前目标：${chapter.objectives[0]}`,
      risk_level: 'medium',
      ending_direction: bible.endings[0]?.title,
    });
  }
  return actions.slice(0, 3);
}

// --- AI NPC Action ---

// Timeout wrapper for LLM calls
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export async function generateAINPCAction(
  roleId: string,
  worldState: WorldState,
  bible: StoryBible,
): Promise<{ action: StructuredAction; narrative: string } | null> {
  const charState = worldState.characters[roleId];
  const role = bible.roles.find(r => r.id === roleId);
  if (!charState || !role || charState.status !== 'alive') return null;

  const location = bible.world_setting.key_locations.find(l => l.id === charState.location);
  const faction = role.faction_id ? bible.factions.find(f => f.id === role.faction_id) : null;
  const chapter = bible.chapters[worldState.chapter_index] || bible.chapters[0];

  // Find NPCs in same location for interaction targets
  const npcsHere = Object.entries(worldState.npc_states)
    .filter(([, ns]) => ns.location === charState.location && ns.status === 'alive')
    .map(([id]) => bible.npcs.find(n => n.id === id)?.name || id);

  // Find other characters in same location
  const charsHere = Object.entries(worldState.characters)
    .filter(([id, cs]) => id !== roleId && cs.location === charState.location && cs.status === 'alive')
    .map(([id]) => bible.roles.find(r => r.id === id)?.name || id);

  const systemPrompt = `你是游戏"${bible.title}"中的角色"${role.name}"(${role.title})。
你需要自主行动来推进你自己的目标。
${faction ? `你属于"${faction.name}"阵营，你的行动应有利于阵营目标。` : ''}
你的性格: ${role.personality}
保持角色一致性，你的行动描述应该符合你的性格和处境。
返回JSON格式：{"action":"具体行动描述","category":"行动类别","narrative":"GM视角的简短叙事(1-2句，描述${role.name}做了什么，对其他玩家可见或暗示)"}`;

  const userPrompt = `当前位置: ${location?.name || '未知'}
当前章节: ${chapter?.title || '序章'}
同处的人: ${[...npcsHere, ...charsHere].join('、') || '无人'}
你的目标: ${role.background?.slice(0, 100) || '推进局势'}
你的属性: ${Object.entries(charState.stats).map(([k, v]) => `${STAT_NAMES[k] || k}${v}`).join('、')}

请决定你的行动：`;

  try {
    const response = await withTimeout(
      chatCompletion([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ], { temperature: 0.8 }),
      8000, // 8s timeout for AI NPC actions
      null,
    );

    if (!response) return null;
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as {
        action: string;
        category: string;
        narrative: string;
      };

      // Check if this action should be visible to all players
      // Hidden faction actions or stealthy actions are not directly visible
      const isStealthyCategory = ['spy', 'eavesdrop', 'steal', 'deceive', 'assassinate', 'ambush'].includes(parsed.category);
      const isHiddenFactionAction = faction?.is_hidden && !worldState.global_flags[`faction_${faction.id}_revealed`];
      const isVisible = !isStealthyCategory && !isHiddenFactionAction;

      return {
        action: {
          id: `ai_action_${roleId}_${Date.now()}`,
          player_id: `ai_${roleId}`,
          role_id: roleId,
          category: (parsed.category || 'investigate') as StructuredAction['category'],
          description: parsed.action,
          location: charState.location,
          source: 'ai_npc',
          turn: worldState.turn,
        },
        narrative: isVisible ? parsed.narrative : `你隐约感到有什么事情在暗中发生……`,
      };
    }
  } catch {
    // Fallback
  }

  // Fallback: simple action
  return {
    action: {
      id: `ai_action_${roleId}_${Date.now()}`,
      player_id: `ai_${roleId}`,
      role_id: roleId,
      category: 'investigate',
      description: `${role.name}在${location?.name || '当前位置'}进行了一些调查`,
      location: charState.location,
      source: 'ai_npc',
      turn: worldState.turn,
    },
    narrative: `${role.name}似乎在${location?.name || '某处'}做着什么。`,
  };
}

// --- GM Balance Check ---

export async function checkGMBalance(
  worldState: WorldState,
  bible: StoryBible,
): Promise<{ narrative: string; effects: { metric_id: string; change: number; reason: string }[] } | null> {
  // Check for extreme imbalances
  const metricImbalances: string[] = [];
  const effects: { metric_id: string; change: number; reason: string }[] = [];

  for (const [metricId, metricState] of Object.entries(worldState.metrics)) {
    if (typeof metricState.current_value !== 'number') continue;
    const metricDef = bible.metrics.find(m => m.id === metricId);
    if (!metricDef) continue;

    const max = metricDef.max ?? 10;
    const min = metricDef.min ?? 0;
    const range = max - min;

    // Too high (>80% of range)
    if (metricState.current_value > min + range * 0.8) {
      metricImbalances.push(`${metricDef.name}过高(${metricState.current_value})`);
      // Add balancing effect
      effects.push({
        metric_id: metricId,
        change: -Math.ceil(range * 0.1),
        reason: `局势平衡调整`,
      });
    }
    // Too low (<20% of range)
    if (metricState.current_value < min + range * 0.2) {
      metricImbalances.push(`${metricDef.name}过低(${metricState.current_value})`);
      effects.push({
        metric_id: metricId,
        change: Math.ceil(range * 0.1),
        reason: `局势平衡调整`,
      });
    }
  }

  if (metricImbalances.length === 0) return null;

  // Random chance to trigger balance event (30% per turn)
  if (Math.random() > 0.3) return null;

  const systemPrompt = `你是游戏"${bible.title}"的GM。检测到局势不平衡，请生成一个简短的随机事件来平衡局势。
事件应该自然融入故事，不要显得突兀。1-2句话即可。`;

  const userPrompt = `当前失衡: ${metricImbalances.join('、')}
当前章节: ${bible.chapters[worldState.chapter_index]?.title || '序章'}
当前回合: ${worldState.turn}

请生成平衡事件的叙事：`;

  try {
    const narrative = await chatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.9 });

    return { narrative, effects };
  } catch {
    return {
      narrative: `一阵不安的气氛弥漫开来，局势似乎发生了微妙的变化……`,
      effects,
    };
  }
}

// --- Process AI NPC Actions for all uncontrolled characters ---

export async function processAINPCTurn(
  worldState: WorldState,
  bible: StoryBible,
  aiControlledRoles: string[],
): Promise<{ role_id: string; role_name: string; narrative: string; is_visible: boolean }[]> {
  const aiLogs: { role_id: string; role_name: string; narrative: string; is_visible: boolean }[] = [];

  // Process all AI NPCs in parallel for speed
  const aiPromises = aiControlledRoles.map(async (roleId) => {
    const charState = worldState.characters[roleId];
    if (!charState || charState.status !== 'alive') return [];

    const roleLogs: { role_id: string; role_name: string; narrative: string; is_visible: boolean }[] = [];

    // AI NPC takes 2 actions per turn
    for (let actionNum = 0; actionNum < MAX_ACTIONS_PER_TURN; actionNum++) {
      const aiResult = await generateAINPCAction(roleId, worldState, bible);
      if (!aiResult) continue;

      const { action, narrative } = aiResult;

      // Process the action through the engine (simplified - no nested GM narrative)
      const successRate = calculateSuccessRate(action, worldState, bible);
      const { success, degree } = rollSuccess(successRate);

      // Apply metric changes
      const metricChanges = calculateMetricChanges(action, degree, worldState, bible);
      for (const mc of metricChanges) {
        const metric = worldState.metrics[mc.metric_id];
        if (metric && typeof metric.current_value === 'number') {
          const metricDef = bible.metrics.find(m => m.id === mc.metric_id);
          metric.current_value = Math.max(
            metricDef?.min ?? -Infinity,
            Math.min(metricDef?.max ?? Infinity, metric.current_value + mc.change)
          );
          metric.history.push({ turn: worldState.turn, value: metric.current_value, reason: mc.reason });
        }
      }

      // Check for stealthy/hidden actions
      const isStealthyCategory = ['spy', 'eavesdrop', 'steal', 'deceive', 'assassinate', 'ambush'].includes(action.category);
      const faction = bible.roles.find(r => r.id === roleId)?.faction_id;
      const isHiddenFaction = faction ? bible.factions.find(f => f.id === faction)?.is_hidden && !worldState.global_flags[`faction_${faction}_revealed`] : false;
      const isVisible = !isStealthyCategory && !isHiddenFaction;

      const role = bible.roles.find(r => r.id === roleId);
      roleLogs.push({
        role_id: roleId,
        role_name: role?.name || roleId,
        narrative,
        is_visible: isVisible,
      });
    }

    return roleLogs;
  });

  const results = await withTimeout(
    Promise.all(aiPromises),
    15000, // 15s total timeout for all AI NPC actions
    aiControlledRoles.map(roleId => {
      const role = bible.roles.find(r => r.id === roleId);
      return [{
        role_id: roleId,
        role_name: role?.name || roleId,
        narrative: `${role?.name || '某人'}在暗处悄然行动，你隐约察觉到一些动静……`,
        is_visible: false,
      }];
    }),
  );
  for (const roleLogs of results) {
    aiLogs.push(...roleLogs);
  }

  return aiLogs;
}

// --- Main Process Action ---

export async function processAction(
  action: StructuredAction,
  worldState: WorldState,
  bible: StoryBible,
  aiControlledRoles: string[] = [],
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

  // 2. Check action budget (2 per turn)
  const turnRecord = worldState.turn_actions[action.role_id];
  if (turnRecord && turnRecord.action_count >= MAX_ACTIONS_PER_TURN) {
    return {
      action,
      success: false,
      degree: 'failure',
      narrative: '你本回合的行动次数已用完，等待下一回合。',
      metric_changes: [],
      flag_changes: [],
      knowledge_gained: [],
      relationship_changes: [],
      events_triggered: [],
      suggested_actions: [],
    };
  }

  // 3. Calculate success
  const successRate = calculateSuccessRate(action, worldState, bible);
  const { success, degree } = rollSuccess(successRate);

  // 4. Calculate metric changes
  const metricChanges = calculateMetricChanges(action, degree, worldState, bible);

  // 5. Apply metric changes
  for (const mc of metricChanges) {
    const metric = worldState.metrics[mc.metric_id];
    if (metric && typeof metric.current_value === 'number') {
      const metricDef = bible.metrics.find(m => m.id === mc.metric_id);
      metric.current_value = Math.max(
        metricDef?.min ?? -Infinity,
        Math.min(metricDef?.max ?? Infinity, metric.current_value + mc.change)
      );
      metric.history.push({ turn: worldState.turn, value: metric.current_value, reason: mc.reason });
    }
  }

  // 6. Knowledge gains
  const knowledgeGained: string[] = [];
  if (success && ['investigate', 'search', 'decode', 'eavesdrop', 'interrogate'].includes(action.category)) {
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

  // 7. Update action count for this role and decrement remaining actions
  if (!worldState.turn_actions[action.role_id]) {
    worldState.turn_actions[action.role_id] = {
      role_id: action.role_id,
      action_count: 0,
      max_actions: MAX_ACTIONS_PER_TURN,
    };
  }
  worldState.turn_actions[action.role_id].action_count++;
  charState.actions_remaining = Math.max(0, charState.actions_remaining - 1);

  // 8. Check and trigger events
  const triggeredEvents = checkEvents(worldState, bible, action);
  for (const event of triggeredEvents) {
    applyEventEffects(event, worldState);
  }

  // 9. Check chapter advancement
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

  // 10. Generate GM narrative
  const narrative = await generateGMNarrative(action, { success, degree }, worldState, bible, triggeredEvents);

  // 11. Check if all players have used their actions this turn
  const allPlayersActed = checkAllPlayersActed(worldState, bible);

  // 12. If all players acted, process AI NPC actions and advance turn
  let aiActionLog: { role_id: string; role_name: string; narrative: string; is_visible: boolean }[] = [];
  if (allPlayersActed) {
    // Process AI NPC actions
    if (aiControlledRoles.length > 0) {
      aiActionLog = await processAINPCTurn(worldState, bible, aiControlledRoles);
      worldState.ai_action_log = aiActionLog;
    }

    // GM balance check
    const balanceResult = await withTimeout(checkGMBalance(worldState, bible), 8000, null);
    if (balanceResult) {
      for (const effect of balanceResult.effects) {
        const metric = worldState.metrics[effect.metric_id];
        if (metric && typeof metric.current_value === 'number') {
          const metricDef = bible.metrics.find(m => m.id === effect.metric_id);
          metric.current_value = Math.max(
            metricDef?.min ?? -Infinity,
            Math.min(metricDef?.max ?? Infinity, metric.current_value + effect.change)
          );
          metric.history.push({ turn: worldState.turn, value: metric.current_value, reason: effect.reason });
        }
      }
    }

    // Advance turn and reset action counts
    worldState.turn++;
    worldState.turn_actions = {};
    // Reset action counts for all characters
    for (const cs of Object.values(worldState.characters)) {
      cs.actions_remaining = MAX_ACTIONS_PER_TURN;
    }
  }

  // 13. Generate new AI suggested actions
  const suggestedActions = await generateAISuggestedActions(worldState, bible, action.role_id);

  // 14. Update world state
  worldState.current_narrative = narrative;
  worldState.suggested_actions = suggestedActions;

  // 15. Build flag changes list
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

// --- Check if all human players have acted this turn ---

function checkAllPlayersActed(worldState: WorldState, bible: StoryBible): boolean {
  const humanRoles = Object.entries(worldState.characters)
    .filter(([, cs]) => !cs.is_ai_controlled && cs.status === 'alive')
    .map(([roleId]) => roleId);

  if (humanRoles.length === 0) return true;

  return humanRoles.every(roleId => {
    const record = worldState.turn_actions[roleId];
    return record && record.action_count >= MAX_ACTIONS_PER_TURN;
  });
}

// --- Check for ending ---

export function checkForEnding(worldState: WorldState, bible: StoryBible): EndingDef | null {
  return checkEndings(worldState, bible);
}

// --- Get stat display name ---

export function getStatDisplayName(key: string): string {
  return STAT_NAMES[key] || key;
}

// --- Get location display name ---

export function getLocationDisplayName(locationId: string, bible: StoryBible): string {
  return bible.world_setting.key_locations.find(l => l.id === locationId)?.name || locationId;
}
