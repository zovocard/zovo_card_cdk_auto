package handler

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/tuzi/cdk-recharge-system/internal/db"
)

func TestGeminiLoginRateLimitPerIP(t *testing.T) {
	now := time.Now()
	for i := 0; i < geminiLoginRateMax; i++ {
		if !geminiLoginRateAllow("10.0.0.1-test", now) {
			t.Fatalf("hit %d should pass", i)
		}
	}
	if geminiLoginRateAllow("10.0.0.1-test", now) {
		t.Fatal("7th hit in window must be limited")
	}
	if !geminiLoginRateAllow("10.0.0.2-test", now) {
		t.Fatal("other IP must not be affected")
	}
	if !geminiLoginRateAllow("10.0.0.1-test", now.Add(geminiLoginRateWindow+time.Second)) {
		t.Fatal("window should expire")
	}
}

// 透传卡台 /api/v1/cdk/gemini-login：带上兑换设备头，原样回传 cookie / 错误码。
func TestPublicCDKGeminiLoginProxies(t *testing.T) {
	c, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	c.SetMaxOpenConns(1)
	old := db.DB
	db.DB = c
	t.Cleanup(func() { db.DB = old; c.Close() })
	if _, err = c.Exec(`CREATE TABLE site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at DATETIME)`); err != nil {
		t.Fatal(err)
	}
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/cdk/gemini-login" || r.Header.Get("X-Redemption-Device") != "dev-1" {
			t.Errorf("bad upstream call %s device=%q", r.URL.Path, r.Header.Get("X-Redemption-Device"))
		}
		var b map[string]string
		_ = json.NewDecoder(r.Body).Decode(&b)
		w.Header().Set("Content-Type", "application/json")
		if b["password"] != "right" || b["totp"] != "123" || b["redemption_token"] != "rt" {
			w.WriteHeader(400)
			w.Write([]byte(`{"code":400,"error_code":"GEMINI_LOGIN_FAILED","msg":"账号或密码错误"}`))
			return
		}
		w.Write([]byte(`{"code":0,"msg":"ok","data":{"cookie":"{\"cookies\":[]}"}}`))
	}))
	defer s.Close()
	if e := db.SetSetting("card_api_base", s.URL); e != nil {
		t.Fatal(e)
	}
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.POST("/login", PublicCDKGeminiLogin)
	call := func(body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest("POST", "/login", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Redemption-Device", "dev-1")
		req.RemoteAddr = "192.0.2.77:1234"
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w
	}
	if w := call(`{"redemption_token":"rt","email":"a@b.com","password":"right","totp":" 123 "}`); w.Code != 200 || !strings.Contains(w.Body.String(), "cookies") {
		t.Fatalf("success proxy %d %s", w.Code, w.Body.String())
	}
	if w := call(`{"redemption_token":"rt","email":"a@b.com","password":"wrong"}`); w.Code != 400 || !strings.Contains(w.Body.String(), "GEMINI_LOGIN_FAILED") {
		t.Fatalf("failure proxy %d %s", w.Code, w.Body.String())
	}
	if w := call(`{"redemption_token":"rt","email":"nope","password":"x"}`); w.Code != 400 || !strings.Contains(w.Body.String(), "GEMINI_LOGIN_INVALID") {
		t.Fatalf("local validation %d %s", w.Code, w.Body.String())
	}
}
