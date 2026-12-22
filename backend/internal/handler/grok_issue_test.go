package handler

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/tuzi/cdk-recharge-system/internal/db"
)

// Grok 发码：拉 Grok 档位表、对卡台显式发 grok_ 前缀档位、地区固定 US。
func TestGrokIssueUsesGrokCatalogueAndPrefixedPlan(t *testing.T) {
	c, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	c.SetMaxOpenConns(1)
	old := db.DB
	db.DB = c
	t.Cleanup(func() { db.DB = old; c.Close() })
	for _, q := range []string{`CREATE TABLE site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at DATETIME)`, `CREATE TABLE cardplatform_cdk_codes(upstream_id INTEGER,code TEXT UNIQUE NOT NULL,code_prefix TEXT,plan TEXT,fee_amount_minor INTEGER,status TEXT,payment_country TEXT,created_at DATETIME)`} {
		if _, err = c.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	issued := 0
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/openapi/v1/gpt-direct/plans":
			if r.URL.Query().Get("product") != "grok" {
				t.Error("Grok issue fetched another catalogue")
			}
			w.Write([]byte(`{"code":0,"data":{"version":1,"plans":{"grok_premium_monthly":{"enabled":true,"currency":"USD"}},"registry":[{"key":"premium_monthly","label":"Grok Premium 月付"}]}}`))
		case "/openapi/v1/gpt-direct/cdks":
			var b map[string]any
			if err := json.NewDecoder(r.Body).Decode(&b); err != nil {
				t.Error(err)
			}
			if b["plan"] != "grok_premium_monthly" || b["payment_country"] != "US" {
				t.Errorf("wrong Grok issue parameters %v", b)
			}
			issued++
			w.Write([]byte(`{"code":0,"data":{"requested":1,"issued":[{"id":1,"code":"ZC-FAKE-TEST-GROK-CODE","plan":"premium_monthly","payment_country":"US"}]}}`))
		default:
			t.Errorf("unexpected endpoint %s", r.URL.Path)
			w.WriteHeader(404)
		}
	}))
	defer s.Close()
	if e := db.SetSetting("card_api_base", s.URL); e != nil {
		t.Fatal(e)
	}
	if e := db.SetSetting("card_api_key", "fixture-key"); e != nil {
		t.Fatal(e)
	}
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.POST("/issue", CardPlatformIssueCDKs)
	for _, body := range []string{
		`{"plan":"premium_monthly","product":"grok","count":1,"funding_confirmed":true,"payment_country":"PH"}`,
		`{"plan":"grok_premium_monthly","count":1,"funding_confirmed":true}`, // 老前端不传 product：按带前缀的档位推断
		`{"plan":"grok_monthly","count":1,"funding_confirmed":true}`,         // 改名前的旧键：换成 premium_monthly
	} {
		req := httptest.NewRequest("POST", "/issue", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != 200 {
			t.Fatalf("Grok issue failed %d %s", w.Code, w.Body.String())
		}
	}
	if issued != 3 {
		t.Fatalf("issued %d", issued)
	}
}

func TestIssueProductKeepsGPTDefault(t *testing.T) {
	cases := map[[2]string]string{
		{"", "plus"}: "gpt", {"", "pro_20x_renew"}: "gpt", {"", "basic_monthly"}: "x",
		{"", "heavy_yearly"}: "grok", {"gpt", "plus"}: "gpt", {"bogus", "plus"}: "gpt",
		// 裸 premium_* 同时是 X 和 Grok 的键：没有 product 时归 X；带 grok_ 前缀才是 Grok
		{"", "premium_monthly"}: "x", {"", "grok_premium_monthly"}: "grok", {"", "super_monthly"}: "grok",
		{"grok", "premium_monthly"}: "grok",
	}
	for in, want := range cases {
		if got := issueProduct(in[0], in[1]); got != want {
			t.Fatalf("issueProduct(%q,%q)=%s want %s", in[0], in[1], got, want)
		}
	}
}

