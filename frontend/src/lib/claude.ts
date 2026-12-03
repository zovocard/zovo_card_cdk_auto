// Claude（claude.ai 订阅）：档位识别 + 凭据规范化。
//
// 卡台注册表裸键 pro / max_5x / max_20x，码上裸键；兑换页按预览的 product=claude 补成 claude_<plan>
// 再判（裸 pro 会被 GPT 的档位名判据误认成 Pro 20x）。
// 凭据 = sessionKey（sk-ant-… 或 sessionKey=sk-ant-…），与卡台 claudeProduct.ValidateCredential 同口径。
// ★Claude 不产预检票★：卡台 CDK 预检对 Claude 只读查号（ClaudeDirectPreflight），兑换时直接带凭据。

const CLAUDE_PLAN = /^claude_[a-z0-9_]+$/

export function isClaudePlan(value: string): boolean {
  return CLAUDE_PLAN.test(String(value || '').trim().toLowerCase())
}

export function claudeBarePlan(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/^claude_/, '')
}

const LABEL: Record<string, string> = { pro: 'Claude Pro', max_5x: 'Claude Max 5x', max_20x: 'Claude Max 20x', free: 'Claude Free' }

export function claudePlanLabel(value: string): string {
  const bare = claudeBarePlan(value)
  return LABEL[bare] || value
}

export function isClaudeCredential(raw: string): boolean {
  const s = String(raw || '').trim()
  if (!s || s.length > 8192 || /[\r\n\0]/.test(s)) return false
  const low = s.toLowerCase()
  return low.startsWith('sk-ant') || low.includes('sessionkey=sk-ant')
}

export function claudeCredential(raw: string): string {
  const s = String(raw || '').trim()
  return isClaudeCredential(s) ? s : ''
}
