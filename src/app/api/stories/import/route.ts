// ============================================================
// AI Story Foundry — Story Import API
// 将自然语言故事文本解析为结构化 Story Bible
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import type { StoryBible } from '@/types/story';
import { validateStoryBible } from '@/engine/storyBibleValidator';
import { RoomManager } from '@/lib/roomManager';
import { chatCompletion, extractApiConfig, repairJSON } from '@/lib/llmProvider';
import { normalizeStoryBible } from '@/engine/storyNormalizer';

const IMPORT_SYSTEM_PROMPT = `你是一个专业的互动叙事游戏剧本设计师。用户会给你一段故事文本（可能是小说片段、故事大纲、剧本等），你需要将其转化为一个完整且可游玩的 StoryBible JSON 对象。

关键要求：
1. 忠实于原文：保留原故事的核心人物、设定、情节和氛围
2. 补充游戏化元素：为角色添加可量化的属性数值（stats, 1-10之间）
3. 设计阵营：根据故事中的利益冲突设计至少2个对立阵营
4. 量化指标：基于故事主题设计至少3个量化指标（1-10初始值），用于跟踪剧情进度
5. 事件设计：基于故事情节点设计可触发事件，触发条件基于指标阈值
6. 结局设计：基于故事走向设计至少2个不同结局
7. NPC设计：将非主角故事人物转为NPC，保留其原始动机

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
      "trigger_conditions": [{"type": "metric_threshold", "metric_id": "指标id", "operator": ">=", "value": 数值}],
      "effects": {"metric_changes": [{"metric_id": "指标id", "change": 数值}], "flag_changes": [{"flag": "标志名", "set": true}]},
      "narrative": "事件叙事"
    }
  ],
  "endings": [
    {
      "id": "ending_id",
      "title": "结局标题",
      "description": "描述",
      "conditions": [{"type": "metric_threshold", "metric_id": "指标id", "operator": ">=", "value": 数值}],
      "narrative": "结局叙事",
      "is_victory": true
    }
  ]
}

注意：
- 忠实还原原故事的角色性格和关系
- 确保所有ID使用英文蛇形命名
- 指标和事件必须量化和具体
- 角色属性必须具体数值，不能是空对象
- 每个角色至少3个技能
- 结局条件必须具体，至少2个不同结局`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as {
      story_text: string;
      player_name?: string;
      mode?: 'single' | 'multi';
    };

    if (!body.story_text || body.story_text.trim().length < 50) {
      return NextResponse.json({
        success: false,
        error: '请提供足够长的故事文本（至少50字）',
      });
    }

    const { custom_config, forward_headers } = extractApiConfig(request);

    const userPrompt = `请将以下故事文本解析为完整的互动叙事剧本（StoryBible JSON）：

--- 故事文本 ---
${body.story_text}
--- 文本结束 ---

请确保：
1. 忠实还原故事中的核心人物和关系
2. 将主角设为可扮演角色，其他人物转为NPC
3. 根据故事冲突设计阵营和量化指标
4. 设计至少2个结局方向
5. 事件触发条件必须基于指标阈值`;

    const response = await chatCompletion(
      [
        { role: 'system', content: IMPORT_SYSTEM_PROMPT },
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
        error: 'AI 返回的内容无法解析为有效的剧本 JSON，请重试或调整故事文本',
      });
    }

    const validation = validateStoryBible(generatedBible);

    const { room, playerId } = RoomManager.createRoom(
      generatedBible,
      body.player_name || '玩家',
    );

    return NextResponse.json({
      success: true,
      story_bible: generatedBible,
      validation,
      room_code: room.code,
      room_id: room.id,
      player_id: playerId,
    });
  } catch (error: unknown) {
    console.error('[Story Import API] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '故事导入失败',
    }, { status: 500 });
  }
}
