package cardplatform

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func plansFixture(t *testing.T, product, body string) *PlansResponse {
	t.Helper()
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/openapi/v1/gpt-direct/plans" || r.URL.Query().Get("product") != product {
			t.Errorf("wrong product request %s", r.URL.String())
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(body))
	}))
	defer s.Close()
	plans, err := New(Config{SiteBase: s.URL, APIKey: "fixture-key"}).GetPlans(context.Background(), product)
	if err != nil {
		t.Fatal(err)
	}
	return plans
}

func sellableKeys(rows []SellablePlan) []string {
	out := make([]string, 0, len(rows))
	for _, r := range rows {
		out = append(out, r.Key)
	}
	return out
}

// 2026-12-03 客诉「部分订阅和 sku 无法创建 cdk」：GetPlans 没有 gemini 归并，
// 卡台定价表键 gemini_ai_pro_monthly 对不上注册表裸键 ai_pro_monthly → Gemini 一档都发不出。
func TestGeminiCatalogueMapsPrefixedPriceKeys(t *testing.T) {
	plans := plansFixture(t, "gemini", `{"code":0,"data":{"version":3,
		"payment_regions":[{"country":"US","currency":"USD"},{"country":"JP","currency":"USD"}],
		"plans":{"gemini_ai_plus_monthly":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":50},
			"gemini_ai_pro_monthly":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":100},
			"gemini_ai_pro_yearly":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":300},
			"gemini_ai_ultra_monthly":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":500},
			"gemini_ai_ultra_20tb_monthly":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":600}},
		"registry":[{"key":"ai_plus_monthly","sort_order":1,"purchasable":true},
			{"key":"ai_pro_monthly","sort_order":2,"purchasable":true},
			{"key":"ai_pro_yearly","sort_order":3,"purchasable":true},
			{"key":"ai_ultra_monthly","sort_order":4,"purchasable":true},
			{"key":"ai_ultra_20tb_monthly","sort_order":5,"purchasable":false}]}}`)
	rows := plans.SellablePlans()
	got := sellableKeys(rows)
	want := []string{"ai_plus_monthly", "ai_pro_monthly", "ai_pro_yearly", "ai_ultra_monthly"}
	if len(got) != len(want) {
		t.Fatalf("Gemini sellable %v want %v（ai_ultra_20tb_monthly 灰置不该出现）", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("Gemini sellable %v want %v", got, want)
		}
	}
	if rows[2].ServiceFeeUsdMinor != 300 {
		t.Fatalf("ai_pro_yearly fee %d", rows[2].ServiceFeeUsdMinor)
	}
	// Gemini 地区以卡台为准（US/JP），本站不改写。
	if len(plans.PaymentRegions) != 2 {
		t.Fatalf("Gemini regions %+v", plans.PaymentRegions)
	}
	for _, k := range append(want, "ai_ultra_20tb_monthly", "gemini_ai_pro_yearly") {
		if !IsGeminiPlan(k) {
			t.Fatalf("IsGeminiPlan(%s)", k)
		}
	}
	if GeminiIssuePlan("ai_ultra_20tb_monthly") != "gemini_ai_ultra_20tb_monthly" {
		t.Fatal("gemini issue prefix")
	}
}

func TestDevinCatalogueAndPlans(t *testing.T) {
	plans := plansFixture(t, "devin", `{"code":0,"data":{"version":1,
		"payment_regions":[{"country":"US","currency":"USD"},{"country":"JP","currency":"USD","settle_currency":"local"}],
		"plans":{"devin_pro_monthly":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":0},
			"devin_max_monthly":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":0},
			"plus":{"enabled":true}},
		"registry":[{"key":"pro_monthly","label":"Devin Pro 月付","sort_order":500,"purchasable":true},
			{"key":"max_monthly","label":"Devin Max 月付","sort_order":510}]}}`)
	got := sellableKeys(plans.SellablePlans())
	if len(got) != 2 || got[0] != "pro_monthly" || got[1] != "max_monthly" {
		t.Fatalf("Devin sellable %v", got)
	}
	if len(plans.PaymentRegions) != 2 {
		t.Fatalf("Devin regions come from cardplatform, got %+v", plans.PaymentRegions)
	}
	if !IsDevinPlan("pro_monthly") || !IsDevinPlan("devin_max_monthly") || IsDevinPlan("plus") || IsDevinPlan("ai_pro_monthly") {
		t.Fatal("IsDevinPlan")
	}
	if DevinIssuePlan("pro_monthly") != "devin_pro_monthly" || DevinIssuePlan("devin_max_monthly") != "devin_max_monthly" {
		t.Fatal("devin issue prefix")
	}
}