// Devin / Nous 发码：拉各自档位表、发 devin_/nous_ 前缀档位；Nous 地区钉 US，Devin 用操作者选的区。
func TestDevinNousIssuePrefixesAndRegions(t *testing.T) {
	c, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	c.SetMaxOpenConns(1)
	old := db.DB
	db.DB = c
	t.Cleanup(func() { db.DB = old; c.Close() })
	for _, q := range []string{`CREATE TABLE site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at DATETIME)`, `CREATE TABLE cardplatform_cdk_codes(upstream_id INTEGER,code TEXT UNIQUE NOT NULL,code_prefix TEXT,plan TEXT,fee_amount_minor INTEGER,status TEXT,payment_country TEXT,created_at DATETIME)`} {
		if _, err = c.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	var gotIssue []map[string]any
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/openapi/v1/gpt-direct/plans":
			switch r.URL.Query().Get("product") {
			case "devin":
				w.Write([]byte(`{"code":0,"data":{"version":1,"plans":{"devin_pro_monthly":{"enabled":true,"currency":"USD"}},"registry":[{"key":"pro_monthly"}]}}`))
			case "nous":
				w.Write([]byte(`{"code":0,"data":{"version":1,"plans":{"nous_hermes_ultra":{"enabled":true,"currency":"USD"}},"registry":[{"key":"hermes_ultra"}]}}`))
			case "opencode":
				w.Write([]byte(`{"code":0,"data":{"version":1,"plans":{"opencode_go":{"enabled":true,"currency":"USD"},"opencode_go_plus_yr":{"enabled":true,"currency":"USD"}},"registry":[{"key":"go"},{"key":"go_plus_yr"}]}}`))
			default:
				t.Errorf("unexpected catalogue %s", r.URL.RawQuery)
			}
		case "/openapi/v1/gpt-direct/cdks":
			var b map[string]any
			if err := json.NewDecoder(r.Body).Decode(&b); err != nil {
				t.Error(err)
			}
			gotIssue = append(gotIssue, b)
			n := len(gotIssue)
			w.Write([]byte(`{"code":0,"data":{"requested":1,"issued":[{"id":` + string(rune('0'+n)) + `,"code":"ZC-FAKE-TEST-CODE-` + string(rune('A'+n)) + `","plan":"x"}]}}`))
		default:
			t.Errorf("unexpected endpoint %s", r.URL.Path)
			w.WriteHeader(404)
		}
	}))
	defer s.Close()
	if e := db.SetSetting("card_api_base", s.URL); e != nil {
		t.Fatal(e)
	}
	if e := db.SetSetting("card_api_key", "fixture-key"); e != nil {
		t.Fatal(e)
	}
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.POST("/issue", CardPlatformIssueCDKs)
	for _, body := range []string{
		`{"plan":"pro_monthly","product":"devin","count":1,"funding_confirmed":true,"payment_country":"JP"}`,
		`{"plan":"hermes_ultra","product":"nous","count":1,"funding_confirmed":true,"payment_country":"PH"}`,
		`{"plan":"nous_hermes_ultra","count":1,"funding_confirmed":true}`, // 不传 product：按前缀推断
		`{"plan":"go","product":"opencode","count":1,"funding_confirmed":true,"payment_country":"PH"}`,
		`{"plan":"opencode_go_plus_yr","count":1,"funding_confirmed":true}`, // 不传 product：按 opencode_ 前缀推断
	} {
		req := httptest.NewRequest("POST", "/issue", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != 200 {
			t.Fatalf("issue failed %d %s", w.Code, w.Body.String())
		}
	}
	want := [][2]string{{"devin_pro_monthly", "JP"}, {"nous_hermes_ultra", "US"}, {"nous_hermes_ultra", "US"},
		{"opencode_go", "US"}, {"opencode_go_plus_yr", "US"}}
	if len(gotIssue) != len(want) {
		t.Fatalf("issued %d", len(gotIssue))
	}
	for i, w := range want {
		if gotIssue[i]["plan"] != w[0] || gotIssue[i]["payment_country"] != w[1] {
			t.Fatalf("issue %d params %v want %v", i, gotIssue[i], w)
		}
	}
	for in, want := range map[[2]string]string{{"devin", "pro_monthly"}: "devin", {"", "devin_max_monthly"}: "devin",
		{"nous", "hermes_plus"}: "nous", {"", "hermes_super"}: "nous", {"", "ai_pro_yearly"}: "gemini",
		{"opencode", "go"}: "opencode", {"", "opencode_go_teams"}: "opencode", {"", "go"}: "gpt", {"", "go_plus"}: "gpt"} {
		if got := issueProduct(in[0], in[1]); got != want {
			t.Fatalf("issueProduct(%q,%q)=%s want %s", in[0], in[1], got, want)
		}
	}
}
