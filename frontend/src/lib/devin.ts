// Devin（app.devin.ai 订阅）：档位识别 + 凭据规范化。
//
// 卡台注册表裸键 pro_monthly / max_monthly，码上也是裸键；发码与 ACC 带 devin_ 前缀。
// 兑换页按预览的 product=devin 补成 devin_<plan> 再判（裸 pro_monthly 不足以认产品）。
//
// 凭据（与卡台 devinProduct.ValidateCredential 同口径）：auth1_ 访问令牌（可附整条 web cookie），
// 或账号「邮箱----密码」/ {email,password}（ACC 侧自动登录换令牌）。
// ★Devin 不产预检票、卡台 CDK 预检直接回 PREFLIGHT_UNSUPPORTED★：兑换页跳过预检，兑换时直接带凭据。

const DEVIN_PLAN = /^devin_[a-z0-9_]+$/

export function isDevinPlan(value: string): boolean {
  return DEVIN_PLAN.test(String(value || '').trim().toLowerCase())
}

export function devinBarePlan(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/^devin_/, '')
}

const TIER_LABEL: Record<string, string> = { pro: 'Pro', max: 'Max', core: 'Core', team: 'Team' }

export function devinPlanLabel(value: string): string {
  const m = devinBarePlan(value).match(/^([a-z]+)_(monthly|yearly)$/)
  if (!m) return value
  return `Devin ${TIER_LABEL[m[1]] || m[1]} / ${m[2] === 'yearly' ? '年' : '月'}`
}

function looksLikeAccountPassword(s: string): boolean {
  if (s.startsWith('{')) {
    try {
      const v: any = JSON.parse(s)
      return String(v?.email || '').includes('@') && !!String(v?.password || '').trim()
    } catch {
      return false
    }
  }
  return !/[\r\n]/.test(s) && /^[^\s@]+@[^\s@]+----\S.*/.test(s)
}

/** Devin 凭据形状校验：含 auth1_ 令牌，或账号密码。 */
export function isDevinCredential(raw: string): boolean {
  const s = String(raw || '').trim()
  if (!s || s.length > 32 * 1024 || s.includes('\0')) return false
  if (/sessionKey=sk-ant/i.test(s)) return false
  return s.includes('auth1_') || looksLikeAccountPassword(s)
}

export function devinCredential(raw: string): string {
  const s = String(raw || '').trim()
  return isDevinCredential(s) ? s : ''
}
