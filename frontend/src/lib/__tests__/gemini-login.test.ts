import { describe, expect, it } from 'vitest'

import {
  cookieFromLoginResponse,
  geminiCredentialFor,
  geminiLoginError,
  geminiMoney,
  geminiPriceFor,
  geminiPriceView,
  preflightSkippable,
} from '../gemini-login'

const cookieJson = JSON.stringify({ cookies: [{ name: '__Secure-1PSID', value: 'x' }] })

describe('Gemini 两种登录方式的凭据', () => {
  it('cookie 模式按形状校验；login 模式用卡台换回的 cookie 原样', () => {
    expect(geminiCredentialFor('cookie', ` ${cookieJson} `)).toBe(cookieJson)
    expect(geminiCredentialFor('cookie', 'not a cookie')).toBe('')
    // 卡台登录换回的 cookie 不再按本地形状二次拦截
    expect(geminiCredentialFor('login', '{"opaque":"bundle"}')).toBe('{"opaque":"bundle"}')
    expect(geminiCredentialFor('login', '')).toBe('')
  })

  it('登录响应里的 cookie：字符串/对象都收', () => {
    expect(cookieFromLoginResponse({ code: 0, data: { cookie: cookieJson } })).toBe(cookieJson)
    expect(cookieFromLoginResponse({ code: 0, data: { cookie: { cookies: [] } } })).toBe('{"cookies":[]}')
    expect(cookieFromLoginResponse({ code: 0, data: {} })).toBe('')
    expect(cookieFromLoginResponse(null)).toBe('')
  })
})

describe('登录失败提示映射', () => {
  it('429 / 404(老卡台) / 网络中断', () => {
    expect(geminiLoginError(429, { msg: 'x' }).key).toBe('gemini.loginRateLimited')
    expect(geminiLoginError(404, null).key).toBe('gemini.loginUnavailable')
    expect(geminiLoginError(0, null).key).toBe('gemini.loginTimeout')
  })
  it('400 按 error_code 选文案，卡台原文优先', () => {
    expect(geminiLoginError(400, { error_code: 'GEMINI_LOGIN_FAILED', msg: '密码错误' })).toEqual({ key: 'gemini.loginFailed', msg: '密码错误' })
    expect(geminiLoginError(400, { error_code: 'GEMINI_LOGIN_UNAVAILABLE' }).key).toBe('gemini.loginUnavailable')
    expect(geminiLoginError(400, { error_code: 'GEMINI_LOGIN_UNSUPPORTED' }).key).toBe('gemini.loginUnsupported')
    expect(geminiLoginError(400, { error_code: 'GEMINI_LOGIN_INVALID' }).key).toBe('gemini.loginInvalid')
    expect(geminiLoginError(502, { error: '登录服务暂时不可用' })).toEqual({ key: 'gemini.loginFailed', msg: '登录服务暂时不可用' })
  })
})

describe('预检可跳过的错误码', () => {
  it('只有 UNSUPPORTED / UNAVAILABLE 跳过', () => {
    expect(preflightSkippable({ error_code: 'PREFLIGHT_UNSUPPORTED' })).toBe(true)
    expect(preflightSkippable({ error_code: 'PREFLIGHT_UNAVAILABLE' })).toBe(true)
    expect(preflightSkippable({ error_code: 'PREFLIGHT_REJECTED' })).toBe(false)
    expect(preflightSkippable(null)).toBe(false)
  })
})

describe('Gemini 实价展示', () => {
  const prices = [
    { plan: 'ai_pro_monthly', currency: 'USD', amount_micros: 19_990_000, period: 'P1M', intro_amount_micros: 0, usd_approx_cents: 0 },
    { plan: 'ai_pro_yearly', currency: 'JPY', amount_micros: 29_000_000_000, period: 'P1Y', intro_amount_micros: 1_450_000_000, usd_approx_cents: 19000, intro_usd_approx_cents: 950 },
  ]
  it('按本码档位取价（带不带 gemini_ 前缀都行）', () => {
    expect(geminiPriceFor(prices, 'gemini_ai_pro_monthly')?.currency).toBe('USD')
    expect(geminiPriceFor(prices, 'ai_ultra_monthly')).toBeNull()
    expect(geminiPriceFor(undefined, 'ai_pro_monthly')).toBeNull()
  })
  it('首期优惠与 ≈USD；JPY 取整', () => {
    expect(geminiMoney('JPY', 29_000_000_000)).toBe('JPY 29000')
    const v = geminiPriceView(prices[1] as any)
    expect(v).toEqual({ price: 'JPY 29000', intro: 'JPY 1450', usdCents: 950, yearly: true })
    expect(geminiPriceView(prices[0] as any)).toEqual({ price: 'USD 19.99', intro: '', usdCents: 0, yearly: false })
  })
})
