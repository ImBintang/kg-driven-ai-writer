// Mock 数据工厂 — 为 S1 Agent 提供演示数据
// S4 接入真实 LLM 后可保留此类用于开发/测试

import type { ExtractedEntity, Conflict } from '../../renderer/types/knowledge'

/** 模拟实体提取结果 — 修仙题材示例 */
export function mockExtractedEntities(): ExtractedEntity[] {
  const now = new Date().toISOString()
  return [
    {
      tempId: 'temp-001',
      name: '林风',
      type: '角色',
      attributes: {
        修为: '筑基三层',
        性别: '男',
        年龄: '十八岁',
        身份: '青云宗外门弟子',
        性格: '坚韧、谦逊',
      },
      sourceSpan: '第1章 第3-15段',
      relationships: [
        { targetEntity: '青云宗', relation: '所属宗门', sinceChapter: 1 },
        { targetEntity: '九天剑诀', relation: '修炼功法', sinceChapter: 3 },
      ],
    },
    {
      tempId: 'temp-002',
      name: '青云宗',
      type: '地点',
      attributes: {
        位置: '东荒大陆青州',
        规模: '中等宗门',
        掌门: '玄清真人',
        特色: '剑修为主，兼修丹道',
      },
      sourceSpan: '第1章 第1-2段',
      relationships: [
        { targetEntity: '林风', relation: '宗门弟子', sinceChapter: 1 },
      ],
    },
    {
      tempId: 'temp-003',
      name: '九天剑诀',
      type: '功法',
      attributes: {
        品级: '地阶上品',
        属性: '金系',
        特征: '九式剑招，每式蕴含天道法则',
        修炼条件: '需筑基期以上修为',
      },
      sourceSpan: '第3章 第8-20段',
      relationships: [
        { targetEntity: '林风', relation: '修炼者', sinceChapter: 3 },
      ],
    },
    {
      tempId: 'temp-004',
      name: '筑基丹',
      type: '丹药',
      attributes: {
        品级: '三品丹药',
        功效: '提升筑基成功率30%',
        材料: '千年灵芝、天元果、灵泉水',
        炼制难度: '中',
      },
      sourceSpan: '第2章 第5-8段',
      relationships: [
        { targetEntity: '林风', relation: '服用', sinceChapter: 2 },
      ],
    },
    {
      tempId: 'temp-005',
      name: '传讯符',
      type: '法宝',
      attributes: {
        品级: '二品法器',
        功能: '千里传音',
        使用限制: '筑基期以上可用',
        外观: '青色玉符，刻有云纹',
      },
      sourceSpan: '第4章 第12-15段',
      relationships: [],
    },
  ]
}

/** 模拟实体名称列表（用于提取时传参 "已有实体"） */
export function mockExistingEntities(): Array<{ entityName: string; entityType: string }> {
  return [
    { entityName: '林风', entityType: '角色' },
    { entityName: '青云宗', entityType: '地点' },
  ]
}

/** 模拟冲突检测结果 — 包含 1 个 high confidence 和 1 个 low confidence */
export function mockConflicts(): Conflict[] {
  return [
    {
      id: 'conf-001',
      entityName: '林风',
      attributeName: '修为',
      oldValue: '筑基三层',
      newValue: '金丹期',
      oldChapterNumber: 1,
      newChapterNumber: 6,
      chapterSpan: 5,
      conflictType: 'progression',
      confidence: 'high',
      suggestedAction: 'ask_author',
      reason: '修为从筑基三层跳至金丹期，跨度5章，可能为正常突破进展，请确认是否合理',
      modelUsed: 'flash',
    },
    {
      id: 'conf-002',
      entityName: '青云宗',
      attributeName: '掌门',
      oldValue: '玄清真人',
      newValue: '玄明真人',
      oldChapterNumber: 1,
      newChapterNumber: 2,
      chapterSpan: 1,
      conflictType: 'contradiction',
      confidence: 'low',
      suggestedAction: 'ask_author',
      reason: '掌门在仅隔1章后变更，可能是笔误或伏笔，需要进一步分析',
      modelUsed: 'flash',
    },
    {
      id: 'conf-003',
      entityName: '筑基丹',
      attributeName: '品级',
      oldValue: '三品丹药',
      newValue: '四品丹药',
      oldChapterNumber: 2,
      newChapterNumber: 5,
      chapterSpan: 3,
      conflictType: 'contradiction',
      confidence: 'high',
      suggestedAction: 'ask_author',
      reason: '丹药品级在3章后发生变化，可能是设定调整或笔误',
      modelUsed: 'flash',
    },
  ]
}

