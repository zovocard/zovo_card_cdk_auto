package handler

import (
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/tuzi/cdk-recharge-system/internal/cardplatform"
)

// Gemini 账号密码登录的本站限流：卡台按来源 IP 限 6 次/窗口，而所有兑换者打到卡台都是本站这一个 IP，
// 不在本站按客户 IP 先限一道的话，一个人连点就能把全站的额度用光。
const (
	geminiLoginRateMax    = 6
	geminiLoginRateWindow = 10 * time.Minute
)

var (
	geminiLoginRateMu   sync.Mutex
	geminiLoginRateHits = map[string][]time.Time{}
)

func geminiLoginRateAllow(ip string, now time.Time) bool {
	geminiLoginRateMu.Lock()
	defer geminiLoginRateMu.Unlock()
	cut := now.Add(-geminiLoginRateWindow)
	kept := geminiLoginRateHits[ip][:0]
	for _, t := range geminiLoginRateHits[ip] {
		if t.After(cut) {
			kept = append(kept, t)
		}
	}
	if len(kept) >= geminiLoginRateMax {
		geminiLoginRateHits[ip] = kept
		return false
	}
	geminiLoginRateHits[ip] = append(kept, now)
	return true
}

// PublicCDKGeminiLogin POST /api/v1/public/cdk/gemini-login
// body: { redemption_token, email, password, totp } → 透传卡台 /api/v1/cdk/gemini-login。
// ★密码只在内存里转一手★：不写日志、不落库、出错也不回显请求体。
func PublicCDKGeminiLogin(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	if !geminiLoginRateAllow(c.ClientIP(), time.Now()) {
		c.JSON(http.StatusTooManyRequests, gin.H{"error_code": "RATE_LIMITED", "error": "请求过于频繁，请稍后再试"})
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 16<<10)
	var body struct {
		RedemptionToken string `json:"redemption_token"`
		Email           string `json:"email"`
		Password        string `json:"password"`
		Totp            string `json:"totp"`
	}
	if c.ShouldBindJSON(&body) != nil || strings.TrimSpace(body.RedemptionToken) == "" || len(body.RedemptionToken) > 512 ||
		!strings.Contains(body.Email, "@") || body.Password == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error_code": "GEMINI_LOGIN_INVALID", "error": "请填写 Google 账号和密码"})
		return
	}
	body.Email = strings.TrimSpace(body.Email)
	body.Totp = strings.TrimSpace(body.Totp)
	status, raw, err := cardplatform.NewFromSettings().GeminiLogin(c.Request.Context(), body, deviceFrom(c))
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error_code": "GEMINI_LOGIN_UNAVAILABLE", "error": "登录服务暂时不可用，请稍后重试或改用 Cookie"})
		return
	}
	proxyPublicJSON(c, status, raw)
}
