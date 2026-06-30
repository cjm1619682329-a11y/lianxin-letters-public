export interface MbtiQuestion {
  id: string;
  text: string;
  optionA: string;
  optionB: string;
  dimensionA: "E" | "S" | "T" | "J";
  dimensionB: "I" | "N" | "F" | "P";
}

export const MBTI_QUESTIONS: MbtiQuestion[] = [
  {
    id: "q1",
    text: "周末空下来时，你更容易被哪种安排吸引？",
    optionA: "和同学约着去校园里走走",
    optionB: "一个人安静充电",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q2",
    text: "认识新朋友时，你通常会：",
    optionA: "先主动开启话题",
    optionB: "观察一会儿再慢慢熟悉",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q3",
    text: "一起吃饭聊天时，你更喜欢：",
    optionA: "热闹一点，话题多一点",
    optionB: "舒服一点，节奏慢一点",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q4",
    text: "面对集体活动，你通常：",
    optionA: "参加后会更有能量",
    optionB: "参加后需要独处恢复",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q5",
    text: "描述一个人时，你更关注：",
    optionA: "具体行为和相处细节",
    optionB: "整体感觉和潜在可能",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q6",
    text: "你更容易被哪类话题吸引？",
    optionA: "真实经历、校园日常",
    optionB: "想法、未来和脑洞",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q7",
    text: "做计划时，你更看重：",
    optionA: "可执行的步骤",
    optionB: "灵感和方向感",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q8",
    text: "一次见面结束后，你更容易记住：",
    optionA: "对方说过的具体事情",
    optionB: "整体氛围和感觉",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q9",
    text: "朋友向你倾诉时，你第一反应更像：",
    optionA: "帮 TA 分析怎么解决",
    optionB: "先理解 TA 的感受",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q10",
    text: "产生分歧时，你更希望：",
    optionA: "把问题讲清楚",
    optionB: "先照顾彼此情绪",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q11",
    text: "评价一段关系是否合适，你更看重：",
    optionA: "逻辑上是否匹配",
    optionB: "相处时是否被理解",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q12",
    text: "被指出问题时，你更希望对方：",
    optionA: "直接、具体地说",
    optionB: "温和、留有余地地说",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q13",
    text: "临近期末，你更倾向：",
    optionA: "提前排好复习计划",
    optionB: "根据状态灵活调整",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q14",
    text: "约见面时，你更喜欢：",
    optionA: "提前定好时间地点",
    optionB: "大概约好，到时再看",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q15",
    text: "面对新安排，你通常：",
    optionA: "希望先知道完整流程",
    optionB: "觉得边走边看也不错",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q16",
    text: "你更享受哪种生活节奏？",
    optionA: "稳定、有秩序",
    optionB: "自由、有变化",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q17",
    text: "陌生环境里，你一般会：",
    optionA: "比较快地融入人群",
    optionB: "先找让自己安心的位置",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q18",
    text: "一起散步聊天时，你更容易聊到：",
    optionA: "最近发生的真实小事",
    optionB: "未来想做的事情",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q19",
    text: "做重要选择时，你更依赖：",
    optionA: "清晰的利弊分析",
    optionB: "内心是否舒服",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q20",
    text: "你更喜欢的相处方式是：",
    optionA: "有明确约定，彼此安心",
    optionB: "保留弹性，慢慢靠近",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q21",
    text: "周末空下来时，你更倾向于：",
    optionA: "约朋友一起吃饭、散步或参加活动",
    optionB: "自己待一会儿，整理状态或做喜欢的事",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q22",
    text: "进入一个新班级或新社团时，你通常：",
    optionA: "比较愿意主动和别人搭话",
    optionB: "更习惯先观察环境，熟悉后再慢慢交流",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q23",
    text: "遇到开心的事时，你更常：",
    optionA: "马上想找人分享",
    optionB: "先自己消化这份开心，之后再选择分享",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q24",
    text: "小组讨论时，你通常：",
    optionA: "边说边整理想法",
    optionB: "先想清楚，再表达自己的观点",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q25",
    text: "长时间社交后，你更需要：",
    optionA: "继续和熟悉的人保持互动",
    optionB: "独处一会儿恢复能量",
    dimensionA: "E",
    dimensionB: "I"
  },
  {
    id: "q26",
    text: "做一项作业或项目时，你更关注：",
    optionA: "具体要求、步骤和可交付结果",
    optionB: "整体方向、可能性和背后的思路",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q27",
    text: "听别人介绍一件事时，你更容易被吸引的是：",
    optionA: "真实经历、细节和实际例子",
    optionB: "观点、联想和未来可能性",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q28",
    text: "面对一个新计划，你通常会先想：",
    optionA: "现在有什么资源，第一步怎么做",
    optionB: "这个计划最终能发展成什么样",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q29",
    text: "你更喜欢的课程内容是：",
    optionA: "有清晰案例、方法和应用场景",
    optionB: "能启发思考、讨论抽象问题和新观点",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q30",
    text: "评价一件事情是否靠谱时，你更看重：",
    optionA: "已有事实和现实可行性",
    optionB: "潜在空间和长期可能性",
    dimensionA: "S",
    dimensionB: "N"
  },
  {
    id: "q31",
    text: "朋友向你倾诉烦恼时，你第一反应更可能是：",
    optionA: "帮 TA 分析问题和解决办法",
    optionB: "先理解 TA 的感受，让 TA 感到被支持",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q32",
    text: "做决定时，如果理性判断和他人感受冲突，你更倾向于：",
    optionA: "优先考虑原则和结果是否合理",
    optionB: "尽量照顾关系和对方的情绪",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q33",
    text: "小组合作中有人拖进度，你更可能：",
    optionA: "直接指出问题，推动任务完成",
    optionB: "先了解原因，再用不伤人的方式沟通",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q34",
    text: "你更希望别人评价你：",
    optionA: "清醒、客观、有判断力",
    optionB: "温暖、体贴、让人安心",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q35",
    text: "面对争论时，你更在意：",
    optionA: "观点是否站得住脚",
    optionB: "表达方式是否尊重彼此",
    dimensionA: "T",
    dimensionB: "F"
  },
  {
    id: "q36",
    text: "面对一周的安排，你更喜欢：",
    optionA: "提前规划好大致时间",
    optionB: "保留弹性，根据状态调整",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q37",
    text: "临近截止日期时，你通常：",
    optionA: "希望提前完成，避免最后赶工",
    optionB: "常在压力临近时进入高效状态",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q38",
    text: "出门前，你更倾向于：",
    optionA: "提前确认路线、时间和需要带的东西",
    optionB: "大致知道方向，路上再灵活处理",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q39",
    text: "做长期任务时，你更舒服的方式是：",
    optionA: "分阶段推进，每步完成后更安心",
    optionB: "先积累灵感和材料，最后集中整合",
    dimensionA: "J",
    dimensionB: "P"
  },
  {
    id: "q40",
    text: "当计划突然变化时，你通常：",
    optionA: "会有点不适，需要重新安排",
    optionB: "比较能接受变化，顺势调整",
    dimensionA: "J",
    dimensionB: "P"
  }
];