/** 模拟 Pro 复核后的冲突（低置信度升级） */
export function mockProReviewedConflicts(): Conflict[] {
  const conflicts = mockConflicts()
  return conflicts.map((c) => {
    if (c.id === 'conf-002') {
      return {
        ...c,
        confidence: 'medium' as const,
        reason: '[Pro复核] 第1章提到"玄清真人在三年前闭关"，第2章"玄明真人"可能是代理掌门，不构成直接矛盾。建议作者确认是否为伏笔。',
        modelUsed: 'pro' as const,
      }
    }
    return c
  })
}

/** 模拟章节文本（用于 Demo 提取） */
export function mockChapterText(): string {
  return `第一章 青云试炼

东荒大陆，青州，青云宗。

青云宗坐落于青云山脉主峰之上，终年云雾缭绕，灵气充沛。宗门弟子数千人，以剑修为主，兼修丹道。现任掌门玄清真人乃金丹后期大修士，执掌宗门已有百年。

林风是青云宗的外门弟子，今年十八岁，修为筑基三层。他出身贫寒，自幼被宗门收留，性格坚韧而谦逊。虽然天赋并非顶尖，但凭借超乎常人的勤奋，在年轻一辈弟子中小有名气。

这一日，林风正在修炼场演练九天剑诀。这本地阶上品的金系功法是他在三年前的一次试炼中偶然所得，九式剑招每一式都蕴含天道法则，修炼门槛极高，需筑基期以上修为方可入门。

"林风师兄，你的剑法又精进了。"一旁的师弟羡慕地说道。

林风收剑而立，擦去额头的汗水："还不够。三个月后的宗门大比，我必须进入前十名，才能获得筑基丹的赏赐。"

筑基丹，三品丹药，以千年灵芝、天元果和灵泉水炼制而成，可提升筑基期修士30%的突破成功率。对外门弟子而言，这是通往内门的唯一捷径。

他从怀中取出一枚青色玉符——师父临行前留给他的传讯符。二品法器，可在千里之内传音通讯。

"师父，你在哪里……"林风握紧玉符，目光坚定。`
}

// ═══════════════════════════════════════════════════════════
// S2 Mock 数据扩展
// ═══════════════════════════════════════════════════════════

/** 模拟多章节文本（供情节提取 Demo 使用） */
export function mockPlotChapterTexts(): string[] {
  return [
    `第二章 入门试炼

青云宗入门试炼每三年举办一次，外门弟子必须参加，成绩优异者可获筑基丹赏赐。

林风站在试炼场的青石台上，对面是外门弟子排名第三的赵铁柱。裁判长老元空真人挥下手中拂尘："开始！"

赵铁柱的拳风呼啸而至，林风侧身闪过，九天剑诀的剑意自然流转。他并未拔剑，而是以指代剑，刺出一道凌厉的金色剑气。

"好！"元空真人眼中闪过一丝赞赏。

三招之后，赵铁柱被剑气震退三步，狼狈地退出战圈。

"林风胜！"

林风向对手行礼后走下青石台。他知道，真正的对手还没出现——外门第一人柳寒烟正坐在观战席上，目光冰冷。

一位身着白袍的老者悄然出现在林风身后："你的剑法，可是九天剑诀？"

林风转身，心中一惊。此人正是青云宗的太上长老——玄清真人。他已闭关三年，为何今日突然现身？`,

    `第三章 暗流涌动

夜已深，林风独自在修炼室内运转九天剑诀第三式。识海中浮现一道金色剑影，剑身上隐约可见古老的符文。

"这符文……"林风凝神细看，上面的字迹已经模糊不清，但其中蕴含的剑意却让他心悸。

突然，林风怀中的传讯符发出微弱的青光。师父的声音断断续续地传来："风儿……青州……边界……速来……小心……跟踪你的人……"

话音刚落，传讯符的光芒熄灭。林风心中涌起不祥的预感——师父一向从容，若非遇到天大的事，绝不会用这种语气。

与此同时，青云宗议事堂内灯火通明。

"玄清真人在三年前就已闭关，如今突然现身，必有大事。"说话的是丹堂长老陈夫子。
"据边境探子回报，青州边界出现了魔修踪迹。"另一位长老面色凝重。
"难道是为了那件事……"

窗外传来细微的响动。林风侧身躲在角落，屏住呼吸。他看到一个黑影从议事堂掠出，消失在夜色中。`,

    `第四章 边境危机

经过七日跋涉，林风来到青州边界。此地已不再是青山绿水的仙境——天空中乌云密布，空气中弥漫着焦灼的气息。

几个散修模样的人倒在路边，身上有明显的魔气侵蚀痕迹。林风取出筑基丹服下，药力化作暖流涌入丹田。他需要尽快提升实力。

"又来一个送死的。"

林风循声望去，一个身着黑色斗篷的人从山石后走出。他身上的气息与寻常修士截然不同——冰冷、暴戾，正是魔修特有的气息。

"筑基三层也敢来边境，真是不知死活。"魔修抬手，一道黑色气刃直取林风面门。

林风手中长剑出鞘，九天剑诀第二式——"破云式"！金色剑芒与黑色气刃碰撞，爆发刺眼的光芒。

战斗持续了一炷香的时间。林风发现，这个魔修的功法似乎与自己的九天剑诀有某种联系——每当他的剑气催动到极致，魔修身上的黑气就会产生异常的波动。

"你……你身上的剑诀……"魔修眼中的轻蔑变成了惊恐，"不可能！那是千年前封印……"

一道金光从天而降，打断了他的话。玄清真人凭空现身，随手一挥便将魔修击退。

"弟子见过太上长老。"林风赶忙行礼。
"不必多礼。"玄清真人看着林风，"你手中的九天剑诀，关系到一场千年前的恩怨。如今封印松动，有些事，也该让你知道了……"`,
  ]
}

