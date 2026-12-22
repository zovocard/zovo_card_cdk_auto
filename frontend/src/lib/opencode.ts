// opencode.ai（Go / Go Plus / Go Teams 订阅）：档位识别 + 凭据规范化。
//
// 卡台注册表裸键 go / go_3mo / go_6mo / go_yr / go_plus(_3mo/_6mo/_yr) / go_teams；发码与 ACC 带 opencode_ 前缀。
// ★裸 go 是 GPT Go★：只认带 opencode_ 前缀的键，兑换页按预览的 product=opencode 补前缀再判（见 cred-product cdkTargetPlan）。
// 恒价 USD、固定美国结账。
//
// 凭据（与卡台 opencodeProduct.ValidateCredential 同口径）：含 __Host-console_session=st_… 的登录 Cookie、
// {cookie|session} JSON、Cookie 导出数组 [{name,value}]，或裸 st_ 令牌。没有账号密码登录。

const OPENCODE_PLAN = /^opencode_go(?:_plus)?(?:_3mo|_6mo|_yr)?$|^opencode_go_teams$/

export function isOpencodePlan(value: string): boolean {
  return OPENCODE_PLAN.test(String(value || '').trim().toLowerCase())
}

export function opencodeBarePlan(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/^opencode_/, '')
}

const TERM_LABEL: Record<string, string> = { '': '月付', _3mo: '季付', _6mo: '半年付', _yr: '年付' }

export function opencodePlanLabel(value: string): string {
  const bare = opencodeBarePlan(value)
  if (bare === 'go_teams') return 'opencode Go Teams'
  const m = bare.match(/^go(_plus)?(_3mo|_6mo|_yr)?$/)
  if (!m) return value
  return `opencode Go${m[1] ? ' Plus' : ''} / ${TERM_LABEL[m[2] || '']}`
}

const SESSION_COOKIE = '__Host-console_session'

// 与卡台 opencodeBareTokenRe 同一条规则：st_ 后至少 16 位 [A-Za-z0-9._-]。
function looksLikeBareToken(s: string): boolean {
  return /^st_[A-Za-z0-9._-]{16,}$/.test(String(s || '').trim())
}

function looksLikeCookieJSON(s: string): boolean {
  if (!s.startsWith('{') && !s.startsWith('[')) return false
  try {
    const v: any = JSON.parse(s)
    if (Array.isArray(v)) return v.some(c => c?.name === SESSION_COOKIE && String(c?.value || '').startsWith('st_'))
    const cookie = String(v?.cookie || ''), session = String(v?.session || '')
    return cookie.includes(SESSION_COOKIE) || session.includes(SESSION_COOKIE) || looksLikeBareToken(cookie) || looksLikeBareToken(session)
  } catch {
    return false
  }
}

/** opencode 凭据形状校验：含 __Host-console_session 的 Cookie / {cookie|session} JSON / Cookie 导出数组 / 裸 st_ 令牌。 */
export function isOpencodeCredential(raw: string): boolean {
  const s = String(raw || '').trim()
  if (!s || s.length > 32 * 1024 || s.includes('\0')) return false
  if (/sessionKey=sk-ant/i.test(s)) return false
  return s.includes(SESSION_COOKIE) || looksLikeBareToken(s) || looksLikeCookieJSON(s)
}

export function opencodeCredential(raw: string): string {
  const s = String(raw || '').trim()
  return isOpencodeCredential(s) ? s : ''
}
