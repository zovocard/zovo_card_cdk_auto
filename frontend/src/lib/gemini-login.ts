// Gemini 兑换的两种登录方式（与卡台网页面板同构）+ CDK 预检结果里的 Gemini 专属字段。
//
//  ① cookie：粘贴 Google cookie 导出插件导出的 JSON（本地按 geminiCredential 校验形状）；
//  ② login：填 Google 账号/密码/可选 TOTP，点「登录」由卡台在服务端登录换回 cookie（1-2 分钟），
//     换回的 cookie 当凭据用——卡台自己产出的东西，不再按本地形状规则二次拦截。
// 账号密码只在内存里转一手：不进 sessionStorage、不进日志。
import { geminiCredential } from './gemini'

export type GeminiMode = 'cookie' | 'login'

/** 当前模式下真正要提交的凭据；无效/未登录返回 ''。 */
export function geminiCredentialFor(mode: GeminiMode, raw: string): string {
  const s = String(raw || '').trim()
  if (mode === 'login') return s
  return geminiCredential(s)
}

/** 卡台 /cdk/gemini-login 成功响应里的 cookie（字符串或对象都收），拿不到返回 ''。 */
export function cookieFromLoginResponse(data: any): string {
  const cookie = data?.data?.cookie ?? data?.cookie
  if (typeof cookie === 'string') return cookie.trim()
  if (cookie && typeof cookie === 'object') return JSON.stringify(cookie)
  return ''
}

/**
 * 登录失败的提示：返回 i18n 键 + 卡台给的原文（有原文优先显示原文）。
 * status=0 表示网络中断/超时；404 = 卡台还没有这个接口（老版本）→ 账号密码登录暂不可用。
 */
export function geminiLoginError(status: number, data: any): { key: string; msg: string } {
  if (status === 429) return { key: 'gemini.loginRateLimited', msg: '' }
  if (status === 404) return { key: 'gemini.loginUnavailable', msg: '' }
  if (status === 0) return { key: 'gemini.loginTimeout', msg: '' }
  const code = String(data?.error_code || '').toUpperCase()
  const msg = String(data?.msg || data?.error || data?.message || '').trim()
  const key = code === 'GEMINI_LOGIN_UNAVAILABLE' ? 'gemini.loginUnavailable'
    : code === 'GEMINI_LOGIN_UNSUPPORTED' ? 'gemini.loginUnsupported'
      : code === 'GEMINI_LOGIN_INVALID' ? 'gemini.loginInvalid'
        : 'gemini.loginFailed'
  return { key, msg }
}

/**
 * 预检返回这两个错误码时「查不了，照常兑换」：
 * PREFLIGHT_UNSUPPORTED = 老卡台该产品没有 CDK 预检；PREFLIGHT_UNAVAILABLE = 查号服务暂时不可用。
 */
export function preflightSkippable(data: any): boolean {
  const code = String(data?.error_code || '').toUpperCase()
  return code === 'PREFLIGHT_UNSUPPORTED' || code === 'PREFLIGHT_UNAVAILABLE'
}

export interface GeminiPlanPrice {
  plan: string
  currency: string
  amount_micros: number
  period?: string
  intro_amount_micros?: number
  intro_cycles?: number
  usd_approx_cents?: number
  intro_usd_approx_cents?: number
}

export interface GeminiDetect {
  account_country?: string
  has_profile?: boolean
  profile_country?: string
}

/** 本码档位的实价（预检 gemini_prices 按裸档位；带 gemini_ 前缀也认）。 */
export function geminiPriceFor(prices: unknown, plan: string): GeminiPlanPrice | null {
  if (!Array.isArray(prices)) return null
  const bare = String(plan || '').trim().toLowerCase().replace(/^gemini_/, '')
  const hit = prices.find((p: any) => String(p?.plan || '').toLowerCase().replace(/^gemini_/, '') === bare)
  return hit && Number(hit.amount_micros) > 0 ? (hit as GeminiPlanPrice) : null
}

/** micros（本地币×1e6）→「CUR x.xx」；JPY 等零小数币种取整。 */
export function geminiMoney(currency: string, micros: number): string {
  const major = (Number(micros) || 0) / 1e6
  const zero = /^(JPY|KRW|VND|CLP|HUF|ISK)$/i.test(currency)
  return `${String(currency || '').toUpperCase()} ${major.toFixed(zero ? 0 : 2)}`
}

/** 展示用价格：首期优惠价（有则用）+ 常规价 + ≈USD 分。 */
export function geminiPriceView(gp: GeminiPlanPrice): { price: string; intro: string; usdCents: number; yearly: boolean } {
  const intro = gp.intro_amount_micros && gp.intro_amount_micros > 0 ? geminiMoney(gp.currency, gp.intro_amount_micros) : ''
  const usdCents = (intro && gp.intro_usd_approx_cents) ? gp.intro_usd_approx_cents : (gp.usd_approx_cents || 0)
  return { price: geminiMoney(gp.currency, gp.amount_micros), intro, usdCents, yearly: gp.period === 'P1Y' }
}