/** 模拟情节提取结果 */
export function mockExtractedPlots(): ExtractedPlotMock[] {
  return [
    {
      tempId: 'plot-temp-001',
      name: '入门试炼',
      description: '林风参加青云宗入门试炼，以九天剑诀击败赵铁柱，引起太上长老玄清真人的关注。',
      chapterFrom: 2,
      chapterTo: 2,
      storyTimeOrder: 1,
      narrativeLine: 'main',
      viewpointEntityName: '林风',
      sameEventGroup: null,
      entities: ['林风', '青云宗', '九天剑诀', '玄清真人', '赵铁柱'],
      techniques: ['linear'],
      foreshadowing: [
        { title: '玄清真人闭关三年后现身', detail: '太上长老在闭关三年后突然出现在试炼现场，暗示有重大事件' },
        { title: '柳寒烟的敌意', detail: '外门第一人柳寒烟以冰冷目光注视林风，为后续冲突埋下伏笔' },
      ],
      predecessorPlotNames: [],
      internalGraph: {
        nodes: [
          { id: 'p1', label: '参加试炼' },
          { id: 'p2', label: '击败赵铁柱' },
          { id: 'p3', label: '玄清真人现身' },
        ],
        edges: [
          { from: 'p1', to: 'p2' },
          { from: 'p2', to: 'p3' },
        ],
      },
    },
    {
      tempId: 'plot-temp-002',
      name: '九天剑诀传承之谜',
      description: '林风在修炼中发现剑身上的古老符文，师父紧急传讯，魔修出现证实剑诀背后有千年前的秘密。',
      chapterFrom: 3,
      chapterTo: 4,
      storyTimeOrder: 2,
      narrativeLine: 'main',
      viewpointEntityName: '林风',
      sameEventGroup: null,
      entities: ['林风', '九天剑诀', '传讯符', '玄清真人'],
      techniques: ['linear', 'multi-perspective'],
      foreshadowing: [
        { title: '九天剑诀剑身符文', detail: '剑身上模糊的古老符文暗示千年前的封印与剑诀真正来源' },
        { title: '师父遇险', detail: '师父传讯中说到"速来"和"小心跟踪你的人"，主线危机拉开序幕' },
      ],
      predecessorPlotNames: ['入门试炼'],
      internalGraph: {
        nodes: [
          { id: 'p1', label: '发现剑诀符文' },
          { id: 'p2', label: '师父紧急传讯' },
          { id: 'p3', label: '旁听议事堂' },
          { id: 'p4', label: '发现黑影' },
          { id: 'p5', label: '抵达边境' },
          { id: 'p6', label: '遭遇魔修' },
          { id: 'p7', label: '玄清真人解围' },
        ],
        edges: [
          { from: 'p1', to: 'p2' },
          { from: 'p2', to: 'p4' },
          { from: 'p3', to: 'p4' },
          { from: 'p4', to: 'p5' },
          { from: 'p5', to: 'p6' },
          { from: 'p6', to: 'p7' },
        ],
      },
    },
    {
      tempId: 'plot-temp-003',
      name: '魔修边境渗透',
      description: '青州边界出现魔修活动，散修被魔气侵蚀。林风与魔修交手，发现魔修功法与九天剑诀存在千年前的联系。',
      chapterFrom: 4,
      chapterTo: 4,
      storyTimeOrder: 3,
      narrativeLine: 'background',
      viewpointEntityName: null,
      sameEventGroup: null,
      entities: ['林风', '筑基丹', '九天剑诀', '玄清真人'],
      techniques: ['linear'],
      foreshadowing: null,
      predecessorPlotNames: ['九天剑诀传承之谜'],
      internalGraph: null,
    },
    {
      tempId: 'plot-temp-004',
      name: '林风与柳寒烟的暗斗',
      description: '柳寒烟作为外门第一人对林风的崛起产生嫉妒，在暗处阻挠林风的修炼资源获取。贯穿多个章节的支线。',
      chapterFrom: 2,
      chapterTo: 4,
      storyTimeOrder: 1,
      narrativeLine: 'subplot',
      viewpointEntityName: null,
      sameEventGroup: null,
      entities: ['林风', '青云宗'],
      techniques: ['multi-perspective'],
      foreshadowing: [
        { title: '柳寒烟的背景', detail: '柳寒烟冷漠的态度暗示她背后可能有人指使，后续将揭示其与魔修的联系' },
      ],
      predecessorPlotNames: [],
      internalGraph: null,
    },
    {
      tempId: 'plot-temp-005',
      name: '筑基丹突破',
      description: '林风在边境危机时服下筑基丹，药力推动修为提升。主角实力增长的关键节点。',
      chapterFrom: 4,
      chapterTo: 4,
      storyTimeOrder: 3,
      narrativeLine: 'main',
      viewpointEntityName: '林风',
      sameEventGroup: null,
      entities: ['林风', '筑基丹'],
      techniques: ['linear'],
      foreshadowing: null,
      predecessorPlotNames: ['九天剑诀传承之谜', '魔修边境渗透'],
      internalGraph: null,
    },
  ]
}

