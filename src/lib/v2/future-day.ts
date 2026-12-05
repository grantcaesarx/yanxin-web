import type { DirectionKey } from '../direction-score';
import type { DriveLevel, IncomeTier } from '../types';
import { fillVars, hasBalancedQuotes, safeTrim } from './interpolate';

/**
 * v2.0「未来某一天」纯函数模块（ADR-002 D2）：
 * - scrub()：发送前脱敏（手机号/邮箱/身份证号/URL/@handle/连续 4 位以上数字）
 * - validateFutureDayOutput()：后置校验（250–400 字、0 收益数字承诺、0「你会成功」）
 * - renderFutureDayFallback()：6 方向各 1 篇 250–400 字第一人称现在时保底正文
 *   （含 3 个具体细节：时间点 / 具体的人或消息 / 可触摸的场景，单段纯文本 ≤90 秒可朗读）
 */

export interface FutureDayReq {
  direction: DirectionKey;
  ideaKey: string;
  idea: { title: string; how: string };
  tier: IncomeTier;
  driveLevel: DriveLevel;
  facts: string[];
}

export interface FutureDayRes {
  text: string;
  source: 'model' | 'fallback';
}

/** 6 类敏感模式脱敏（ADR-002 D2） */
export function scrub(text: string): string {
  return text
    .replace(/https?:\/\/\S+|www\.\S+/gi, '【链接】')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '【邮箱】')
    .replace(/\b\d{17}[\dXx]\b/g, '【身份证号】')
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '【手机号】')
    .replace(/@[a-zA-Z0-9_\u4e00-\u9fa5-]{2,}/g, '【账号】')
    .replace(/\d{4,}/g, '【数字】');
}

const FORBIDDEN_OUTPUT_RE =
  /月入|年入|\d+\s*万|\d+\s*元|一定能|一定可以|保证|稳赚|你会成功/;

/** 输出后置校验：250–400 字 + 0 收益数字承诺 + 0「你会成功」 + 引号配平 */
export function validateFutureDayOutput(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 250 || trimmed.length > 400) return false;
  if (FORBIDDEN_OUTPUT_RE.test(trimmed)) return false;
  if (!hasBalancedQuotes(trimmed)) return false;
  return true;
}

const FALLBACK_STORIES: Record<DirectionKey, string> = {
  content:
    '周三晚上八点半，书桌上的暖黄台灯刚亮起来，窗外偶尔飘过几声晚高峰散去后的车流。你把温热的马克杯往手边挪了半寸，刚打开手机，屏幕顶部就弹出一条陌生读者的私信：「你上周写的那篇关于『{idea}』的笔记，我照着第一步试了两天，今天终于把卡了半年的事理顺了，下一篇什么时候发？」你盯着那行字看了两秒，指尖在温热的键盘上轻轻敲下回复，顺手把今晚要写的下一段提纲补完。桌上摊着一本翻开到一半的笔记本，页边留着几行上次收到的真实评论。你没有像以前那样反复刷新数据，也没有担心别人怎么看，只是心里很踏实——原来把「{proof}」这样平平常常的经验讲清楚，真的能帮到另一个正卡在同样地方的人。',
  service:
    '周四下午四点二十分，你刚合上公司的电脑，包里的手机轻轻震了一下。点开一看，是上周找你试过一次服务的老同学发来的语音转文字：「上次你帮我把『{idea}』那一块理完之后，我这周省下了一整晚的功夫，我部门另一个同事也想约你聊聊，方便把你的三行说明发我一下吗？」你靠在地铁站口吹着傍晚微凉的风，手指在屏幕上滑开备忘录，把那份写得清清楚楚的交付清单复制过去。清单上只有三行字：帮谁、做什么、什么时候给。你忽然想起之前反复纠结要不要开口报价的那个晚上，现在再看，其实一点也不沉重——因为「{proof}」本就是你拿手的事，边界说清之后，每一次交付都干脆利落。',
  teaching:
    '周六上午十点整，阳光斜斜地落在书桌的一角，你把刚泡好的茶放到屏幕旁边，点开了那间只有五个人的小房间。半小时前你还顺手改了一处提纲，现在话筒里传来第一位学员的声音：「老师，刚才你讲『{idea}』里那个卡点，我正好昨天就撞上了，原来换个顺序就能省一半事。」你一边听一边在纸上记下她没听懂的那一句，笔尖划过纸面沙沙作响。三十分钟结束时，聊天区里跳出三条具体的问题，有人顺手问起下一期什么时候开。你关掉会议窗口，伸了个懒腰，摸了摸微热的茶杯——原来不需要讲成一套庞大的体系，只把「{proof}」里比别人早走半年的那一步讲透，就已经足够让人记住。',
  making:
    '周日下午三点一刻，窗边的木桌上铺着一块浅灰色的棉布，你把刚做完的那一件小样轻轻放在自然光下，调整了一下角度。手机屏幕亮起，是前几天问过价的熟人发来的消息：「刚收到实物了，手感比照片上还要细腻，包装里那张手写的过程卡片我也留着呢，下个月朋友生日我还想找你定制一件『{idea}』。」你低头看了看桌角那张记着材料和工时的手写便签，把刚收到的反馈补在下面一行。手指上还沾着一点淡淡的原料气息，房间里很安静，只有窗外风吹动树叶的声音。你不再急着一次做出一大堆，而是清楚地知道，靠「{proof}」亲手做出来的东西，总有懂得珍惜它的人愿意等。',
  hookup:
    '周二晚上七点四十，你刚走到家门口，钥匙还没插进锁孔，手机就连续震了两下。先是上周刚帮着牵线的朋友发来一句：「我们今天下午已经聊完了，两边特别合拍，多亏你帮我们搭上话。」紧接着另一边也发来一张合作备忘的截图，顺手问你下周方不方便一起喝杯咖啡。你推开门放下包，在玄关的小桌边换了鞋，打开手机里的配对笔记，把「{idea}」这一组标上已完成。那本笔记里没有花哨的名片，只有你一个个记下来的真实需求和靠谱人选。你倒了杯温水靠在窗边，忽然觉得心里很松快——「{proof}」攒下来的信任，只要愿意多传一句话，就能让两边都省去很多弯路。',
  pivot:
    '周五晚上九点十分，客厅的灯调得暗暗的，你刚把今天最后一条交付清单发出去，手机屏幕立刻跳出对方的回复：「收到了，照着你写的步骤今晚就能用上，这次试单很值，下次有需要我还直接找你。」你把手机扣在微凉的桌面上，长长吐了一口气。桌边还放着一张折起来的便利贴，上面写着最初你不好意思发出去的那句话，如今已经带着「{idea}」跑通了第一轮。你没有去想太遥远的宏大蓝图，也没有被焦虑推着熬夜，只是打开日历，在明天上午划出半小时，准备把「{proof}」的下一轮交付再打磨得顺手一点。手里有真东西、对面有真回应，这种踏实感比任何道理都管用。',
};

/** 渲染 250–400 字的保底正文（离线可用，与模型产物在 UI 上不可区分） */
export function renderFutureDayFallback(input: {
  direction: DirectionKey;
  ideaTitle: string;
  proof?: string;
}): string {
  const rawIdea = safeTrim(input.ideaTitle.replace(/[「」『』]/g, ''), 22) || '这件事';
  const rawProof = safeTrim((input.proof ?? '').replace(/[「」『』]/g, ''), 12) || '你顺手就会的本事';
  const tpl = FALLBACK_STORIES[input.direction] ?? FALLBACK_STORIES.content;
  return fillVars(tpl, { idea: rawIdea, proof: rawProof });
}
