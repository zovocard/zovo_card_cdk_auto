// Nous / Hermes（portal.nousresearch.com 订阅）：档位识别 + 凭据规范化。
//
// 卡台注册表裸键 hermes_plus / hermes_super / hermes_ultra；发码与 ACC 带 nous_ 前缀。
// 恒价 USD、固定美国结账区。
//
// 凭据（与卡台 nousProduct.ValidateCredential 同口径）：含 nas-session 的 cookie 会话（字符串/JSON），
// 或账号登录「邮箱----接邮件链接(http/https)」/ {email, mailUrl}（ACC 侧接码登录换 cookie）。
// ★Hermes 不产预检票、卡台 CDK 预检直接回 PREFLIGHT_UNSUPPORTED★：兑换页跳过预检，兑换时直接带凭据。

const NOUS_PLAN = /^(?:nous_)?hermes_[a-z0-9_]+$/

export function isNousPlan(value: string): boolean {
  return NOUS_PLAN.test(String(value || '').trim().toLowerCase())
}

export function nousBarePlan(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/^nous_/, '')
}

export function nousPlanLabel(value: string): string {
  const m = nousBarePlan(value).match(/^hermes_([a-z0-9]+)$/)
  if (!m) return value
  return `Hermes ${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}`
}

/** Hermes 凭据形状校验：nas-session cookie / {cookie|session} JSON / 邮箱----接邮件链接 / {email, mailUrl}。 */
export function isNousCredential(raw: string): boolean {
  const s = String(raw || '').trim()
  if (!s || s.length > 32 * 1024 || s.includes('\0')) return false
  if (/sessionKey=sk-ant/i.test(s)) return false
  if (s.includes('nas-session')) return true
  if (s.startsWith('{')) {
    try {
      const v: any = JSON.parse(s)
      return String(v?.email || '').includes('@') && /^https?:\/\//i.test(String(v?.mailUrl || v?.mail_url || '').trim())
    } catch {
      return false
    }
  }
  return !/[\r\n]/.test(s) && /^[^\s@]+@[^\s@]+----https?:\/\//i.test(s)
}

export function nousCredential(raw: string): string {
  const s = String(raw || '').trim()
  return isNousCredential(s) ? s : ''
}
