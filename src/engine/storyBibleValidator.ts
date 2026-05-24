// ============================================================
// AI Story Foundry — Story Bible Validator
// ============================================================

import type { StoryBible, ValidationIssue, ValidationResult } from '@/types/story';

export function validateStoryBible(bible: StoryBible): ValidationResult {
  const issues: ValidationIssue[] = [];

  // Validate roles
  if (!bible.roles || bible.roles.length === 0) {
    issues.push({ severity: 'error', field: 'roles', message: '至少需要一个玩家角色' });
  }

  for (const role of bible.roles || []) {
    if (!role.id) issues.push({ severity: 'error', field: `roles.${role.name}.id`, message: '角色缺少 id' });
    if (!role.name) issues.push({ severity: 'error', field: `roles.${role.name}.name`, message: '角色缺少名称' });
    if (!role.starting_location) issues.push({ severity: 'warning', field: `roles.${role.name}.starting_location`, message: '角色缺少初始位置' });
    if (role.is_playable && (!role.starting_knowledge || role.starting_knowledge.length === 0)) {
      issues.push({ severity: 'warning', field: `roles.${role.name}.starting_knowledge`, message: '玩家角色缺少初始知识' });
    }
  }

  // Validate NPCs
  for (const npc of bible.npcs || []) {
    if (!npc.id) issues.push({ severity: 'error', field: `npcs.${npc.name}.id`, message: 'NPC 缺少 id' });
    if (!npc.goals || npc.goals.length === 0) {
      issues.push({ severity: 'warning', field: `npcs.${npc.name}.goals`, message: 'NPC 缺少目标' });
    }
    if (!npc.knowledge_scope || npc.knowledge_scope.length === 0) {
      issues.push({ severity: 'warning', field: `npcs.${npc.name}.knowledge_scope`, message: 'NPC 缺少知识范围限制' });
    }
  }

  // Validate events
  for (const event of bible.events || []) {
    if (!event.id) issues.push({ severity: 'error', field: `events.${event.name}.id`, message: '事件缺少 id' });
    if (!event.trigger || !event.trigger.type) {
      issues.push({ severity: 'error', field: `events.${event.name}.trigger`, message: '事件缺少触发条件' });
    }
    if (!event.effects || event.effects.length === 0) {
      issues.push({ severity: 'warning', field: `events.${event.name}.effects`, message: '事件缺少效果' });
    }
  }

  // Validate endings
  if (!bible.endings || bible.endings.length === 0) {
    issues.push({ severity: 'error', field: 'endings', message: '至少需要一个结局' });
  }

  for (const ending of bible.endings || []) {
    if (!ending.id) issues.push({ severity: 'error', field: `endings.${ending.title}.id`, message: '结局缺少 id' });
    if (!ending.conditions || ending.conditions.length === 0) {
      issues.push({ severity: 'error', field: `endings.${ending.title}.conditions`, message: '结局缺少触发条件' });
    }
  }

  // Validate metrics
  for (const metric of bible.metrics || []) {
    if (!metric.id) issues.push({ severity: 'error', field: `metrics.${metric.name}.id`, message: '指标缺少 id' });
    if (!metric.type) issues.push({ severity: 'error', field: `metrics.${metric.name}.type`, message: '指标缺少类型' });
    if (metric.type === 'counter' || metric.type === 'gauge') {
      if (typeof metric.initial !== 'number') {
        issues.push({ severity: 'error', field: `metrics.${metric.name}.initial`, message: '数值类型指标的初始值必须是数字' });
      }
    }
  }

  // Validate UI config widgets exist
  const validWidgets = new Set([
    'ChatPanel', 'NarrativePanel', 'RolePanel', 'MetricPanel', 'EventPanel',
    'FactionPanel', 'EvidencePanel', 'SuggestedActionsPanel', 'FreeActionInput', 'PlayerInfoPanel',
  ]);

  for (const widget of bible.ui_config?.widgets || []) {
    if (!validWidgets.has(widget.key)) {
      issues.push({ severity: 'warning', field: `ui_config.widgets.${widget.key}`, message: `未知的 widget key: ${widget.key}` });
    }
  }

  // Validate playable roles count
  const playableRoles = (bible.roles || []).filter(r => r.is_playable);
  if (playableRoles.length === 0) {
    issues.push({ severity: 'error', field: 'roles', message: '至少需要一个可玩角色' });
  }

  // Validate opening narrative
  if (!bible.opening_narrative) {
    issues.push({ severity: 'error', field: 'opening_narrative', message: '缺少开场叙事' });
  }

  const errors = issues.filter(i => i.severity === 'error');
  return {
    valid: errors.length === 0,
    issues,
  };
}
