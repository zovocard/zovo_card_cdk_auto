import { isXPremiumPlan } from './x-premium'
import { grokBarePlan, grokPlanLabel, isGrokPlan } from './grok'
import { geminiBarePlan, geminiPlanLabel, isGeminiPlan } from './gemini'
import { claudeBarePlan, claudePlanLabel, isClaudePlan } from './claude'
import { devinBarePlan, devinPlanLabel, isDevinPlan } from './devin'
import { isNousPlan, nousBarePlan, nousPlanLabel } from './nous'
import { isOpencodePlan, opencodeBarePlan, opencodePlanLabel } from './opencode'
// 档位判定：可读名 + 「账号是否已满足该档」（兑换前的重复购买闸）。
//
// ★为什么抽成独立模块★
// 这两条判据原来内联在 RechargeView.vue 里，只有渲染才能碰到，测不动——
// 而它们直接决定「兑换按钮给不给点」。抽出来之后可以对着纯函数写用例，
// 把「续费档不能被判成已满足」这类回归钉死。
//
// ★判据必须与卡台后端同源★
// 卡台后端 gptProduct.PlanSatisfied 对绑卡档（flow=card_attach，即 Pro 20x 续费）
// 显式返回 false。代理侧若自己按档位名猜，会把 pro_20x_renew 猜成 Pro 20x 档，
// 而它服务的账号**本来就是 Pro 20x** → 判「已满足」→ 兑换按钮置灰 → 每张码都兑不出去。

/** 绑卡档 flow：本单不扣款，只把新卡绑上并设为默认（Pro 20x 续费）。 */
export const FLOW_CARD_ATTACH = 'card_attach'

/**
 * 这一单是不是绑卡档。
 *
 * 优先用后端下发的 planFlow（卡台预览响应里的 plan_flow，取自卡台档位注册表）；
 * 后端没给时才按键名兜底认那个已知的绑卡档。
 */
export function isCardAttachPlan(plan: string, planFlow?: string): boolean {
  const flow = String(planFlow || '').trim().toLowerCase()
  if (flow) return flow === FLOW_CARD_ATTACH
  return ['pro_20x_renew', 'pro_5x_renew'].includes(String(plan || '').trim().toLowerCase())
}

/** 档位可读名。续费档必须排在 'pro' 兜底之前，否则显示成「Pro 20x」看不出是续费。 */
export function planLabel(value: string): string {
  const n = String(value || 'free').trim().toLowerCase()
  // X 先判：裸 premium_monthly 归 X；Grok 码由调用方按 product 补成 grok_ 前缀（见 RechargeView targetPlan）。
  if (isXPremiumPlan(n)) return 'X ' + n.replace(/^x_/, '').replace('premium', 'Premium').replace('plus', 'Plus').replace('super', 'Super').replace('ultra', 'Ultra').replace('_monthly', ' / month').replace('_yearly', ' / year')
  if (isGrokPlan(n)) return grokPlanLabel(n)
  if (isGeminiPlan(n)) return geminiPlanLabel(n)
  // Claude / Devin / Hermes / opencode 只认带产品前缀的键（兑换页按预览 product 补前缀），裸 pro / pro_monthly / go 归 GPT 判据。
  if (isClaudePlan(n)) return claudePlanLabel(n)
  if (isDevinPlan(n)) return devinPlanLabel(n)
  if (isNousPlan(n)) return nousPlanLabel(n)
  if (isOpencodePlan(n)) return opencodePlanLabel(n)
  if (n === 'pro_5x_renew') return 'Pro 5x 续费'
  if (n === 'pro_20x_renew' || n.includes('renew')) return 'Pro 20x 续费'
  if (n.includes('promax') || n === 'pro_50x') return 'Pro 50x'
  if (n.includes('prolite') || n.includes('5x') || n === 'pro_5x') return 'Pro 5x'
  if (n.includes('20x') || n === 'pro_20x' || n === 'pro' || n === 'chatgptpro' || n.includes('pro')) return 'Pro 20x'
  // plus_half 必须排在通用 'plus' 之前,否则半价档显示成普通「Plus」看不出。交付的仍是 Plus(planSatisfied 按 plus 秩)。
  if (n === 'plus_half' || n.includes('plus_half') || n.includes('plus 半价')) return 'Plus 半价'
  if (n.includes('plus')) return 'Plus'
  if (n.includes('team')) return 'Team'
  if (!n || n === 'free') return '免费版'
  return value
}

