// ============================================================
// AI Story Foundry — Action Parser
// ============================================================

import type { ActionCategory, StructuredAction, SuggestedAction } from '@/types/story';
import type { ParsedAction } from '@/types/action';
import { chatCompletion } from '@/lib/llmProvider';

const CATEGORY_KEYWORDS: Record<ActionCategory, string[]> = {
  talk: ['交谈', '说话', '聊天', '问', '谈话', 'talk', 'speak', 'chat', 'ask'],
  persuade: ['说服', '劝说', '劝', 'persuade', 'convince'],
  threaten: ['威胁', '恐吓', '威胁', 'threaten', 'intimidate'],
  deceive: ['欺骗', '说谎', '撒谎', '隐瞒', 'deceive', 'lie'],
  ally: ['结盟', '合作', '联合', 'ally', 'partner'],
  betray: ['背叛', '出卖', '背叛', 'betray'],
  confess: ['坦白', '承认', '招供', 'confess'],
  investigate: ['调查', '搜查', '检查', '查看', 'investigate', 'examine'],
  search: ['搜索', '搜寻', '找', '翻找', 'search', 'look for'],
  track: ['追踪', '跟踪', '追踪', 'track', 'follow'],
  eavesdrop: ['偷听', '窃听', '监听', 'eavesdrop'],
  interrogate: ['审问', '审讯', '逼问', 'interrogate'],
  decode: ['解读', '破译', '解码', 'decode', 'decipher'],
  spy: ['监视', '窥探', '刺探', 'spy'],
  divination: ['占卜', '预言', '感应', 'divine'],
  gather_intelligence: ['收集情报', '打探', 'gather intelligence'],
  command: ['命令', '指挥', '下令', 'command', 'order'],
  summon_meeting: ['召集会议', '召开', 'summon meeting'],
  gain_support: ['争取支持', '拉拢', 'gain support'],
  coup: ['政变', '夺权', 'coup'],
  impeach: ['弹劾', '罢免', 'impeach'],
  appoint: ['任命', '委派', 'appoint'],
  attack: ['攻击', '打', '袭击', 'attack', 'strike'],
  assassinate: ['暗杀', '刺杀', 'assassinate'],
  duel: ['决斗', '比武', 'duel'],
  ambush: ['伏击', '偷袭', 'ambush'],
  defend: ['防御', '防守', '保护', 'defend', 'protect'],
  execute: ['处决', '处死', 'execute'],
  sacrifice: ['牺牲', '献祭', 'sacrifice'],
  buy: ['购买', '买', 'buy', 'purchase'],
  trade: ['交易', '交换', 'trade', 'exchange'],
  steal: ['偷', '窃取', '盗取', 'steal'],
  transport: ['运输', '运送', 'transport'],
  build: ['建造', '制作', 'build', 'craft'],
};

export function parseActionLocally(
  text: string,
  roleId: string,
  location: string,
): ParsedAction {
  const lowerText = text.toLowerCase();
  let bestCategory: ActionCategory = 'investigate';
  let bestConfidence = 0;
  let detectedTarget: string | undefined;

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        const confidence = keyword.length / lowerText.length + 0.3;
        if (confidence > bestConfidence) {
          bestConfidence = confidence;
          bestCategory = category as ActionCategory;
        }
      }
    }
  }

  // Try to extract target (person name, location name)
  const targetPatterns = [
    /与(.+?)(交谈|谈话|说话|聊聊)/,
    /找(.+?)(谈话|聊聊|问问|谈谈)/,
    /调查(.+?)(的|中|里|区域)?/,
    /搜查(.+?)(的|中|里)?/,
    /审问(.+)/,
    /威胁(.+)/,
    /说服(.+)/,
  ];

  for (const pattern of targetPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      detectedTarget = match[1].trim();
      break;
    }
  }

  return {
    category: bestCategory,
    description: text,
    target: detectedTarget,
    confidence: Math.min(bestConfidence, 1),
  };
}

export async function parseActionWithAI(
  text: string,
  roleId: string,
  location: string,
  context: string,
): Promise<ParsedAction> {
  try {
    const systemPrompt = `你是一个互动叙事游戏的行动解析器。你的任务是将玩家的自由输入解析为结构化的行动。

可用的行动类别：
- 社交类: talk(交谈), persuade(说服), threaten(威胁), deceive(欺骗), ally(结盟), betray(背叛), confess(坦白)
- 调查类: investigate(调查), search(搜索), track(追踪), eavesdrop(偷听), interrogate(审问), decode(解读), spy(监视), divination(占卜), gather_intelligence(收集情报)
- 政治类: command(命令), summon_meeting(召集会议), gain_support(争取支持), coup(政变), impeach(弹劾), appoint(任命)
- 战斗类: attack(攻击), assassinate(暗杀), duel(决斗), ambush(伏击), defend(防御), execute(处决), sacrifice(牺牲)
- 资源类: buy(购买), trade(交易), steal(偷窃), transport(运输), build(建造)

请返回JSON格式：
{"category": "行动类别", "description": "行动描述", "target": "目标（如有）", "confidence": 0.0-1.0}`;

    const userPrompt = `玩家输入: "${text}"
玩家角色: ${roleId}
当前位置: ${location}
上下文: ${context}

请解析此行动：`;

    const response = await chatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.3 });

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        category: parsed.category || 'investigate',
        description: parsed.description || text,
        target: parsed.target,
        confidence: parsed.confidence || 0.5,
      };
    }
  } catch (error) {
    console.error('[ActionParser] AI parse failed, falling back to local:', error);
  }

  return parseActionLocally(text, roleId, location);
}

export function createActionFromParsed(
  parsed: ParsedAction,
  playerId: string,
  roleId: string,
  location: string,
  source: import('@/types/story').ActionSource,
  turn: number,
  suggestedActionId?: string,
): StructuredAction {
  return {
    id: `action_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    player_id: playerId,
    role_id: roleId,
    category: parsed.category,
    description: parsed.description,
    target: parsed.target,
    location,
    source,
    turn,
  };
}

export function createSuggestedActionToAction(
  suggested: SuggestedAction,
  playerId: string,
  roleId: string,
  location: string,
  turn: number,
): StructuredAction {
  return {
    id: `action_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    player_id: playerId,
    role_id: roleId,
    category: suggested.category,
    description: suggested.description,
    target: suggested.target,
    location,
    source: 'suggested_action',
    turn,
  };
}
