// 凭据式直冲产品（Grok / Gemini / Claude / Devin / Hermes / opencode）的公共判据，单笔兑换页与批量兑换页共用。
//
// 这些产品卡台都不产预检票：兑换时直接带登录态 credential（mode=session）。差别只在
//  ① 凭据长什么样（各自 lib/<product>.ts 的 xxxCredential，与卡台 ValidateCredential 同口径）；
//  ② 卡台 CDK 预检：都是只读查号、不产票；老卡台对 Gemini / Devin / Hermes 回 PREFLIGHT_UNSUPPORTED，
//     调用方当「跳过预检」处理（见 lib/gemini-login.ts preflightSkippable）。
import { isXPremiumPlan } from './x-premium'
import { grokCredential, isGrokCredential, isGrokPlan } from './grok'
import { geminiCredential, isGeminiPlan } from './gemini'
import { claudeCredential, isClaudeCredential, isClaudePlan } from './claude'
import { devinCredential, isDevinPlan } from './devin'
import { isNousPlan, nousCredential } from './nous'
import { isOpencodePlan, opencodeCredential } from './opencode'

export type CredProduct = 'grok' | 'gemini' | 'claude' | 'devin' | 'nous' | 'opencode'

/** 预览带 product 时给裸档位补的前缀（GPT 不补）。 */
export const PREFIXED_PRODUCTS = ['grok', 'gemini', 'x', 'claude', 'devin', 'nous', 'opencode']

/**
 * 码的目标档位（带产品前缀）。卡台预览回裸档位 + product；裸键跨产品会撞
 * （premium_monthly 是 X 也是 Grok；Claude 的 pro、Devin 的 pro_monthly 会被 GPT 判据误认），
 * 有 product 就补前缀再判。
 */
export function cdkTargetPlan(plan: unknown, product: unknown): string {
  const p = String(plan || '').trim().toLowerCase()
  const prod = String(product || '').trim().toLowerCase()
  if (p && PREFIXED_PRODUCTS.includes(prod) && !p.startsWith(prod + '_')) return prod + '_' + p
  return p
}

/** 目标档位属于哪个凭据式产品；GPT / X 返回 ''。 */
export function credProductForPlan(plan: string): CredProduct | '' {
  if (!plan || isXPremiumPlan(plan)) return ''
  if (isGrokPlan(plan)) return 'grok'
  if (isGeminiPlan(plan)) return 'gemini'
  if (isClaudePlan(plan)) return 'claude'
  if (isDevinPlan(plan)) return 'devin'
  if (isNousPlan(plan)) return 'nous'
  if (isOpencodePlan(plan)) return 'opencode'
  return ''
}

/**
 * 兑换前是否调卡台 CDK 预检（只读查号，不产票）。2026-12-03 起卡台对 Gemini/Devin/Hermes 也支持了；
 * 老卡台会回 PREFLIGHT_UNSUPPORTED、查号服务忙时回 PREFLIGHT_UNAVAILABLE——调用方按
 * preflightSkippable 当「查不了，照常兑换」，不拦。
 */
export function credNeedsPreflight(product: string): boolean {
  return product === 'grok' || product === 'claude' || product === 'gemini' || product === 'devin' || product === 'nous' || product === 'opencode'
}

const NORMALIZERS: Record<CredProduct, (raw: string) => string> = {
  grok: grokCredential, gemini: geminiCredential, claude: claudeCredential, devin: devinCredential, nous: nousCredential, opencode: opencodeCredential,
}

/** 按产品规范化用户填的凭据，无效返回 ''。 */
export function normalizeCredential(product: CredProduct, raw: string): string {
  return NORMALIZERS[product](raw)
}

/**
 * 导入/扫描时判断一个单元格像不像「凭据式产品」的登录态（不知道码的产品，只看形状）。
 *
 * ★邮箱----密码 默认不算★：内容扫描时它和 GPT 表里的「邮箱密码」列长得一样，会把那一列误认成凭据列。
 * 只有调用方已确定这是凭据列（表头写明 session/凭据，或逐行凭据列表）时才放行（allowAccountLogin）。
 */
export function looksLikeDirectCredential(raw: string, allowAccountLogin = false): boolean {
  const s = String(raw || '').trim()
  if (!s) return false
  if (isGrokCredential(s) || isClaudeCredential(s)) return true
  if (s.includes('auth1_') || s.includes('nas-session') || s.includes('__Host-console_session') || s.startsWith('1//')) return true
  if (/(?:^|[;\s"])(?:__Secure-1PSID|SAPISID)["=]/.test(s)) return !!geminiCredential(s)
  if (!allowAccountLogin) return false
  return !!(geminiCredential(s) || devinCredential(s) || nousCredential(s))
}

/** 凭据里能直接看出的账号邮箱（邮箱----… 或 JSON 里的 email），看不出返回 ''。 */
export function credentialEmail(raw: string): string {
  const s = String(raw || '').trim()
  const m = /^([^\s@]+@[^\s@]+?)----/.exec(s)
  if (m) return m[1]
  if (s.startsWith('{')) {
    try {
      const v: any = JSON.parse(s)
      return String(v?.email || '').trim()
    } catch {
      return ''
    }
  }
  return ''
}

/**
 * 逐行凭据列表（批量兑换「凭据列表」输入框 / .txt）：
 *  - 每条凭据占一行，**整行原样就是凭据，不按 ---- 拆**——所以 Gemini 的 邮箱----密码----TOTP、
 *    Hermes 的 邮箱----接邮件链接、Devin 的 邮箱----密码 都不会被拆成几段；
 *  - 以 { 或 [ 开头的 JSON（cookie JSON / Session JSON）可以跨多行，括号配平（忽略字符串内的括号）为止算一条；
 *  - 空行、# 开头的注释行跳过。
 * 第 N 条凭据配对第 N 张有效卡密。
 */
export function parseCredentialLines(text: string): string[] {
  const out: string[] = []
  const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/)
  let buf: string[] = []
  let depth = 0
  let inStr = false
  let esc = false
  const scan = (line: string) => {
    for (const ch of line) {
      if (inStr) {
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inStr = false
        continue
      }
      if (ch === '"') inStr = true
      else if (ch === '{' || ch === '[') depth++
      else if (ch === '}' || ch === ']') depth--
    }
  }
  for (const line of lines) {
    const t = line.trim()
    if (buf.length) {
      buf.push(line)
      scan(line)
      if (depth <= 0 && !inStr) {
        out.push(buf.join('\n').trim())
        buf = []
      }
      continue
    }
    if (!t || t.startsWith('#')) continue
    if (t.startsWith('{') || t.startsWith('[')) {
      depth = 0
      inStr = false
      esc = false
      buf = [line]
      scan(line)
      if (depth <= 0 && !inStr) {
        out.push(t)
        buf = []
      }
      continue
    }
    out.push(t)
  }
  if (buf.length) out.push(buf.join('\n').trim()) // 未配平的残段原样交给校验报错
  return out
}
