package cardplatform

import "strings"

// directProducts 本站支持发码/兑换的直冲产品线（与卡台 DirectProductKeys 对齐的子集）。
// 卡台 /gpt-direct/plans?product=<未知> 会 400，所以只放本站真接好兑换流程的产品。
var directProducts = map[string]bool{
	"gpt": true, "x": true, "grok": true, "claude": true, "gemini": true, "devin": true, "nous": true,
}

// IsDirectProduct 是否本站支持的产品线键。
func IsDirectProduct(product string) bool {
	return directProducts[strings.ToLower(strings.TrimSpace(product))]
}

// Devin 档位：卡台注册表裸键 pro_monthly / max_monthly，ACC 定价表与发码带 devin_ 前缀
// （devin_pro_monthly…，卡台 devinProduct.ACCPlanKey）。本站界面与码上用裸键，发码一律带前缀，
// 让卡台 directProductKeyForPlan 直接按前缀定位到 Devin，不靠裸键反查。
var devinBarePlans = map[string]bool{"pro_monthly": true, "max_monthly": true}

// IsDevinPlan 识别 Devin 档位：带 devin_ 前缀，或裸键命中已知档位。
func IsDevinPlan(plan string) bool {
	return devinBarePlans[DevinBarePlan(plan)]
}

// DevinBarePlan 去掉 devin_ 前缀的裸档位。
func DevinBarePlan(plan string) string {
	return strings.TrimPrefix(strings.ToLower(strings.TrimSpace(plan)), "devin_")
}

// DevinIssuePlan 发给卡台的发码档位：显式带 devin_ 前缀。卡台落库时会去掉前缀。
func DevinIssuePlan(plan string) string { return "devin_" + DevinBarePlan(plan) }

// Nous / Hermes 档位：裸键 hermes_plus / hermes_super / hermes_ultra，ACC 与发码带 nous_ 前缀
// （nous_hermes_ultra…，卡台 nousProduct.ACCPlanKey）。Hermes 恒价 USD，兑换固定 US。
var nousBarePlans = map[string]bool{"hermes_plus": true, "hermes_super": true, "hermes_ultra": true}

// IsNousPlan 识别 Nous 档位：带 nous_ 前缀，或裸键 hermes_*。
func IsNousPlan(plan string) bool {
	return nousBarePlans[NousBarePlan(plan)]
}

// NousBarePlan 去掉 nous_ 前缀的裸档位。
func NousBarePlan(plan string) string {
	return strings.TrimPrefix(strings.ToLower(strings.TrimSpace(plan)), "nous_")
}

// NousIssuePlan 发给卡台的发码档位：显式带 nous_ 前缀。
func NousIssuePlan(plan string) string { return "nous_" + NousBarePlan(plan) }