/** 套餐所属产品的展示名（用于兑换成功提示等）；无法识别或空串返回 ''，前端回落中性提示，不误报 ChatGPT。 */
export function productDisplayName(plan: string): string {
  const n = String(plan || '').trim().toLowerCase()
  if (!n) return ''
  if (isXPremiumPlan(n) || n.startsWith('x_')) return 'X'
  if (isGrokPlan(n) || n.startsWith('grok_')) return 'Grok'
  if (isGeminiPlan(n) || n.startsWith('gemini_')) return 'Gemini'
  if (isClaudePlan(n) || n.startsWith('claude_')) return 'Claude'
  if (isDevinPlan(n) || n.startsWith('devin_')) return 'Devin'
  if (isNousPlan(n) || n.startsWith('nous_')) return 'Hermes'
  if (isOpencodePlan(n) || n.startsWith('opencode_')) return 'opencode'
  if (
    n === 'go' || n.includes('chatgpt') || n.startsWith('codex_') ||
    n === 'plus' || n === 'plus_half' || n.includes('plus_half') || n.includes('plus') ||
    n === 'pro' || n === 'pro_5x' || n === 'pro_20x' || n === 'pro_50x' ||
    n === 'pro_5x_renew' || n === 'pro_20x_renew' ||
    n.includes('prolite') || n.includes('promax') || n.includes('5x') || n.includes('20x') || n.includes('50x') ||
    n.includes('team')
  ) {
    return 'ChatGPT'
  }
  return ''
}

/**
 * 账号当前套餐是否已满足所购档（已满足 → 不必再买，兑换前拦下）。
 *
 * 绑卡档恒 false：它不改变账号套餐，只换一张续费卡，永远存在「要买」的理由。
 */
export function planSatisfied(currentPlan: string, requestedPlan: string, planFlow?: string): boolean {
  const current = String(currentPlan || '').trim().toLowerCase()
  const req = String(requestedPlan || '').trim().toLowerCase()
  if (isXPremiumPlan(req)) return current.startsWith('x_') && current !== 'x_free'
  // Grok 四档（Plus / Premium / Super / Ultra）与月/年付是并列商品，不存在「更高档已满足」，只认完全相同。
  if (isGrokPlan(req)) return !!current && grokBarePlan(current) === grokBarePlan(req)
  // Gemini 三档并列(Plus/Pro/Ultra),不存在「更高档已满足」,只认完全相同。
  if (isGeminiPlan(req)) return !!current && geminiBarePlan(current) === geminiBarePlan(req)
  // Claude 是一条升级链(Free < Pro < Max 5x < Max 20x)：已有更高档就是买重了。认不出当前档时不拦（交卡台 blocking_reason 判）。
  if (isClaudePlan(req)) {
    const rank: Record<string, number> = { free: 0, pro: 1, max_5x: 2, max_20x: 3 }
    const c = rank[claudeBarePlan(current)], r = rank[claudeBarePlan(req)]
    return c !== undefined && r !== undefined && c >= r
  }
  // Devin / Hermes / opencode 各档并列，只认完全相同（与卡台 PlanSatisfied 同口径）。
  if (isDevinPlan(req)) return !!current && devinBarePlan(current) === devinBarePlan(req)
  if (isNousPlan(req)) return !!current && nousBarePlan(current) === nousBarePlan(req)
  if (isOpencodePlan(req)) return !!current && opencodeBarePlan(current) === opencodeBarePlan(req)
  if (current.startsWith('x_')) return false
  if (isCardAttachPlan(req, planFlow)) return false
  const currentRank =
    current.includes('promax') || current === 'pro_50x' ? 4 : current.includes('prolite') || current.includes('5x') || current === 'pro_5x'
      ? 2
      : current.includes('pro')
        ? 3
        : current.includes('plus')
          ? 1
          : 0
  const requestedRank =
    req === 'pro_50x' || req.includes('promax') ? 4 : req === 'pro_20x' || req === 'pro' || req.includes('20x')
      ? 3
      : req === 'pro_5x' || req.includes('5x')
        ? 2
        : req === 'plus' || req.includes('plus')
          ? 1
          : 99
  return currentRank >= requestedRank
}
