// Gemini / Google One：档位识别 + 凭据规范化。
//
// 裸档位 ai_plus_monthly / ai_pro_monthly / ai_pro_yearly / ai_ultra_monthly / ai_ultra_20tb_monthly
// （本站界面与码上用裸键）；带 gemini_ 前缀时同样认（卡台/ACC 定价表带前缀）。
//
// 凭据（与卡台 geminiProduct.ValidateCredential 同口径，2026-12-01 起）三选一：
//  ① cookie：gck_exporter 扩展导出的 JSON（{cookies:[…]} 或裸数组，含 Google 登录 cookie），或原始 cookie 串；
//  ② 账号密码：邮箱----密码[----TOTP]，或 {email,password}；
//  ③（遗留）Google refresh_token（1//…）或含 refreshToken 的 JSON。

const GEMINI_PLAN = /^(?:gemini_)?ai_(?:plus|pro|ultra)(?:_20tb)?_(?:monthly|yearly)$/

export function isGeminiPlan(value: string): boolean {
  return GEMINI_PLAN.test(String(value || '').trim().toLowerCase())
}

/** 裸档位（去掉 gemini_ 前缀），用于和预检回来的 currentPlan 比对。 */
export function geminiBarePlan(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/^gemini_/, '')
}

const TIER_LABEL: Record<string, string> = { plus: 'Plus', pro: 'Pro', ultra: 'Ultra' }

export function geminiPlanLabel(value: string): string {
  const m = geminiBarePlan(value).match(/^ai_(plus|pro|ultra)(_20tb)?_(monthly|yearly)$/)
  if (!m) return value
  return `Google AI ${TIER_LABEL[m[1]]}${m[2] ? ' 20TB' : ''} / ${m[3] === 'yearly' ? '年' : '月'}`
}

const GOOGLE_AUTH_COOKIE = /^(SID|SAPISID|APISID|__Secure-[13]PSID|__Secure-1PAPISID)$/
const MAX_LEN = 256 * 1024 // cookie bundle 可能有几十条，卡台放宽到 256KB

function hasGoogleCookie(arr: unknown): boolean {
  return Array.isArray(arr) && arr.some((c: any) => GOOGLE_AUTH_COOKIE.test(String(c?.name || '').trim()))
}

/** Gemini 凭据形状校验（真伪交卡台/ACC 判）。 */
export function isGeminiCredential(raw: string): boolean {
  const s = String(raw || '').trim()
  if (!s || s.length > MAX_LEN || s.includes('\0')) return false
  if (/sessionKey=sk-ant/i.test(s)) return false
  if (s.startsWith('1//')) return true
  if (s.startsWith('{') || s.startsWith('[')) {
    try {
      const v: any = JSON.parse(s)
      if (hasGoogleCookie(v) || hasGoogleCookie(v?.cookies)) return true
      if (String(v?.refreshToken || v?.refresh_token || '').trim()) return true
      return String(v?.email || '').includes('@') && !!String(v?.password || '').trim()
    } catch {
      return false
    }
  }
  // 原始 cookie 串：含 Google 登录 cookie 即可
  if (/(?:^|[;\s])(?:__Secure-1PSID|SAPISID)=/.test(s)) return true
  // 账号密码：邮箱----密码[----TOTP]（单行）
  return !/[\r\n]/.test(s) && /^[^\s@]+@[^\s@]+----\S.*/.test(s)
}

/** 规范化用户粘贴的 Gemini 凭据（去首尾空白），无效返回 ''。 */
export function geminiCredential(raw: string): string {
  const s = String(raw || '').trim()
  return isGeminiCredential(s) ? s : ''
}