/** 模拟大纲草稿列表 */
export function mockOutlines(): CreateOutlineData[] {
  return [
    {
      title: '穿越与苏醒',
      description: '主角林风穿越到修仙世界，在青云宗苏醒。介绍基础世界观和主角初始状态。',
      targetChapter: 1,
      status: 'done',
    },
    {
      title: '入门试炼与初露锋芒',
      description: '林风参加入门试炼，击败赵铁柱，引起长老关注。',
      targetChapter: 2,
      status: 'writing',
    },
    {
      title: '九天剑诀的秘密',
      description: '林风在修炼中发现剑诀的异常，师父传讯暗示危机。议事堂暗流涌动。',
      targetChapter: 3,
      status: 'planned',
    },
    {
      title: '青州边境危机',
      description: '林风赶到边境，遭遇魔修。玄清真人出手相救，揭示千年前的封印与九天剑诀的来历。',
      targetChapter: 4,
      status: 'planned',
    },
    {
      title: '柳寒烟的阴谋',
      description: '柳寒烟暗中联系魔修势力，试图除掉林风。高潮部分将揭露她的真实身份。',
      targetChapter: undefined,
      status: 'planned',
    },
  ]
}

/** 模拟大纲转 Markdown 输出 */
export function mockOutlineToMarkdown(): string {
  return `# 穿越与苏醒

## 场景一：实验室爆炸
- 主角在现代实验室进行关键实验
- 意外触发未知能量装置
- 爆炸光芒中失去意识

### 关键描写
- 实验室环境：精密仪器、蓝色电弧
- 爆炸瞬间的五感描写
- 穿越过渡：黑暗、失重、光怪陆离

## 场景二：苏醒在青云宗
- 林风在外门弟子宿舍醒来
- 发现自己附身在一个筑基三层的废柴弟子身上
- 原主记忆如潮水涌入

### 关键对话
- 同室弟子张海的介绍性对话
- 侧面交代原主在宗门中的处境

### 世界观铺垫
- 青云宗宗门结构（外门/内门/核心）
- 修炼体系简介（筑基→金丹→元婴→化神）
- 入门试炼的预告`
}

// ─── S2 内部类型 ───

interface ExtractedPlotMock {
  tempId: string
  name: string
  description: string
  chapterFrom: number
  chapterTo: number
  storyTimeOrder: number
  narrativeLine: 'main' | 'subplot' | 'background'
  viewpointEntityName: string | null
  sameEventGroup: string | null
  entities: string[]
  techniques: string[]
  foreshadowing: Array<{ title: string; detail: string }> | null
  predecessorPlotNames: string[]
  internalGraph: { nodes: Array<{ id: string; label: string }>; edges: Array<{ from: string; to: string }> } | null
}

interface CreateOutlineData {
  title: string
  description: string
  targetChapter?: number
  status: 'planned' | 'writing' | 'done'
  parentOutlineId?: string
  entities?: string[]
}
