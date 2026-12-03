import { describe, expect, it } from 'vitest'

import {
  cdkTargetPlan,
  credNeedsPreflight,
  credProductForPlan,
  credentialEmail,
  normalizeCredential,
  parseCredentialLines,
} from '../cred-product'
import { credentialPoolFromLines, parseSessionsFromSheet } from '../batch-session'

const cookieJson = JSON.stringify({ cookies: [{ name: '__Secure-1PSID', value: 'a,b;c' }, { name: 'SAPISID', value: 'x}y' }] }, null, 2)

describe('parseCredentialLines（批量凭据列表）', () => {
  it('整行原样，---- 不拆；多行 JSON 按括号配平合并', () => {
    const text = [
      '# Gemini 账密带 TOTP',
      'me@gmail.com----p@ss----JBSWY3DPEHPK3PXP',
      '',
      'buyer@x.com----https://mail.example/inbox?id=1----2',
      cookieJson,
      'sk-ant-sid01-abc',
      'auth1_token; other=1',
      'dev@x.com----pw----with----dashes',
      'nas-session=abc; foo=bar',
      'sso=grokcookie',
    ].join('\n')
    const got = parseCredentialLines(text)
    expect(got).toEqual([
      'me@gmail.com----p@ss----JBSWY3DPEHPK3PXP',
      'buyer@x.com----https://mail.example/inbox?id=1----2',
      cookieJson,
      'sk-ant-sid01-abc',
      'auth1_token; other=1',
      'dev@x.com----pw----with----dashes',
      'nas-session=abc; foo=bar',
      'sso=grokcookie',
    ])
  })

  it('字符串里的括号不影响配平；未闭合的 JSON 原样交校验', () => {
    expect(parseCredentialLines('{"a":"}{"}\nnext')).toEqual(['{"a":"}{"}', 'next'])
    expect(parseCredentialLines('{"cookies":[\n{"name":"SID"')).toEqual(['{"cookies":[\n{"name":"SID"'])
  })
})

describe('按产品校验批量凭据', () => {
  const lines = parseCredentialLines([
    'me@gmail.com----pw----TOTP', cookieJson, 'sk-ant-sid01-abc', 'auth1_xyz', 'dev@x.com----pw',
    'buyer@x.com----https://mail.example/inbox', 'nas-session=1', 'sso=abcdefghijklmnopqrstuv',
  ].join('\n'))
  it('Gemini：邮箱----密码----TOTP 与 cookie JSON', () => {
    expect(normalizeCredential('gemini', lines[0])).toBe('me@gmail.com----pw----TOTP')
    expect(normalizeCredential('gemini', lines[1])).toBe(cookieJson)
    expect(normalizeCredential('gemini', lines[2])).toBe('')
  })
  it('Claude：只收 sk-ant', () => {
    expect(normalizeCredential('claude', lines[2])).toBe('sk-ant-sid01-abc')
    expect(normalizeCredential('claude', lines[0])).toBe('')
  })
  it('Devin：auth1_ 或 邮箱----密码', () => {
    expect(normalizeCredential('devin', lines[3])).toBe('auth1_xyz')
    expect(normalizeCredential('devin', lines[4])).toBe('dev@x.com----pw')
    expect(normalizeCredential('devin', lines[2])).toBe('')
  })
  it('Hermes：邮箱----接邮件链接 或 nas-session；邮箱----密码 不收', () => {
    expect(normalizeCredential('nous', lines[5])).toBe('buyer@x.com----https://mail.example/inbox')
    expect(normalizeCredential('nous', lines[6])).toBe('nas-session=1')
    expect(normalizeCredential('nous', lines[4])).toBe('')
  })
  it('Grok：sso cookie', () => {
    expect(normalizeCredential('grok', lines[7])).toBe('sso=abcdefghijklmnopqrstuv')
  })
  it('凭据池带出邮箱', () => {
    const pool = credentialPoolFromLines('me@gmail.com----pw----TOTP\nbuyer@x.com----https://m.example/x')
    expect(pool.map((p) => p.email)).toEqual(['me@gmail.com', 'buyer@x.com'])
    expect(credentialEmail('auth1_x')).toBe('')
  })
})

describe('码的产品判定', () => {
  it('预览 product 补前缀后归到凭据式产品；GPT/X 不算', () => {
    expect(credProductForPlan(cdkTargetPlan('ai_pro_yearly', 'gemini'))).toBe('gemini')
    expect(credProductForPlan(cdkTargetPlan('pro', 'claude'))).toBe('claude')
    expect(credProductForPlan(cdkTargetPlan('pro_monthly', 'devin'))).toBe('devin')
    expect(credProductForPlan(cdkTargetPlan('hermes_ultra', 'nous'))).toBe('nous')
    expect(credProductForPlan(cdkTargetPlan('premium_monthly', 'grok'))).toBe('grok')
    expect(credProductForPlan(cdkTargetPlan('premium_monthly', 'x'))).toBe('')
    expect(credProductForPlan(cdkTargetPlan('plus', 'gpt'))).toBe('')
    expect(credProductForPlan(cdkTargetPlan('pro', ''))).toBe('')
  })
  it('凭据式产品都先调 CDK 预检（老卡台的 PREFLIGHT_UNSUPPORTED 由调用方当跳过）', () => {
    expect(['grok', 'claude', 'gemini', 'devin', 'nous', ''].filter(credNeedsPreflight)).toEqual(['grok', 'claude', 'gemini', 'devin', 'nous'])
  })
})

describe('Excel 导入认凭据式产品', () => {
  it('session 表头列：整格是凭据，含 ---- 也不拆', () => {
    const rows = [['email', 'session'], ['a@b.com', 'a@b.com----pw----TOTP'], ['', 'sk-ant-sid01-x'], ['', cookieJson]]
    const { sessions } = parseSessionsFromSheet(rows)
    expect(sessions.map((s) => s.session)).toEqual(['a@b.com----pw----TOTP', 'sk-ant-sid01-x', cookieJson])
  })
  it('无表头内容扫描：邮箱----密码 列不会被误认成凭据列', () => {
    const rows = [['a@b.com----pw', 'auth1_x'], ['c@d.com----pw', 'auth1_y']]
    const { sessions, sessionCol } = parseSessionsFromSheet(rows)
    expect(sessionCol).toBe(1)
    expect(sessions.map((s) => s.session)).toEqual(['auth1_x', 'auth1_y'])
  })
})
