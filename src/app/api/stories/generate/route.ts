// ============================================================
// AI Story Foundry — Story Generation API
// 支持自定义 API 配置
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import type { StorySeed, StoryBible, PlayabilityReport } from '@/types/story';
import { DEMO_STORY_BIBLE } from '@/engine/demoStoryBible';
import { validateStoryBible } from '@/engine/storyBibleValidator';
import { RoomManager } from '@/lib/roomManager';
import { chatCompletion, extractApiConfig, repairJSON } from '@/lib/llmProvider';
import { normalizeStoryBible } from '@/engine/storyNormalizer';

const STORY_GEN_SYSTEM_PROMPT = `你是一个专业的互动叙事游戏剧本设计师。你需要根据用户的故事创意，生成一个完整且可游玩的 StoryBible JSON 对象。

关键要求：
1. 所有角色必须有明确的属性数值（stats），1-10之间，总和约27
2. 必须设置至少2个对立阵营（factions），每个阵营有明确的目标
3. 每个角色必须归属于某个阵营
4. 指标（metrics）必须有明确的量化值和阈值，用于触发结局
5. 事件（events）必须有明确的触发条件（基于指标阈值或标志）
6. 章节必须有明确的目标（objectives）
7. 结局条件必须具体可量化
8. NPC 必须有目标（goals）和行为倾向

请严格返回 JSON 格式，结构如下：
{
  "title": "故事标题",
  "genre": "类型",
  "premise": "故事简介",
  "world_setting": {
    "name": "世界名称",
    "era": "时代",
    "description": "描述",
    "atmosphere": "氛围",
    "key_locations": [
      {"id": "loc_id", "name": "地点名", "description": "描述", "accessible": true}
    ]
  },
  "playable_characters": [
    {
      "id": "char_id",
      "name": "角色名",
      "title": "称号",
      "description": "描述",
      "personality": "性格",
      "faction_id": "阵营id",
      "stats": {"属性英文名": 数值},
      "skills": ["技能1", "技能2"],
      "starting_knowledge": ["初始知识1"],
      "goals": ["目标1"],
      "secret": "角色秘密"
    }
  ],
  "npcs": [
    {
      "id": "npc_id",
      "name": "NPC名",
      "title": "称号",
      "description": "描述",
      "personality": "性格",
      "faction_id": "阵营id",
      "location": "初始位置id",
      "goals": ["目标1"],
      "attitude": "对玩家态度",
      "is_hostile": false,
      "knowledge": ["知道的事1"]
    }
  ],
  "factions": [
    {
      "id": "faction_id",
      "name": "阵营名",
      "description": "描述",
      "goals": ["阵营目标1"],
      "members": ["成员角色id1"],
      "is_secret": false,
      "public_alignment": "公开立场描述"
    }
  ],
  "knowledge": [
    {"id": "know_id", "name": "知识名", "content": "内容", "related_factions": ["阵营id"], "access_conditions": ["获取条件"]}
  ],
  "chapters": [
    {
      "title": "章节标题",
      "description": "描述",
      "objectives": ["目标1"],
      "advancement_conditions": [{"type": "metric_threshold", "metric_id": "指标id", "operator": ">=", "value": 数值}],
      "narrative_hint": "叙事提示"
    }
  ],
  "metrics": [
    {"id": "metric_id", "name": "指标中文名", "description": "描述", "initial_value": 数值, "min": 最小值, "max": 最大值, "thresholds": {"low": 低值, "high": 高值}}
  ],
  "events": [
    {
      "id": "event_id",
      "name": "事件名",
      "description": "描述",
      "trigger_conditions": [{"type": "metric_threshold", "metric_id": "指标id", "operator": ">=", "value": 数值}, {"type": "flag_set", "flag": "标志名"}],
      "effects": {"metric_changes": [{"metric_id": "指标id", "change": 数值}], "flag_changes": [{"flag": "标志名", "set": true}]},
      "narrative": "事件叙事"
    }
  ],
  "endings": [
    {
      "id": "ending_id",
      "title": "结局标题",
      "description": "描述",
      "conditions": [{"type": "metric_threshold", "metric_id": "指标id", "operator": ">=", "value": 数值}, {"type": "flag_set", "flag": "标志名"}],
      "narrative": "结局叙事",
      "is_victory": true
    }
  ]
}

注意：
- 确保所有ID使用英文蛇形命名（如 dark_alchemy、royal_guard）
- 指标必须有量化的数值和阈值，不要用模糊描述
- 角色属性必须具体，不能是空对象
- 每个角色至少3个技能
- 事件触发条件必须具体可量化
- 结局条件必须具体，至少2个不同结局（胜利和失败各至少1个）
- 阵营目标应该互相冲突`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as StorySeed & { player_name?: string };
    const { custom_config, forward_headers } = extractApiConfig(request);

    // Demo mode
    if (body.is_demo) {
      const validation = validateStoryBible(DEMO_STORY_BIBLE);
      if (!validation.valid) {
        return NextResponse.json({
          success: false,
          error: `Demo Story Bible 校验失败: ${validation.issues.map(i => i.message).join('; ')}`,
        });
      }

      const { room, playerId } = RoomManager.createRoom(
        DEMO_STORY_BIBLE,
        body.player_name || '玩家',
      );

      return NextResponse.json({
        success: true,
        story_bible: DEMO_STORY_BIBLE,
        validation,
        playability: {
          score: 8,
          has_conflict: true,
          has_factions: true,
          has_relationships: true,
          has_investigation: true,
          has_resource_management: false,
          has_pressure: true,
          suggestions: [],
          genre_modules: ['investigation', 'horror', 'faction', 'knowledge_boundary'],
        } as PlayabilityReport,
        room_code: room.code,
        room_id: room.id,
        player_id: playerId,
      });
    }

    // Full AI generation mode
    if (!body.idea && !body.full_text) {
      return NextResponse.json({
        success: false,
        error: '请提供故事创意或完整剧本',
      });
    }

    // If full_text is provided, parse it as a story bible JSON
    if (body.full_text) {
      try {
        const parsed = JSON.parse(body.full_text) as StoryBible;
        const validation = validateStoryBible(parsed);
        if (!validation.valid) {
          return NextResponse.json({
            success: false,
            error: `剧本校验失败: ${validation.issues.map(i => i.message).join('; ')}`,
          });
        }
        const { room, playerId } = RoomManager.createRoom(parsed, body.player_name || '玩家');
        return NextResponse.json({
          success: true,
          story_bible: parsed,
          validation,
          playability: {
            score: 7,
            has_conflict: true,
            has_factions: parsed.factions.length > 0,
            has_relationships: true,
            has_investigation: true,
            has_resource_management: parsed.metrics.length > 0,
            has_pressure: true,
            suggestions: [],
            genre_modules: [],
          } as PlayabilityReport,
          room_code: room.code,
          room_id: room.id,
          player_id: playerId,
        });
      } catch {
        return NextResponse.json({
          success: false,
          error: '提供的剧本JSON格式无效',
        });
      }
    }

    // AI generation from idea
    try {
      const userPrompt = `请根据以下创意生成一个完整的互动叙事剧本（StoryBible JSON）：

故事创意：${body.idea}
${body.genre ? `类型偏好：${body.genre}` : ''}

请确保：
1. 至少4个可扮演角色，每个有明确阵营和数值属性
2. 至少2个对立阵营
3. 至少3个量化指标（如调查进度、危险程度、信任度等）
4. 至少3个章节，每个有明确目标
5. 至少2个不同结局（胜利/失败各1个）
6. 至少3个NPC
7. 事件触发条件必须基于指标阈值`;

      const response = await chatCompletion(
        [
          { role: 'system', content: STORY_GEN_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        {
          temperature: 0.7,
          model: 'doubao-seed-2-0-pro-260215',
          custom_config,
          forward_headers,
        },
      );

      // 解析 JSON（带修复和规范化）
      let generatedBible: StoryBible;
      try {
        const repairedJson = repairJSON(response);
        const rawParsed = JSON.parse(repairedJson) as Record<string, unknown>;
        // 使用规范化器将 LLM 输出映射为标准 StoryBible 类型
        generatedBible = normalizeStoryBible(rawParsed);
      } catch {
        return NextResponse.json({
          success: false,
          error: 'AI 生成的剧本格式无效，请重试',
        });
      }
      const validation = validateStoryBible(generatedBible);

      // If validation has issues, still use it but note the issues
      const { room, playerId } = RoomManager.createRoom(
        generatedBible,
        body.player_name || '玩家',
      );

      return NextResponse.json({
        success: true,
        story_bible: generatedBible,
        validation,
        playability: {
          score: validation.valid ? 8 : 5,
          has_conflict: generatedBible.factions.length > 1,
          has_factions: generatedBible.factions.length > 0,
          has_relationships: true,
          has_investigation: generatedBible.knowledge.length > 0,
          has_resource_management: generatedBible.metrics.length > 0,
          has_pressure: generatedBible.events.length > 0,
          suggestions: validation.issues.map(i => i.message),
          genre_modules: [],
        } as PlayabilityReport,
        room_code: room.code,
        room_id: room.id,
        player_id: playerId,
      });
    } catch (genError: unknown) {
      const errorMsg = genError instanceof Error ? genError.message : 'AI 生成失败';
      console.error('[Story Generate API] AI generation failed:', genError);

      // 如果用户配置了自定义 API，直接返回错误信息，不要静默回退
      if (custom_config) {
        return NextResponse.json({
          success: false,
          error: `AI 接口调用失败: ${errorMsg}`,
        });
      }

      // 内置 AI 失败时回退到 demo
      const { room, playerId } = RoomManager.createRoom(
        DEMO_STORY_BIBLE,
        body.player_name || '玩家',
      );

      return NextResponse.json({
        success: true,
        story_bible: DEMO_STORY_BIBLE,
        validation: validateStoryBible(DEMO_STORY_BIBLE),
        playability: {
          score: 8,
          has_conflict: true,
          has_factions: true,
          has_relationships: true,
          has_investigation: true,
          has_resource_management: false,
          has_pressure: true,
          suggestions: ['AI生成失败，已使用示例剧本'],
          genre_modules: ['investigation', 'horror', 'faction', 'knowledge_boundary'],
        } as PlayabilityReport,
        room_code: room.code,
        room_id: room.id,
        player_id: playerId,
      });
    }
  } catch (error: unknown) {
    console.error('[Story Generate API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '故事生成失败',
    }, { status: 500 });
  }
}