func TestNousCatalogueIsUSOnly(t *testing.T) {
	plans := plansFixture(t, "nous", `{"code":0,"data":{"version":1,
		"payment_regions":[{"country":"PH","currency":"PHP"},{"country":"US","currency":"USD"}],
		"plans":{"nous_hermes_plus":{"enabled":true,"currency":"USD"},
			"nous_hermes_super":{"enabled":false,"currency":"USD"},
			"nous_hermes_ultra":{"enabled":true,"currency":"USD","serviceFeeUsdMinor":200}},
		"registry":[{"key":"hermes_plus","sort_order":1},{"key":"hermes_super","sort_order":2},
			{"key":"hermes_ultra","sort_order":3,"purchasable":true}]}}`)
	got := sellableKeys(plans.SellablePlans())
	if len(got) != 2 || got[0] != "hermes_plus" || got[1] != "hermes_ultra" {
		t.Fatalf("Nous sellable %v", got)
	}
	if len(plans.PaymentRegions) != 1 || plans.PaymentRegions[0].Country != "US" {
		t.Fatalf("Nous must be US/USD only, got %+v", plans.PaymentRegions)
	}
	if !IsNousPlan("hermes_ultra") || !IsNousPlan("nous_hermes_plus") || IsNousPlan("ultra_monthly") {
		t.Fatal("IsNousPlan")
	}
	if NousIssuePlan("hermes_ultra") != "nous_hermes_ultra" {
		t.Fatal("nous issue prefix")
	}
}

// opencode：恒价 USD 只收美国单；裸 go 是 GPT Go，按键推断只认 opencode_ 前缀。
func TestOpencodeCatalogueIsUSOnly(t *testing.T) {
	plans := plansFixture(t, "opencode", `{"code":0,"data":{"version":1,
		"payment_regions":[{"country":"PH","currency":"PHP"},{"country":"US","currency":"USD"}],
		"plans":{"opencode_go":{"enabled":true,"currency":"USD"},
			"opencode_go_plus":{"enabled":true,"currency":"USD"},
			"opencode_go_teams":{"enabled":true,"currency":"USD"}},
		"registry":[{"key":"go","sort_order":1},{"key":"go_plus","sort_order":2,"purchasable":false},
			{"key":"go_teams","sort_order":3}]}}`)
	got := sellableKeys(plans.SellablePlans())
	if len(got) != 2 || got[0] != "go" || got[1] != "go_teams" {
		t.Fatalf("opencode sellable %v", got)
	}
	if len(plans.PaymentRegions) != 1 || plans.PaymentRegions[0].Country != "US" {
		t.Fatalf("opencode must be US/USD only, got %+v", plans.PaymentRegions)
	}
	if !IsOpencodePlan("opencode_go") || !IsOpencodePlan("opencode_go_plus_yr") || IsOpencodePlan("go") || IsOpencodePlan("opencode_plus") {
		t.Fatal("IsOpencodePlan")
	}
	if OpencodeIssuePlan("go_teams") != "opencode_go_teams" || OpencodeIssuePlan("opencode_go") != "opencode_go" {
		t.Fatal("opencode issue prefix")
	}
}

// 卡台 GPT 码购买历来不判灰置，所以 GPT 不按 purchasable 藏档；非 GPT 产品灰置档必须藏。
func TestSellablePlansPurchasableGate(t *testing.T) {
	f, tr := false, true
	reg := []PlanRegistryItem{{Key: "a", Purchasable: &f}, {Key: "b", Purchasable: &tr}, {Key: "c"}}
	plans := map[string]PlanInfo{"a": {Enabled: true}, "b": {Enabled: true}, "c": {Enabled: true}}
	claude := &PlansResponse{Product: "claude", Plans: plans, Registry: reg}
	if got := sellableKeys(claude.SellablePlans()); len(got) != 2 || got[0] != "b" || got[1] != "c" {
		t.Fatalf("non-GPT purchasable gate %v", got)
	}
	gpt := &PlansResponse{Product: "gpt", Plans: plans, Registry: reg}
	if got := sellableKeys(gpt.SellablePlans()); len(got) != 3 {
		t.Fatalf("GPT must not hide grayed plans %v", got)
	}
}

func TestGeminiCredentialShapes(t *testing.T) {
	for _, ok := range []string{"1//0abcdef", `{"refreshToken":"1//x"}`, `{"cookies":[{"name":"__Secure-1PSID","value":"x"}]}`,
		"SID=a; __Secure-1PSID=b", "me@gmail.com----pw", "me@gmail.com----pw----TOTPSECRET", `{"email":"a@b.c","password":"x"}`} {
		if !IsGeminiCredential(ok) {
			t.Fatalf("should accept %q", ok)
		}
	}
	for _, bad := range []string{"", "hello", "sk-ant-xxx", "----pw"} {
		if IsGeminiCredential(bad) {
			t.Fatalf("should reject %q", bad)
		}
	}
}
