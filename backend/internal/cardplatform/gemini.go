package cardplatform

import "strings"

// Gemini / Google One AI 档位：本站裸键 ai_plus_monthly / ai_pro_monthly / ai_ultra_monthly，
// ACC 定价表与派发带 gemini_ 前缀（gemini_ai_plus_monthly…）。发码一律带 gemini_ 前缀
// （GeminiIssuePlan），让卡台直接定位到 Gemini，不靠「遍历各产品档位表」反查。与 Claude 同构。
//
// 凭据（卡台 2026-12-01 起，geminiProduct.ValidateCredential）：① gck_exporter 导出的 Google
// cookie（JSON / 原始 cookie 串）② 账号密码 邮箱----密码[----TOTP] 或 {email,password}
// ③（遗留）refresh_token（1//…）或含 refreshToken 的 JSON。
// 裸键唯一，不与 GPT（plus/pro_20x…）、X、Grok、Claude 的键冲突。
var geminiBarePlans = map[string]bool{
	"ai_plus_monthly":       true,
	"ai_pro_monthly":        true,
	"ai_pro_yearly":         true,
	"ai_ultra_monthly":      true,
	"ai_ultra_20tb_monthly": true,
}

// IsGeminiPlan 识别 Gemini 档位：带 gemini_ 前缀，或裸键命中已知档位。
func IsGeminiPlan(plan string) bool {
	p := strings.ToLower(strings.TrimSpace(plan))
	if strings.HasPrefix(p, "gemini_") {
		return geminiBarePlans[strings.TrimPrefix(p, "gemini_")]
	}
	return geminiBarePlans[p]
}

// GeminiBarePlan 去掉 gemini_ 前缀的裸档位（本站界面与码上都用裸键）。
func GeminiBarePlan(plan string) string {
	return strings.TrimPrefix(strings.ToLower(strings.TrimSpace(plan)), "gemini_")
}

// GeminiIssuePlan 发给卡台的发码档位：显式带 gemini_ 前缀。卡台落库时会去掉前缀。
func GeminiIssuePlan(plan string) string {
	return "gemini_" + GeminiBarePlan(plan)
}

// IsGeminiCredential 粗判 Gemini 凭据形状（真伪交卡台/ACC 判）：Google 登录 cookie、
// 邮箱----密码、{email,password}、refresh_token（1//…）或含 refreshToken 的 JSON。
func IsGeminiCredential(cred string) bool {
	s := strings.TrimSpace(cred)
	if s == "" {
		return false
	}
	if strings.HasPrefix(s, "1//") || strings.Contains(s, "refreshToken") || strings.Contains(s, "refresh_token") {
		return true
	}
	for _, name := range []string{"__Secure-1PSID", "__Secure-3PSID", "SAPISID", "APISID", `"SID"`} {
		if strings.Contains(s, name) {
			return true
		}
	}
	if strings.HasPrefix(s, "{") {
		return strings.Contains(s, `"email"`) && strings.Contains(s, `"password"`)
	}
	i := strings.Index(s, "----")
	return i > 0 && strings.Contains(s[:i], "@") && strings.TrimSpace(s[i+4:]) != ""
}
