// ============================================================
// AI Story Foundry — Demo Story Bible
// "失落圣杯之夜" — The Night of the Lost Grail
// ============================================================

import type { StoryBible } from '@/types/story';

export const DEMO_STORY_BIBLE: StoryBible = {
  title: '失落圣杯之夜',
  genre: '推理恐怖',
  premise: '在一座与世隔绝的古堡中，传说中拥有神奇力量的圣杯突然失踪。暴风雪封锁了所有出路，而古堡中的贵族们各怀鬼胎。你必须在黎明前找到圣杯，否则古堡将陷入永恒的黑暗……',
  
  world_setting: {
    name: '黑木古堡',
    era: '维多利亚时代',
    description: '一座矗立在苏格兰高地悬崖上的哥特式古堡，拥有上百个房间和错综复杂的地下通道。古堡世代由黑木家族守护，传说中圣杯就藏在这里。',
    atmosphere: '阴沉、压抑、充满秘密。暴风雪呼啸，烛光摇曳，走廊中回荡着不明来源的脚步声。',
    key_locations: [
      { id: 'great_hall', name: '大厅', description: '宏伟的哥特式大厅，壁炉中的火光映照着古老的壁画。', accessible: true },
      { id: 'library', name: '图书馆', description: '藏书万卷的图书馆，空气中弥漫着旧书的气味。据说藏有关于圣杯的秘密记载。', accessible: true },
      { id: 'wine_cellar', name: '酒窖', description: '阴暗潮湿的地下酒窖，据说有一条通往密室的暗道。', accessible: true },
      { id: 'tower', name: '钟楼', description: '古堡最高处的钟楼，午夜时会发出诡异的钟声。', accessible: true },
      { id: 'chapel', name: '礼拜堂', description: '古堡中的私人礼拜堂，圣杯原本就陈列在这里。如今祭台空空如也。', accessible: true },
      { id: 'secret_passage', name: '密道', description: '连接图书馆和酒窖的隐秘通道，墙壁上刻有古老的符文。', accessible: false, hidden: true },
      { id: 'dungeon', name: '地牢', description: '古堡底层的地牢，铁门锈迹斑斑，似乎很久没人来过了……又或者，有什么东西被关在里面。', accessible: false, hidden: true },
    ],
    laws: ['黑木家族族规：圣杯不得离开古堡', '夜间禁止进入钟楼'],
    taboos: ['不要回应午夜的钟声', '不要在图书馆翻阅没有书名的书'],
  },

  roles: [
    {
      id: 'detective',
      name: '艾琳·格雷',
      title: '侦探',
      description: '一位冷静理性的女侦探，受邀来古堡调查一系列失踪事件。善于观察和推理，但对超自然力量持怀疑态度。',
      background: '艾琳是伦敦最负盛名的私家侦探，以逻辑严密著称。她接到一封匿名信，邀请她来黑木古堡调查住客失踪的真相。',
      personality: '冷静、理性、敏锐、偶有固执',
      starting_location: 'great_hall',
      starting_knowledge: ['圣杯昨夜从礼拜堂失踪', '匿名信邀请你来此调查', '古堡中有7位住客'],
      stats: { reasoning: 9, intuition: 7, courage: 6, charm: 5 },
      skills: ['推理分析', '搜证', '审讯'],
      secrets: ['你的匿名信其实来自古堡内部'],
      is_playable: true,
    },
    {
      id: 'scholar',
      name: '维克多·阿什福德',
      title: '学者',
      description: '一位痴迷于古代文物的历史学家，对圣杯传说有深入研究。学识渊博但性格古怪，有时分不清现实与传说。',
      background: '维克多是牛津大学的历史学教授，专门研究中世纪圣杯传说。他自愿来到古堡，希望亲眼见到传说中的圣杯。',
      personality: '博学、古怪、热情、有时神经质',
      starting_location: 'library',
      starting_knowledge: ['圣杯据说是13世纪的圣物', '黑木家族守护圣杯已超过300年', '古堡中有一本记载圣杯秘密的手稿'],
      stats: { reasoning: 7, intuition: 5, courage: 4, charm: 6 },
      skills: ['古文解读', '历史知识', '符文分析'],
      secrets: ['你曾试图偷偷带走圣杯研究但失败了', '你知道密道入口的位置'],
      is_playable: true,
    },
    {
      id: 'heir',
      name: '莉莉丝·黑木',
      title: '继承人',
      description: '黑木家族的最后一位继承人，对家族的秘密了如指掌。优雅而神秘，似乎总在隐藏什么。',
      background: '莉莉丝是黑木家族族长的独女，自幼在古堡长大。父亲去世后，她继承了古堡和守护圣杯的使命。圣杯失踪让她深感不安。',
      personality: '优雅、神秘、警觉、内心矛盾',
      starting_location: 'chapel',
      starting_knowledge: ['你是黑木家族的守护者', '圣杯有自我意识，会选择守护者', '家族中有一个关于圣杯的诅咒'],
      stats: { reasoning: 6, intuition: 8, courage: 7, charm: 8 },
      skills: ['社交操控', '家族秘闻', '直觉感应'],
      secrets: ['圣杯失踪的那晚你看到了异象', '你知道谁触碰了圣杯'],
      is_playable: true,
    },
    {
      id: 'priest',
      name: '马库斯神父',
      title: '神父',
      description: '古堡礼拜堂的神父，虔诚而忧郁。长期与圣杯为伴，似乎承受着某种精神重担。',
      background: '马库斯在古堡中担任神父已有20年，每日在礼拜堂中祈祷。他是最后一个见到圣杯的人，声称圣杯是在午夜弥撒时消失的。',
      personality: '虔诚、忧郁、善良、内心挣扎',
      starting_location: 'chapel',
      starting_knowledge: ['圣杯在午夜弥撒时消失', '你感到一股邪恶力量在古堡中蔓延', '礼拜堂的地下有被封印的空间'],
      stats: { reasoning: 5, intuition: 9, courage: 5, charm: 7 },
      skills: ['驱魔仪式', '精神感应', '祈祷'],
      secrets: ['你每晚都会听到圣杯的低语', '你知道圣杯的真正力量'],
      is_playable: true,
    },
  ],

  npcs: [
    {
      id: 'butler',
      name: '哈罗德',
      title: '管家',
      description: '古堡的老管家，对黑木家族忠心耿耿。沉默寡言，但对古堡的每个角落都了如指掌。',
      personality: '沉默、忠诚、观察敏锐、一丝不苟',
      location: 'great_hall',
      goals: ['保护黑木家族的秘密', '维持古堡秩序', '找到圣杯归还原处'],
      knowledge_scope: ['古堡布局与暗道', '家族日常事务', '住客行踪记录'],
      alliances: ['heir'],
      dialogue_style: '恭敬但有所保留，偶尔流露出不安',
    },
    {
      id: 'mysterious_guest',
      name: '陌生人',
      title: '神秘来客',
      description: '暴风雪开始前突然出现的神秘人物，没有人知道他的来历。他似乎对圣杯有着不寻常的兴趣。',
      personality: '神秘、优雅、危险、充满魅力',
      location: 'wine_cellar',
      goals: ['获取圣杯', '隐藏真实身份', '操控其他人'],
      knowledge_scope: ['圣杯的真正力量', '黑木家族的弱点', '一种古老的召唤仪式'],
      alliances: [],
      dialogue_style: '充满暗示和隐喻，从不直接回答问题',
    },
    {
      id: 'maid',
      name: '罗丝',
      title: '女仆',
      description: '古堡中唯一的女仆，年轻胆小但心地善良。她经常在深夜听到奇怪的声音。',
      personality: '胆小、善良、勤劳、容易受惊',
      location: 'great_hall',
      goals: ['安全度过这一夜', '帮助好人', '不去地牢'],
      knowledge_scope: ['古堡日常', '住客之间的小秘密', '深夜的异响来源'],
      alliances: ['priest'],
      dialogue_style: '紧张时语速很快，信任的人面前会吐露心声',
    },
  ],

  factions: [
    {
      id: 'guardians',
      name: '守护者',
      description: '致力于保护圣杯、维持古老契约的力量。',
      ideology: '圣杯必须留在古堡，任何试图带走它的人都将遭受诅咒。',
      members: ['heir', 'priest', 'butler'],
      leader: 'heir',
      is_hidden: false,
    },
    {
      id: 'seekers',
      name: '追寻者',
      description: '试图掌控或带走圣杯的力量，目的各不相同。',
      ideology: '圣杯的力量不应被一个家族独占。',
      members: ['mysterious_guest'],
      leader: 'mysterious_guest',
      is_hidden: true,
    },
  ],

  chapters: [
    {
      id: 'ch1',
      title: '暴风雪之夜',
      description: '圣杯失踪的第一个夜晚，暴风雪封锁了古堡。所有人被困在这座黑暗的堡垒中。',
      trigger_conditions: ['game_start'],
      objectives: ['调查礼拜堂', '了解其他住客', '找到第一条线索'],
      events: ['storm_warning', 'first_clue'],
      narrative_hint: '暴风雪在窗外呼啸，大厅中的壁炉是唯一的光源。住客们不安地聚集在一起，互相打量着对方。',
    },
    {
      id: 'ch2',
      title: '午夜钟声',
      description: '午夜的钟声响起，一些不寻常的事情开始发生。有人失踪了。',
      trigger_conditions: ['turn >= 3', 'flag:midnight_bell_rung'],
      objectives: ['找到失踪的人', '探索隐藏区域', '解读古老符文'],
      events: ['midnight_bell', 'disappearance'],
      narrative_hint: '午夜的钟声回荡在走廊中，不同于往常——这次钟声带着一种令人毛骨悚然的回响。罗丝尖叫着跑进大厅："有人不见了！"',
    },
    {
      id: 'ch3',
      title: '真相与抉择',
      description: '真相逐渐浮出水面，但你必须做出艰难的选择。圣杯的力量开始觉醒。',
      trigger_conditions: ['turn >= 6', 'metric:suspicion >= 5', 'flag:secret_passage_found'],
      objectives: ['做出最终抉择', '面对真相', '决定圣杯的命运'],
      events: ['grail_awakening', 'final_confrontation'],
      narrative_hint: '当你拼凑出所有的真相，一个比圣杯失踪更可怕的发现摆在了你面前。圣杯不是被盗的——它在召唤。',
    },
  ],

  events: [
    {
      id: 'storm_warning',
      name: '暴风雪警告',
      description: '管家宣布暴风雪已封锁古堡，所有出口都无法通行。',
      trigger: { type: 'chapter', conditions: ['ch1'] },
      effects: [
        { type: 'flag_set', target: 'storm_locked', value: true },
        { type: 'metric_change', target: 'tension', value: 1 },
      ],
      is_hidden: false,
      one_time: true,
    },
    {
      id: 'first_clue',
      name: '第一条线索',
      description: '在礼拜堂的祭台下发现了一块沾有墨水的碎布，与学者的领巾材质相同。',
      trigger: { type: 'action', conditions: ['investigate:chapel'] },
      effects: [
        { type: 'reveal', target: 'clue_scholar_scarf' },
        { type: 'metric_change', target: 'suspicion', value: 1 },
      ],
      is_hidden: true,
      one_time: true,
    },
    {
      id: 'midnight_bell',
      name: '午夜钟声',
      description: '钟楼在午夜敲响了十三下，所有人感到一阵寒意。',
      trigger: { type: 'metric', conditions: ['turn >= 3'] },
      effects: [
        { type: 'flag_set', target: 'midnight_bell_rung', value: true },
        { type: 'metric_change', target: 'tension', value: 2 },
        { type: 'metric_change', target: 'fear', value: 2 },
      ],
      is_hidden: false,
      one_time: true,
    },
    {
      id: 'disappearance',
      name: '有人失踪',
      description: '罗丝发现一位住客从房间消失了，房间里只留下一张写着古老文字的纸条。',
      trigger: { type: 'flag', conditions: ['midnight_bell_rung'] },
      effects: [
        { type: 'metric_change', target: 'suspicion', value: 2 },
        { type: 'metric_change', target: 'fear', value: 2 },
        { type: 'reveal', target: 'ancient_note' },
      ],
      is_hidden: true,
      one_time: true,
    },
    {
      id: 'secret_passage_found',
      name: '发现密道',
      description: '在图书馆的某本书背后发现了一条通往地下的密道。',
      trigger: { type: 'action', conditions: ['search:library'] },
      effects: [
        { type: 'flag_set', target: 'secret_passage_found', value: true },
        { type: 'reveal', target: 'location:secret_passage' },
      ],
      is_hidden: true,
      one_time: true,
    },
    {
      id: 'grail_awakening',
      name: '圣杯觉醒',
      description: '圣杯开始发出微弱的金色光芒，整座古堡都在震颤。',
      trigger: { type: 'metric', conditions: ['turn >= 6'] },
      effects: [
        { type: 'flag_set', target: 'grail_awake', value: true },
        { type: 'metric_change', target: 'tension', value: 3 },
      ],
      is_hidden: true,
      one_time: true,
    },
    {
      id: 'final_confrontation',
      name: '最终对峙',
      description: '所有线索指向了最终的真相——关于圣杯、关于诅咒、关于黑木家族。',
      trigger: { type: 'flag', conditions: ['grail_awake', 'secret_passage_found'] },
      effects: [
        { type: 'flag_set', target: 'final_battle', value: true },
        { type: 'metric_change', target: 'tension', value: 5 },
      ],
      is_hidden: true,
      one_time: true,
    },
  ],

  endings: [
    {
      id: 'ending_guardian',
      title: '守护者的黎明',
      description: '你成功将圣杯归位，古堡恢复了安宁。你成为了新的守护者，将在这座古堡中度过余生。',
      conditions: [
        { type: 'flag', target: 'grail_returned', operator: 'eq', value: 'true' },
        { type: 'metric', target: 'suspicion', operator: 'lte', value: 7 },
      ],
      is_victory: true,
      narrative: '黎明终于到来，暴风雪停了。圣杯安静地回到祭台上，金光在晨曦中渐渐消散。你跪在礼拜堂中，感到一种前所未有的平静。你知道，从今以后，你就是新的守护者了。',
    },
    {
      id: 'ending_escape',
      title: '逃出黑暗',
      description: '你选择放弃圣杯，带着真相逃离了古堡。但古堡的秘密将永远跟随你。',
      conditions: [
        { type: 'flag', target: 'chose_escape', operator: 'eq', value: 'true' },
      ],
      is_victory: false,
      narrative: '你冲出古堡大门的那一刻，暴风雪奇迹般地停了。但当你回头看去，古堡已经消失在浓雾中。你知道真相，但没有人会相信你。每晚入睡时，你都能听到午夜的钟声——十三下，不多不少。',
    },
    {
      id: 'ending_consumed',
      title: '被吞噬者',
      description: '圣杯的力量吞噬了你，你成为了古堡新的囚魂。',
      conditions: [
        { type: 'metric', target: 'fear', operator: 'gte', value: 10 },
        { type: 'flag', target: 'grail_awake', operator: 'eq', value: 'true' },
      ],
      is_victory: false,
      narrative: '你伸出手触碰圣杯的瞬间，金光将你完全包裹。你听到了无数声音在低语，那是历代守护者的灵魂。你的意识正在消融，成为古堡的一部分。从今以后，你的声音也将加入那午夜的钟声中……',
    },
    {
      id: 'ending_truth',
      title: '终极真相',
      description: '你揭开了圣杯的全部真相，做出了超越善恶的选择。',
      conditions: [
        { type: 'metric', target: 'suspicion', operator: 'gte', value: 8 },
        { type: 'flag', target: 'final_battle', operator: 'eq', value: 'true' },
        { type: 'flag', target: 'chose_truth', operator: 'eq', value: 'true' },
      ],
      is_victory: true,
      narrative: '圣杯不是圣物，也不是诅咒。它是一面镜子，映照着每个触碰者的灵魂。当你终于理解了这一点，古堡中所有的幻象都消散了。你做出了选择——不是守护，不是逃避，而是接纳。接纳黑暗与光明本为一体。黎明时分，古堡第一次没有在雾中消失，而是安静地矗立在阳光下。',
    },
  ],

  metrics: [
    { id: 'suspicion', name: '嫌疑度', description: '对其他人的怀疑程度，也代表你对真相的接近程度', type: 'counter', initial: 0, min: 0, max: 10, is_hidden: false, display_hint: 'exact' },
    { id: 'tension', name: '紧张度', description: '古堡中的危险程度', type: 'counter', initial: 2, min: 0, max: 10, is_hidden: false, display_hint: 'range' },
    { id: 'fear', name: '恐惧值', description: '你内心的恐惧程度', type: 'counter', initial: 1, min: 0, max: 10, is_hidden: true, display_hint: 'vague' },
    { id: 'trust', name: '信任度', description: '其他人对你的信任', type: 'gauge', initial: 5, min: 0, max: 10, is_hidden: false, display_hint: 'exact' },
    { id: 'sanctity', name: '圣杯状态', description: '圣杯当前的觉醒程度', type: 'enum', initial: 'dormant', is_hidden: true, enum_values: ['dormant', 'stirring', 'awakening', 'awake', 'active'], display_hint: 'vague' },
  ],

  rules: ['standard_investigation', 'social_interaction', 'horror_consequences'],

  knowledge: [
    { id: 'grail_legend', title: '圣杯传说', content: '传说中，圣杯是13世纪的圣物，拥有治愈和永恒的力量。黑木家族守护它超过300年。', category: 'history', is_secret: false },
    { id: 'curse_truth', title: '诅咒真相', content: '圣杯不是圣物。它是一个古老的存在，以守护者的灵魂为食。每代守护者最终都会被它吞噬。', category: 'secret', is_secret: true, related_entities: ['grail_awakening', 'ending_consumed'] },
    { id: 'passage_runes', title: '密道符文', content: '图书馆密道入口的符文是一种古老的封印文字，只有知晓特定口诀的人才能打开。', category: 'clue', is_secret: true, related_entities: ['secret_passage_found'] },
    { id: 'midnight_secret', title: '午夜秘密', content: '午夜钟声敲响十三下时，古堡中的时空会产生裂隙。这是圣杯力量最弱的时刻。', category: 'secret', is_secret: true, related_entities: ['midnight_bell'] },
  ],

  ui_config: {
    layout: 'three-column',
    widgets: [
      { key: 'RolePanel', position: 'left', priority: 1 },
      { key: 'MetricPanel', position: 'left', priority: 2 },
      { key: 'EventPanel', position: 'left', priority: 3 },
      { key: 'NarrativePanel', position: 'center', priority: 1 },
      { key: 'ChatPanel', position: 'center', priority: 2 },
      { key: 'SuggestedActionsPanel', position: 'center', priority: 3 },
      { key: 'FreeActionInput', position: 'center', priority: 4 },
      { key: 'FactionPanel', position: 'right', priority: 1 },
      { key: 'EvidencePanel', position: 'right', priority: 2 },
      { key: 'PlayerInfoPanel', position: 'right', priority: 3 },
    ],
  },

  runtime_modules: [
    { name: 'investigation', enabled: true, config: { clue_discovery_chance: 0.8 } },
    { name: 'horror', enabled: true, config: { fear_threshold: 8, death_enabled: false } },
    { name: 'faction', enabled: true, config: { hidden_factions: true } },
    { name: 'knowledge_boundary', enabled: true, config: { strict_knowledge: true } },
    { name: 'gm_balance', enabled: true, config: { tension_target: 5 } },
  ],

  relationships: [
    { source: 'detective', target: 'scholar', type: 'colleague', initial_value: 3, is_hidden: false },
    { source: 'detective', target: 'heir', type: 'professional', initial_value: 2, is_hidden: false },
    { source: 'scholar', target: 'heir', type: 'complicated', initial_value: 0, is_hidden: false },
    { source: 'priest', target: 'heir', type: 'devotion', initial_value: 8, is_hidden: true },
    { source: 'mysterious_guest', target: 'heir', type: 'unknown', initial_value: -2, is_hidden: true },
  ],

  victory_conditions: [
    { faction_id: 'guardians', conditions: [{ type: 'flag', target: 'grail_returned', operator: 'eq', value: 'true' }], description: '守护者阵营：将圣杯归位' },
    { faction_id: 'seekers', conditions: [{ type: 'flag', target: 'grail_taken', operator: 'eq', value: 'true' }], description: '追寻者阵营：获得圣杯' },
  ],

  consequence_mode: 'social_setback',

  opening_narrative: '*风雪呼啸的夜晚，黑木古堡。*\n\n你推开沉重的橡木大门，踏入这座哥特式古堡的大厅。壁炉中的火光在墙壁上投射出摇曳的影子，空气中弥漫着陈旧木料和蜡烛的气味。\n\n管家哈罗德站在大厅中央，苍白的面容在烛光下显得格外凝重。\n\n"各位，"他的声音在空旷的大厅中回荡，"我必须告知你们一个不幸的消息——**圣杯失踪了。**"\n\n一阵不安的窃窃私语在住客间蔓延开来。\n\n"更糟糕的是，"哈罗德继续说道，"暴风雪已经封锁了所有出路。在黎明之前，没有人能离开这座古堡。"\n\n大厅中的蜡烛突然齐齐摇晃了一下，仿佛有一阵看不见的风掠过。你感到后背一凉——这座古堡，远比你想象的更加危险。\n\n**你的调查，从此刻开始。**',
};
