import { describe, expect, it } from 'vitest'

import { geminiCredential, geminiPlanLabel, isGeminiPlan } from '../gemini'
import { devinCredential, isDevinPlan } from '../devin'
import { isNousPlan, nousCredential } from '../nous'
import { claudeCredential } from '../claude'
import { planLabel, planSatisfied } from '../plan'

describe('Gemini 档位与凭据（卡台 2026-12-01 口径）', () => {
  it('认年付与 20TB 档', () => {
    for (const p of ['ai_plus_monthly', 'ai_pro_yearly', 'gemini_ai_ultra_20tb_monthly', 'ai_ultra_monthly']) {
      expect(isGeminiPlan(p)).toBe(true)
    }
    expect(geminiPlanLabel('ai_pro_yearly')).toBe('Google AI Pro / 年')
    expect(geminiPlanLabel('gemini_ai_ultra_20tb_monthly')).toBe('Google AI Ultra 20TB / 月')
  })

  it('cookie JSON（含换行）/ 原始 cookie / 邮箱----密码 / 遗留 rt 都收', () => {
    const cookieJson = JSON.stringify({ cookies: [{ name: '__Secure-1PSID', value: 'x' }, { name: 'NID', value: 'y' }] }, null, 2)
    for (const ok of [cookieJson, '[{"name":"SAPISID","value":"z"}]', 'SID=a; __Secure-1PSID=b', 'me@gmail.com----pw',
      'me@gmail.com----pw----TOTP', '{"email":"a@b.c","password":"x"}', '1//0abcdefghijklmnopqrstuvwxyz', '{"refreshToken":"1//x"}']) {
      expect(geminiCredential(ok)).not.toBe('')
    }
    for (const bad of ['', 'hello', '{"cookies":[{"name":"NID"}]}', 'sessionKey=sk-ant-x', 'nobody----pw']) {
      expect(geminiCredential(bad)).toBe('')
    }
  })
})

describe('Devin / Hermes / Claude', () => {
  it('档位只认带产品前缀（兑换页按预览 product 补）', () => {
    expect(isDevinPlan('devin_pro_monthly')).toBe(true)
    expect(isDevinPlan('pro_monthly')).toBe(false)
    expect(isNousPlan('nous_hermes_ultra')).toBe(true)
    expect(planLabel('devin_max_monthly')).toBe('Devin Max / 月')
    expect(planLabel('nous_hermes_super')).toBe('Hermes Super')
    expect(planLabel('claude_max_5x')).toBe('Claude Max 5x')
    expect(planLabel('claude_pro')).toBe('Claude Pro')
  })

  it('凭据形状与卡台 ValidateCredential 同口径', () => {
    expect(devinCredential('auth1_abc')).toBe('auth1_abc')
    expect(devinCredential('me@x.com----pw')).toBe('me@x.com----pw')
    expect(devinCredential('sk-ant-abc')).toBe('')
    expect(nousCredential('nas-session=abc; other=1')).not.toBe('')
    expect(nousCredential('me@x.com----https://mail.example/inbox')).not.toBe('')
    expect(nousCredential('me@x.com----password')).toBe('')
    expect(claudeCredential('sk-ant-sid01-abc')).not.toBe('')
    expect(claudeCredential('sessionKey=sk-ant-sid01-abc')).not.toBe('')
    expect(claudeCredential('{"sessionToken":"x"}')).toBe('')
  })

  it('已满足判据：Claude 升级链；Devin/Hermes 只认相同档', () => {
    expect(planSatisfied('max_20x', 'claude_max_5x')).toBe(true)
    expect(planSatisfied('pro', 'claude_max_5x')).toBe(false)
    expect(planSatisfied('', 'claude_pro')).toBe(false)
    expect(planSatisfied('pro_monthly', 'devin_pro_monthly')).toBe(true)
    expect(planSatisfied('pro_monthly', 'devin_max_monthly')).toBe(false)
    expect(planSatisfied('hermes_plus', 'nous_hermes_ultra')).toBe(false)
  })
})
