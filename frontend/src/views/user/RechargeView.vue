<template>
  <!-- 东方意象七主题：兑换页渲染进展示外壳（移植自 autocard，原作者授权开源使用）。
       外壳提供顶栏、标题区、卡片舞台与工作台标题；这里只放本站的业务表单，状态与函数与下方经典版共用。 -->
  <RedeemPresentation
    v-if="mythicPresentation"
    ref="publicShell"
    surface="recharge"
    mode="single"
    :phase="appearancePhase"
    :card="appearanceCard"
    :busy="busy"
    :work-phase="appearanceWorkPhase"
  >
    <!-- 1 验证卡密 -->
    <div v-show="step === 1" class="cdk-entry card space-y-4">
      <div class="cdk-input-row">
        <div class="form-group">
          <label for="recharge-cdk-code">{{ presentationCopy.inputLabel }}</label>
          <input
            id="recharge-cdk-code"
            v-model="code"
            name="recharge-cdk-code"
            type="text"
            autocomplete="one-time-code"
            maxlength="120"
            :placeholder="presentationCopy.placeholder"
            class="work-input input mono"
            @keydown.enter.prevent="doPreview"
          />
        </div>
        <button type="button" class="cdk-verify btn-primary work-primary" :disabled="busy || !code.trim()" @click="doPreview"><span>{{ presentationCopy.verifyLabel }}</span></button>
      </div>
      <p class="field-hint">{{ t('m19.inputMirrorHint') }}</p>
      <div v-if="busy" class="flex items-center gap-2 text-muted" role="status" aria-live="polite"><span class="spinner"></span>{{ t('m19.workHeading.identifyingTitle') }}</div>
      <div v-if="error" class="alert alert-error">{{ error }}</div>
    </div>

    <!-- 2 凭证 -->
    <div v-show="step === 2" class="account-entry card space-y-5">
      <!-- GPT 获取 Session 4 步图文教程（仿 chong.cccard.uk,无视频） -->
      <div v-if="isGpt" class="gpt-guide-card">
        <p class="gpt-guide-heading">{{ t('rp.gptGuideTitle') }}</p>
        <ol class="gpt-guide">
          <li class="gpt-guide-step">
            <span class="gpt-guide-num">1</span>
            <div class="gpt-guide-body">
              <p class="gpt-guide-title">{{ t('rp.gptGuideS1Title') }}</p>
              <p class="gpt-guide-text">{{ t('rp.gptGuideS1Body') }}</p>
            </div>
            <a class="gpt-guide-btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">{{ t('rp.gptGuideLogin') }} ↗</a>
          </li>
          <li class="gpt-guide-step">
            <span class="gpt-guide-num">2</span>
            <div class="gpt-guide-body">
              <p class="gpt-guide-title">{{ t('rp.gptGuideS2Title') }}</p>
              <p class="gpt-guide-text">{{ t('rp.gptGuideS2Body') }}</p>
            </div>
            <a class="gpt-guide-btn" href="https://chatgpt.com/api/auth/session" target="_blank" rel="noopener noreferrer">{{ t('rp.gptGuideOpenSession') }} ↗</a>
          </li>
          <li class="gpt-guide-step">
            <span class="gpt-guide-num">3</span>
            <div class="gpt-guide-body">
              <p class="gpt-guide-title">{{ t('rp.gptGuideS3Title') }}</p>
              <p class="gpt-guide-text">{{ t('rp.gptGuideS3Body') }}</p>
            </div>
          </li>
          <li class="gpt-guide-step">
            <span class="gpt-guide-num">4</span>
            <div class="gpt-guide-body">
              <p class="gpt-guide-title">{{ t('rp.gptGuideS4Title') }}</p>
              <p class="gpt-guide-text">{{ t('rp.gptGuideS4Body') }}</p>
            </div>
          </li>
        </ol>
      </div>
      <div class="session-help flex flex-col gap-3 rounded-xl bg-soft p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <div><p class="font-medium text-ink"><span aria-hidden="true">✓</span>{{ appearanceCard.productData.cardCaption || planLabel(targetPlan) }}</p></div>
        <a :href="credentialPage.url" target="_blank" rel="noopener noreferrer" class="btn-secondary shrink-0 text-center">{{ credentialPage.label }}</a>
      </div>
      <div v-if="!isXPremiumPlan(targetPlan) && !isCredProduct" class="recharge-mode-switch flex">
        <button type="button" class="recharge-mode-btn" :class="{ 'recharge-mode-btn--active': credMode === 'session' }" :aria-pressed="credMode === 'session'" @click="credMode = 'session'">{{ t('rp.modeSession') }}</button>
        <button type="button" class="recharge-mode-btn" :class="{ 'recharge-mode-btn--active': credMode === 'mailbox' }" :aria-pressed="credMode === 'mailbox'" @click="credMode = 'mailbox'">{{ t('rp.modeMailbox') }}</button>
      </div>
      <GeminiCredentialForm v-if="credProduct === 'gemini'" v-model="sessionRaw" v-model:mode="geminiMode" :redemption-token="redemptionToken" :device-id="deviceId" />
      <div v-else-if="credMode === 'session'" class="form-group">
        <label for="recharge-session-json">{{ credProduct ? t('rp.' + credProduct + 'Label') : isXPremiumPlan(targetPlan) ? t('rp.xLabel') : t('rp.sessionLabel') }}</label>
        <textarea
          id="recharge-session-json"
          v-model="sessionRaw"
          rows="4"
          class="work-input input h-32 font-mono"
          :placeholder="credProduct ? t(credProduct + '.placeholder') : isXPremiumPlan(targetPlan) ? t('xPremium.placeholder') : 'Session JSON (sessionToken)'"
          @keydown.meta.enter.prevent="doPreflight"
          @keydown.ctrl.enter.prevent="doPreflight"
        ></textarea>
        <p class="session-input-hint text-xs text-subtle">{{ credProduct ? t(credProduct + '.hint') : isXPremiumPlan(targetPlan) ? t('xPremium.hint') : t('rp.sessionHint') }}</p>
      </div>
      <div v-else class="form-group">
        <label for="recharge-mailbox-email">{{ t('rp.emailLabel') }}</label>
        <input id="recharge-mailbox-email" v-model="email" class="work-input input" autocomplete="username" placeholder="email@outlook.com" />
        <label for="recharge-mailbox-password" class="rp-second-label">{{ t('rp.passwordLabel') }}</label>
        <input id="recharge-mailbox-password" v-model="password" class="work-input input" type="password" autocomplete="current-password" :placeholder="t('rp.passwordLabel')" />
      </div>
      <div v-if="error" class="alert alert-error">{{ error }}</div>
      <div class="account-cta cta-row flex gap-4">
        <button type="button" class="work-primary btn-primary flex-1" :disabled="busy" @click="doPreflight">
          <span v-if="!busy">{{ t('rp.precheckContinue') }}</span>
          <span v-else class="flex items-center justify-center gap-2"><span class="spinner"></span>{{ t('rp.prechecking') }}</span>
          <span aria-hidden="true">→</span>
        </button>
        <button type="button" class="work-guide" @click="publicShell?.openGuide()">{{ t('m19.guide') }} ↗</button>
      </div>
      <button type="button" class="inline-text account-return account-change-code" :disabled="busy" @click="step = 1">{{ t('m19.changeCode') }}</button>
    </div>

    <!-- 3 确认兑换 -->
    <div v-show="step === 3" class="review-entry card space-y-5">
      <p v-if="!account.checked" class="review-intro text-sm text-subtle">{{ t('rp.noSummary') }}</p>
      <div class="review-list rounded-xl bg-soft p-6 space-y-3">
        <div class="flex justify-between"><span class="text-muted">{{ t('m19.reviewPlan') }}</span><span class="font-bold text-ink">{{ planLabel(targetPlan) }}</span></div>
        <div class="flex justify-between"><span class="text-muted">{{ t('m19.reviewAccount') }}</span><span class="font-mono text-ink">{{ account.email || '—' }}</span></div>
        <template v-if="account.checked">
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.currentPlan') }}</span><span class="text-ink">{{ planLabel(currentPlanKey) }}</span></div>
          <div v-if="isGrok && account.xSubscriptionType" class="flex justify-between"><span class="text-muted">{{ t('rp.xTier') }}</span><span class="text-ink">{{ account.xSubscriptionType }}</span></div>
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.subscription') }}</span><span class="text-ink">{{ subscriptionStatusText }}</span></div>
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.expiry') }}</span><span class="text-ink">{{ account.subscriptionActiveUntil ? fmtTime(account.subscriptionActiveUntil) : t('rp.upstreamMissing') }}</span></div>
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.remaining') }}</span><span class="text-ink">{{ account.subscriptionActiveUntil ? subscriptionRemaining : t('rp.upstreamMissing') }}</span></div>
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.autoRenew') }}</span><span :class="account.subscriptionWillRenew === true ? 'text-warn' : account.subscriptionWillRenew === false ? 'text-good' : 'text-ink'">{{ renewalStatusText }}</span></div>
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.lastPaymentAt') }}</span><span class="text-ink">{{ lastPaymentAtText }}</span></div>
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.lastPayment') }}</span><span class="text-ink">{{ lastPaymentText }}</span></div>
          <div class="flex justify-between"><span class="text-muted">{{ t('rp.paymentMethod') }}</span><span class="text-ink">{{ paymentMethodText }}</span></div>
        </template>
      </div>
      <GeminiDetectNote v-if="credProduct === 'gemini'" :detect="geminiDetect" :prices="geminiPrices" :plan="targetPlan" />
      <div v-if="grokBlockingReason" class="alert rp-warn">{{ grokBlockingReason }}</div>
      <div v-if="alreadySatisfied && !grokBlockingReason && !needsSubscriptionRecovery && !recoveryPending" class="alert rp-warn">{{ alreadySatisfiedHint }}</div>
      <div v-if="needsSubscriptionRecovery || recoveryPending" class="alert rp-warn">
        <p>{{ t(recoveryPending ? 'grace.pending' : 'grace.hint') }}</p>
        <button v-if="needsSubscriptionRecovery && !recoveryPending" type="button" class="btn-secondary mt-3" :disabled="busy || recoveringSubscription || !preflightToken" @click="recoverGraceSubscription">{{ t(recoveringSubscription ? 'grace.processing' : 'grace.action') }}</button>
        <button v-else type="button" class="btn-secondary mt-3" :disabled="busy || recoveringSubscription" @click="doPreflight">{{ t('grace.recheck') }}</button>
      </div>
      <div v-if="error" class="alert alert-error">{{ error }}</div>
      <div class="review-cta cta-row flex gap-4">
        <button type="button" class="work-primary btn-primary flex-1" :disabled="busy || recoveringSubscription || recoveryPending || needsSubscriptionRecovery || alreadySatisfied || !canRedeem" @click="doRedeem">
          <span v-if="busy" class="flex items-center justify-center gap-2"><span class="spinner"></span>{{ t('rp.submitting') }}</span>
          <span v-else>{{ alreadySatisfied ? t('rp.satisfied') : presentationCopy.confirmLabel }}</span>
          <span aria-hidden="true">→</span>
        </button>
        <button type="button" class="work-guide" @click="publicShell?.openGuide()">{{ t('m19.guide') }} ↗</button>
      </div>
      <button type="button" class="inline-text account-return" :disabled="busy" @click="step = 2">{{ t('rp.prev') }}</button>
    </div>

    <!-- 4 兑换进度 -->
    <section v-show="step === 4" class="task-observation result-flow rounded-xl border bd bg-soft p-4 space-y-3" data-result-flow="">
      <p v-if="resultMessage" class="text-sm text-ink">{{ resultMessage }}</p>
      <div class="task-facts"><span>{{ t('rp.status') }}</span><code>{{ resultStatus || '—' }}<template v-if="resultStage"> · {{ t('rp.stage', { stage: resultStage }) }}</template></code></div>
      <div class="task-facts"><span>{{ t('rp.account') }}</span><code>{{ displayResultEmail || '—' }}</code></div>
      <div class="task-facts"><span>{{ t('rp.card') }}</span><code>{{ resultCardLastFour ? '•••• ' + resultCardLastFour : t('rp.cardPending') }}</code></div>
      <p class="last-observation">{{ polling ? t('rp.polling') : isTerminal(resultStatus) ? t('rp.ended') : '' }}</p>

      <!-- 客户自过码（browser_native）：与经典版同一套状态与函数 -->
      <div v-if="isNativeCaptcha" class="challenge-host">
        <p class="challenge-description">{{ t('nativeCaptcha.prompt') }}</p>
        <div v-if="captchaExpiresAt && !captchaTerminal" class="challenge-timer">
          <span>{{ captchaTimedOut ? t('nativeCaptcha.timeout') : t('nativeCaptcha.countdown', { s: captchaRemainSec }) }}</span>
          <time>{{ String(Math.floor(captchaRemainSec / 60)).padStart(2, '0') }}:{{ String(captchaRemainSec % 60).padStart(2, '0') }}</time>
        </div>
        <div class="challenge-actions">
          <button type="button" class="btn-primary" :disabled="captchaDisabled" @click="startNativeCaptcha">
            <span>{{ captchaBusy ? t('nativeCaptcha.processing') : t('nativeCaptcha.button') }}</span><span aria-hidden="true">↗</span>
          </button>
        </div>
        <div v-if="captchaError" class="alert alert-error">{{ captchaError }}</div>
      </div>

      <div v-if="timeline.length" class="rp-timeline">
        <p class="rp-timeline-title">{{ t('rp.timeline') }}</p>
        <ol>
          <li v-for="(ev, idx) in timeline" :key="ev.id || idx">
            <span class="rp-dot" :style="{ background: eventDot(ev.category) }" aria-hidden="true" />
            <div><b>{{ stepLabel(ev.step) }}</b><small>{{ fmtTime(ev.created_at) }}</small></div>
            <p>{{ ev.public_message || ev.to_status || '—' }}</p>
          </li>
        </ol>
      </div>
      <p v-else-if="polling" class="rp-timeline-wait">{{ t('rp.waitingTimeline') }}</p>

      <div v-if="error" class="alert alert-error">{{ error }}</div>
      <div v-if="isTerminal(resultStatus) && resultStatus !== 'completed'" class="alert alert-error">{{ t('rp.failedNote') }}</div>
      <div v-if="resultStatus === 'completed'" class="alert alert-success">{{ successNoteText }}</div>

      <details class="rp-debug">
        <summary>{{ t('rp.debug') }}</summary>
        <pre>{{ resultPretty }}</pre>
      </details>

      <div class="task-controls">
        <button type="button" class="work-guide" @click="publicShell?.openGuide()">{{ t('m19.guide') }} ↗</button>
        <button type="button" class="work-primary btn-primary" @click="resetAll"><span>{{ t('rp.another') }}</span></button>
      </div>
    </section>

    <template #workbench-footer>
      <div v-if="step === 1" class="work-bottom"><button type="button" @click="router.push('/batch')">{{ t('rp.batch') }} ↗</button></div>
    </template>
  </RedeemPresentation>
  <div v-else class="u-page">
    <UserPageHeader :eyebrow="t('hero.redeemEyebrow')" :title="t('hero.redeemTitle')" :subtitle="t('hero.redeemSub')" badges />
    <div class="u-main max-w-3xl">
      <RedeemModeTabs />

      <!-- redeem-flow v2: no public fee reference -->
      <!-- steps -->
      <ol class="stepper" :aria-label="t('hero.redeemTitle')">
        <li v-for="(s, i) in steps" :key="s" :class="{ 'is-done': step > i + 1, 'is-current': step === i + 1 }" :aria-current="step === i + 1 ? 'step' : undefined">
          <span class="stepper-dot">{{ i + 1 }}</span>
          <span class="stepper-label">{{ s }}</span>
        </li>
      </ol>

      <!-- 1 preview -->
      <div v-show="step === 1" class="card space-y-4">
        <h2 class="text-xl font-bold text-ink">输入 CDK</h2>
        <input v-model="code" class="input mono" placeholder="SXC-XXXX-XXXX-XXXX-XXXX" @keyup.enter="doPreview" />
        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <div v-if="previewInfo" class="rounded-xl bg-soft p-4 text-sm space-y-1">
          <div>套餐：<b>{{ targetPlan ? planLabel(targetPlan) : '—' }}</b></div>
          <div class="text-muted">{{ previewInfo.message || '码有效，可继续' }}</div>
        </div>
        <button class="btn-primary w-full" :disabled="busy" @click="doPreview">{{ busy ? '校验中…' : '预览 / 下一步' }}</button>
      </div>

      <!-- 2 preflight -->
      <div v-show="step === 2" class="card space-y-4">
        <h2 class="text-xl font-bold text-ink">{{ credProduct ? t(credProduct + '.credential') : isXPremiumPlan(targetPlan) ? t('xPremium.credential') : 'ChatGPT 凭证' }}</h2>
        <div v-if="!isXPremiumPlan(targetPlan) && !isCredProduct" class="flex gap-2">
          <button type="button" class="btn-secondary !py-1" :class="{ 'ring-2': credMode === 'session' }" @click="credMode = 'session'">Session</button>
          <button type="button" class="btn-secondary !py-1" :class="{ 'ring-2': credMode === 'mailbox' }" @click="credMode = 'mailbox'">邮箱</button>
        </div>
        <GeminiCredentialForm v-if="credProduct === 'gemini'" v-model="sessionRaw" v-model:mode="geminiMode" :redemption-token="redemptionToken" :device-id="deviceId" />
        <template v-else-if="credMode === 'session'">
          <p v-if="credProduct" class="text-sm text-muted">{{ t(credProduct + '.hint') }}</p>
          <p v-else-if="isXPremiumPlan(targetPlan)" class="text-sm text-muted">{{ t('xPremium.hint') }}</p>
          <p v-else class="text-sm text-muted">打开
            <a class="app-link" href="https://chatgpt.com/api/auth/session" target="_blank" rel="noopener">chatgpt.com/api/auth/session</a>
            复制<strong>完整 JSON</strong>（必须含 <code>sessionToken</code>）。已禁用纯 Access Token。
          </p>
          <textarea v-model="sessionRaw" class="input h-36 font-mono text-xs" :placeholder="credProduct ? t(credProduct + '.placeholder') : isXPremiumPlan(targetPlan) ? t('xPremium.placeholder') : 'Session JSON (sessionToken)'" />
        </template>
        <template v-else>
          <input v-model="email" class="input" placeholder="email@outlook.com" />
          <input v-model="password" class="input" type="password" placeholder="邮箱密码" />
        </template>
        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <div class="flex gap-3">
          <button class="btn-secondary flex-1" @click="step = 1">上一步</button>
          <button class="btn-primary flex-1" :disabled="busy" @click="doPreflight">{{ busy ? '预检中…' : '预检' }}</button>
        </div>
      </div>

      <!-- 3 redeem -->
      <div v-show="step === 3" class="card space-y-4">
        <h2 class="text-xl font-bold text-ink">确认兑换</h2>
        <p class="text-sm text-muted">将提交兑换请求；结果不确定或 review 时请勿重复提交，请轮询结果。</p>

        <!-- 与卡台直充预检一致：邮箱 + 订阅事实 -->
        <div v-if="account.checked" class="rounded-xl border p-4 space-y-3" style="border-color: var(--brd); background: var(--surface-2, var(--soft))">
          <div class="flex flex-wrap items-center gap-2">
            <strong class="text-ink text-base">{{ account.email || '账号已验证' }}</strong>
            <el-tag size="small" :type="subscriptionStatusTag">{{ subscriptionStatusText }}</el-tag>
          </div>
          <dl class="account-facts">
            <div>
              <dt>目标套餐</dt>
              <dd>{{ planLabel(targetPlan) }}</dd>
            </div>
            <div>
              <dt>当前套餐</dt>
              <dd>{{ planLabel(currentPlanKey) }}</dd>
            </div>
            <div v-if="isGrok && account.xSubscriptionType">
              <dt>X 订阅等级</dt>
              <dd>{{ account.xSubscriptionType }}</dd>
            </div>
            <div>
              <dt>订阅状态</dt>
              <dd>{{ subscriptionStatusText }}</dd>
            </div>
            <div>
              <dt>套餐到期</dt>
              <dd>{{ account.subscriptionActiveUntil ? fmtTime(account.subscriptionActiveUntil) : '上游未提供' }}</dd>
            </div>
            <div>
              <dt>剩余</dt>
              <dd>{{ account.subscriptionActiveUntil ? subscriptionRemaining : '上游未提供' }}</dd>
            </div>
            <div>
              <dt>自动续费</dt>
              <dd :class="account.subscriptionWillRenew === true ? 'text-warn' : account.subscriptionWillRenew === false ? 'text-good' : ''">
                {{ renewalStatusText }}
              </dd>
            </div>
            <div>
              <dt>最近付款时间</dt>
              <dd>{{ lastPaymentAtText }}</dd>
            </div>
            <div>
              <dt>最近付款</dt>
              <dd>{{ lastPaymentText }}</dd>
            </div>
            <div>
              <dt>支付方式</dt>
              <dd>{{ paymentMethodText }}</dd>
            </div>
          </dl>
        </div>
        <div v-else class="rounded-xl bg-soft p-3 text-sm text-muted">
          预检未返回账号摘要，仍可尝试兑换（以卡台校验为准）。
        </div>

        <GeminiDetectNote v-if="credProduct === 'gemini'" :detect="geminiDetect" :prices="geminiPrices" :plan="targetPlan" />
        <div v-if="grokBlockingReason" class="alert" style="background: var(--warn-soft, #fef3c7); color: var(--warn, #b45309); border-color: var(--warn, #d97706)">
          {{ grokBlockingReason }}
        </div>

        <div v-if="alreadySatisfied && !grokBlockingReason && !needsSubscriptionRecovery && !recoveryPending" class="alert" style="background: var(--warn-soft, #fef3c7); color: var(--warn, #b45309); border-color: var(--warn, #d97706)">
          {{ alreadySatisfiedHint }}
        </div>

        <div v-if="needsSubscriptionRecovery || recoveryPending" class="alert" style="background: var(--warn-soft, #fef3c7); color: var(--warn, #b45309); border-color: var(--warn, #d97706)">
          <p>{{ t(recoveryPending ? 'grace.pending' : 'grace.hint') }}</p>
          <button v-if="needsSubscriptionRecovery && !recoveryPending" class="btn-secondary mt-3" :disabled="busy || recoveringSubscription || !preflightToken" @click="recoverGraceSubscription">
            {{ t(recoveringSubscription ? 'grace.processing' : 'grace.action') }}
          </button>
          <button v-else class="btn-secondary mt-3" :disabled="busy || recoveringSubscription" @click="doPreflight">{{ t('grace.recheck') }}</button>
        </div>

        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <div class="flex gap-3">
          <button class="btn-secondary flex-1" @click="step = 2">上一步</button>
          <button class="btn-primary flex-1" :disabled="busy || recoveringSubscription || recoveryPending || needsSubscriptionRecovery || alreadySatisfied || !canRedeem" @click="doRedeem">
            {{ busy ? '提交中…' : alreadySatisfied ? '当前套餐已满足' : '兑换' }}
          </button>
        </div>
      </div>

      <!-- 4 result -->
      <div v-show="step === 4" class="card space-y-4">
        <h2 class="text-xl font-bold text-ink">兑换进度</h2>

        <div class="flex flex-wrap items-center gap-2">
          <el-tag :type="statusTagType(resultStatus)" size="large">{{ resultStatus || '—' }}</el-tag>
          <span v-if="resultStage" class="text-sm text-muted mono">阶段 {{ resultStage }}</span>
          <span v-if="polling" class="text-sm text-muted">
            <span class="inline-block animate-pulse">●</span> 实时轮询中（约 3s）
          </span>
          <span v-else-if="isTerminal(resultStatus)" class="text-sm" :class="resultStatus === 'completed' ? 'text-good' : 'text-muted'">
            已结束
          </span>
        </div>

        <!-- 客户自过码（browser_native）：支付需要在本机完成人机/3DS 验证时才出现 -->
        <div v-if="isNativeCaptcha" class="rounded-xl border p-4 space-y-3" style="border-color: var(--warn, #d97706); background: var(--warn-soft, #fef3c7)">
          <div class="text-sm" style="color: var(--warn, #b45309)">{{ t('nativeCaptcha.prompt') }}</div>
          <!-- 180s 倒计时：到点禁用按钮并提示失效 -->
          <div v-if="captchaExpiresAt && !captchaTerminal" class="text-sm font-medium" :class="captchaTimedOut ? 'text-err' : ''" style="color: var(--warn, #b45309)">
            <template v-if="!captchaTimedOut">{{ t('nativeCaptcha.countdown', { s: captchaRemainSec }) }}</template>
            <template v-else>{{ t('nativeCaptcha.timeout') }}</template>
          </div>
          <button class="btn-primary w-full" :disabled="captchaDisabled" @click="startNativeCaptcha">
            {{ captchaBusy ? t('nativeCaptcha.processing') : t('nativeCaptcha.button') }}
          </button>
          <div v-if="captchaError" class="alert alert-error">{{ captchaError }}</div>
        </div>

        <div class="rounded-xl bg-soft p-3 text-sm space-y-2">
          <div class="flex justify-between gap-3 items-center">
            <span class="text-muted shrink-0">兑换账号</span>
            <span class="mono text-ink text-right break-all">{{ displayResultEmail || '—' }}</span>
          </div>
          <div class="flex justify-between gap-3 items-center">
            <span class="text-muted shrink-0">银行卡</span>
            <span class="mono text-ink">
              <template v-if="resultCardLastFour">•••• {{ resultCardLastFour }}</template>
              <template v-else><span class="text-muted">开卡后显示尾号</span></template>
            </span>
          </div>
        </div>

        <div v-if="resultMessage" class="rounded-xl bg-soft p-3 text-sm text-ink">
          {{ resultMessage }}
        </div>

        <!-- 进度步骤条（由 stage / events 推导） -->
        <div class="grid grid-cols-4 gap-2 text-center text-xs">
          <div
            v-for="p in progressSteps"
            :key="p.key"
            class="rounded-lg border px-2 py-2"
            :class="p.active ? 'border-primary bg-primary/10 text-ink font-semibold' : 'border-brd text-muted'"
          >
            {{ p.label }}
          </div>
        </div>

        <!-- 时间线明细（卡台 events） -->
        <div v-if="timeline.length" class="space-y-0">
          <div class="text-sm font-medium text-ink mb-2">处理明细</div>
          <ol class="space-y-3 border-l-2 pl-4" style="border-color: var(--brd)">
            <li v-for="(ev, idx) in timeline" :key="ev.id || idx" class="relative">
              <span
                class="absolute -left-[1.35rem] top-1 h-2.5 w-2.5 rounded-full"
                :style="{ background: eventDot(ev.category) }"
              />
              <div class="flex flex-wrap items-baseline gap-2">
                <b class="text-sm text-ink">{{ stepLabel(ev.step) }}</b>
                <el-tag size="small" :type="categoryTag(ev.category)">{{ ev.category || 'pending' }}</el-tag>
                <span class="text-xs text-subtle">{{ fmtTime(ev.created_at) }}</span>
              </div>
              <p class="text-sm text-muted mt-0.5">
                {{ ev.public_message || ev.to_status || '—' }}
              </p>
            </li>
          </ol>
        </div>
        <div v-else-if="polling" class="text-sm text-muted">
          已提交，等待卡台返回步骤明细…
        </div>

        <details class="text-xs text-muted">
          <summary class="cursor-pointer select-none">原始响应（调试）</summary>
          <pre class="rounded-xl bg-soft p-4 overflow-auto max-h-48 mt-2">{{ resultPretty }}</pre>
        </details>

        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <div v-if="isTerminal(resultStatus) && resultStatus !== 'completed'" class="alert alert-error">{{ t('rp.failedNote') }}</div>
        <div v-if="resultStatus === 'completed'" class="alert alert-success">{{ successNoteText }}</div>
        <button class="btn-secondary" @click="resetAll">再兑一张</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { isXPremiumPlan, xPremiumCredential } from '../../lib/x-premium'
import { isGrokPlan } from '../../lib/grok'
import { geminiCredentialFor, preflightSkippable, type GeminiDetect, type GeminiMode } from '../../lib/gemini-login'
import GeminiCredentialForm from '../../components/GeminiCredentialForm.vue'
import GeminiDetectNote from '../../components/GeminiDetectNote.vue'
import { cdkTargetPlan, credProductForPlan, normalizeCredential } from '../../lib/cred-product'
import { parseSessionJsonLenient } from '../../lib/batch-session'
import { forceCloseStripeChallenge } from '../../lib/stripe-challenge'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import UserPageHeader from '../../components/UserPageHeader.vue'
import RedeemModeTabs from '../../components/RedeemModeTabs.vue'
import { dialog } from '../../lib/dialog'
import { planLabel, planSatisfied as isSatisfied, productDisplayName } from '../../lib/plan'
// 东方意象七主题的展示外壳（移植自 autocard，原作者授权开源使用，2026-11-17）
import RedeemPresentation from '../../redeem-presentation/components/RedeemPresentation.vue'
import { mythicPresentation, rechargeCard, rechargePhase, type RechargeAppearanceInput } from '../../redeem-presentation/adapter'
import { publicContent } from '../../redeem-presentation/utils/publicPresentation'

const { t } = useI18n({ useScope: 'global' })
const route = useRoute()
const router = useRouter()
const publicShell = ref<InstanceType<typeof RedeemPresentation> | null>(null)
const steps = computed(() => [t('hero.steps.preview'), t('hero.steps.cred'), t('hero.steps.redeem'), t('hero.steps.result')])
const step = ref(1)
const busy = ref(false)
const recoveringSubscription = ref(false)
const recoveryPending = ref(false)
let preflightSequence = 0
const error = ref('')
const code = ref('')
const previewInfo = ref<any>(null)
const redemptionToken = ref('')
const preflightToken = ref('')
// Grok 码不产预检票：预检通过后兑换直接带这份登录态（卡台按码上的产品分流）。
const grokSession = ref('')
const grokBlockingReason = ref('')
// Gemini：登录方式（贴 cookie / 账号密码登录换 cookie，凭据都落在 sessionRaw）+ 检查凭证回的账号探测与实价。
const geminiMode = ref<GeminiMode>('cookie')
const geminiDetect = ref<GeminiDetect | null>(null)
const geminiPrices = ref<unknown[]>([])
const credMode = ref<'session' | 'mailbox'>('session')
const sessionRaw = ref('')
const email = ref('')
const password = ref('')
/** 预检成功后的账号/订阅摘要（与卡台 GPT 直充 preflight 字段对齐） */
const account = ref({
  checked: false,
  email: '',
  currentPlan: '',
  xSubscriptionType: '', // Grok：X 订阅等级(Premium/…)，首月半价资格来源
  subscriptionHasActive: null as boolean | null,
  subscriptionActiveUntil: '',
  canPurchaseAt: '',
  subscriptionWillRenew: null as boolean | null,
  subscriptionRecoveryRequired: false,
  subscriptionIsDelinquent: null as boolean | null,
  lastPayment: null as any,
  paymentMethod: null as any,
})
const resultStatus = ref('')
const resultStage = ref('')
const resultMessage = ref('')
const resultEmail = ref('')
const resultCardLastFour = ref('')
const resultBody = ref<any>(null)
const timeline = ref<any[]>([])
const polling = ref(false)
let pollTimer: any = null
const displayResultEmail = computed(() => resultEmail.value || account.value.email || '')

// 客户自过码（browser_native，Design A）：上游 stage=native_captcha 时，
// 让兑换者在自己浏览器里加载官方 Stripe.js 并对原 PaymentIntent 跑 handleNextAction。
// ★clientSecret 只在内存里流转，绝不写 URL / localStorage / console★。
//
// ACC 契约（卡台透传）：
//  - params.expiresAt：ms epoch，窗口 180 秒，到点即失效（未扣款）。
//  - complete 回传 captcha:{granted,retryAllowed,attemptsLeft,exhausted,expired,piStatus}。
//    granted=成功交付；retryAllowed=还能再试(共 1 次重试)；
//    exhausted=两次都没过→本单终态失败(未扣款)；expired=180s 超时→终态(未扣款)。
const captchaBusy = ref(false)
const captchaError = ref('')
const captchaTerminal = ref(false) // exhausted / expired：永久禁用按钮
const captchaExpiresAt = ref(0) // ms epoch（上游 180s 窗口）
const captchaNow = ref(Date.now())
let captchaTimer: any = null
// 到点强制收尾时 +1：进行中的那次验证作废，后续步骤（含回传 complete）一律不再执行。
let captchaGen = 0
const isNativeCaptcha = computed(
  () => String(resultStage.value || '').toLowerCase() === 'native_captcha',
)
const captchaRemainSec = computed(() => {
  if (!captchaExpiresAt.value) return 0
  return Math.max(0, Math.ceil((captchaExpiresAt.value - captchaNow.value) / 1000))
})
const captchaTimedOut = computed(
  () => captchaExpiresAt.value > 0 && captchaExpiresAt.value - captchaNow.value <= 0,
)
const captchaDisabled = computed(
  () => captchaBusy.value || captchaTerminal.value || captchaTimedOut.value,
)

function startCaptchaTicker() {
  if (captchaTimer) return
  captchaNow.value = Date.now()
  captchaTimer = setInterval(() => {
    captchaNow.value = Date.now()
    if (captchaTimedOut.value) {
      stopCaptchaTicker()
      if (!captchaTerminal.value) expireCaptchaNow()
    }
  }, 1000)
}
function stopCaptchaTicker() {
  if (captchaTimer) {
    clearInterval(captchaTimer)
    captchaTimer = null
  }
}
// 180 秒到点强制收尾：clientSecret 在 Stripe 侧不随 180 秒失效，
// 验证浮窗还开着时兑换者点完 Stripe 照样扣款，而订单已按「未扣款」判失败。
// 到点即移除 Stripe 验证浮窗、作废进行中的尝试、永久禁用按钮。
function expireCaptchaNow() {
  captchaGen++
  forceCloseStripeChallenge()
  stripeJsPromise = null // Stripe.js 已卸掉，下次需要时重新加载
  captchaTerminal.value = true
  captchaError.value = t('nativeCaptcha.timeout')
  if (captchaBusy.value) {
    captchaBusy.value = false
    startPoll()
  }
}
function resetCaptchaState() {
  stopCaptchaTicker()
  captchaBusy.value = false
  captchaError.value = ''
  captchaTerminal.value = false
  captchaExpiresAt.value = 0
}
// expiresAt 可能是 ms 或 s；<1e12 视为秒，补成毫秒。
function applyCaptchaExpiry(p: any) {
  let exp = Number(p?.expiresAt ?? p?.expires_at ?? 0)
  if (!Number.isFinite(exp) || exp <= 0) return
  if (exp < 1e12) exp *= 1000
  captchaExpiresAt.value = exp
  startCaptchaTicker()
}

let stripeJsPromise: Promise<any> | null = null
function loadStripeJs(): Promise<any> {
  const w = window as any
  if (w.Stripe) return Promise.resolve(w.Stripe)
  if (stripeJsPromise) return stripeJsPromise
  stripeJsPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[src="https://js.stripe.com/v3/"]',
    ) as HTMLScriptElement | null
    if (existing) {
      if (w.Stripe) return resolve(w.Stripe)
      existing.addEventListener('load', () => resolve(w.Stripe))
      existing.addEventListener('error', () => reject(new Error('stripe_js_load_failed')))
      return
    }
    const s = document.createElement('script')
    s.src = 'https://js.stripe.com/v3/'
    s.async = true
    s.onload = () => resolve(w.Stripe)
    s.onerror = () => reject(new Error('stripe_js_load_failed'))
    document.head.appendChild(s)
  })
  return stripeJsPromise
}

async function fetchCaptchaParams(): Promise<{ ok: boolean; p: any; msg?: string }> {
  const tok = redemptionToken.value
  const url = tok
    ? '/api/v1/public/cdk/native-captcha/params?token=' + encodeURIComponent(tok)
    : '/api/v1/public/cdk/native-captcha/params?code=' + encodeURIComponent(code.value.trim())
  const { r, data } = await api(url)
  if (!r.ok) return { ok: false, p: null, msg: data?.error || data?.msg || data?.message }
  return { ok: true, p: (data && (data.data || data)) || {} }
}

// 进入 native_captcha 阶段后，预取一次仅为驱动倒计时；不保留 clientSecret（局部变量即弃）。
async function prefetchCaptchaExpiry() {
  try {
    const res = await fetchCaptchaParams()
    if (res.ok) applyCaptchaExpiry(res.p)
  } catch {
    /* best-effort：取不到就等用户点按钮时再取 */
  }
}

watch(
  isNativeCaptcha,
  (v) => {
    if (v) {
      if (!captchaExpiresAt.value && !captchaTerminal.value) void prefetchCaptchaExpiry()
    } else {
      stopCaptchaTicker()
    }
  },
  { immediate: true },
)

// 读 complete 回传的 captcha 判定，驱动按钮/提示状态。
// ★卡台把判定【平铺】进 data（granted/retry_allowed/attempts_left/exhausted/expired），不是嵌套 captcha 对象★，
// 且用 snake_case；这里读平铺并兼容 camelCase，避免对不上导致整段被跳过。
function handleCaptchaResult(cdata: any) {
  const d = (cdata && (cdata.data || cdata)) || null
  if (!d || typeof d !== 'object') return
  const granted = d.granted
  const exhausted = d.exhausted
  const expired = d.expired
  const retryAllowed = d.retry_allowed ?? d.retryAllowed
  const attemptsLeft = d.attempts_left ?? d.attemptsLeft
  // 旧卡台无这些字段（全 undefined）：交给轮询收敛
  if (granted === undefined && exhausted === undefined && expired === undefined && retryAllowed === undefined) return
  if (granted) {
    captchaError.value = ''
    return
  }
  if (exhausted) {
    captchaTerminal.value = true
    stopCaptchaTicker()
    captchaError.value = t('nativeCaptcha.exhausted')
    return
  }
  if (expired) {
    captchaTerminal.value = true
    stopCaptchaTicker()
    captchaError.value = t('nativeCaptcha.expiredResult')
    return
  }
  if (retryAllowed) {
    const n = Number(attemptsLeft)
    captchaError.value =
      Number.isFinite(n) && n > 0 ? t('nativeCaptcha.retry', { n }) : t('nativeCaptcha.failed')
    return
  }
  // 无明确标志：不改按钮，等轮询
}

async function startNativeCaptcha() {
  if (captchaDisabled.value) return
  const gen = captchaGen
  const stale = () => gen !== captchaGen // 已到点强制收尾：本次尝试作废
  captchaError.value = ''
  captchaBusy.value = true
  // 过码期间暂停轮询，避免状态来回跳；结束后 startPoll() 恢复。
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  polling.value = false
  try {
    const tok = redemptionToken.value
    const params = await fetchCaptchaParams()
    if (stale()) return
    if (!params.ok) {
      captchaError.value = params.msg || t('nativeCaptcha.loadFailed')
      return
    }
    const p = params.p
    applyCaptchaExpiry(p)
    if (captchaTimedOut.value) {
      captchaError.value = t('nativeCaptcha.timeout')
      return
    }
    const pk = String(p.publishableKey || p.publishable_key || '')
    const clientSecret = String(p.clientSecret || p.client_secret || '')
    const piId = String(p.paymentIntentId || p.payment_intent_id || '')
    if (!pk || !clientSecret) {
      captchaError.value = t('nativeCaptcha.loadFailed')
      return
    }
    const StripeCtor = await loadStripeJs()
    if (stale()) return
    if (typeof StripeCtor !== 'function') {
      captchaError.value = t('nativeCaptcha.loadFailed')
      return
    }
    const stripe = StripeCtor(pk)
    // 本地跑 handleNextAction；无论本地成功/报错，都回传 complete，
    // 由卡台(ACC)按 PI 真相计数（这是尝试次数/granted 的唯一真相源）。
    try {
      const retrieved = await stripe.retrievePaymentIntent(clientSecret)
      if (stale()) return
      const pi = retrieved?.paymentIntent
      if (pi && piId && pi.id !== piId) {
        // 安全中止：PI 不匹配不回传，不计失败次数。
        captchaError.value = t('nativeCaptcha.mismatch')
        return
      }
      if (pi && (pi.status === 'requires_action' || pi.status === 'requires_source_action')) {
        if (captchaTimedOut.value) return expireCaptchaNow()
        await stripe.handleNextAction({ clientSecret })
        if (stale()) return
        await stripe.retrievePaymentIntent(clientSecret)
      }
    } catch {
      /* 本地异常也回传 complete，由卡台核验 PI 真相 */
    }
    if (stale()) return
    // 回传卡台推进订单（只带 token/code，绝不带 clientSecret）
    const { data: cdata } = await api('/api/v1/public/cdk/native-captcha/complete', {
      method: 'POST',
      body: JSON.stringify(tok ? { token: tok } : { code: code.value.trim() }),
    })
    if (stale()) return
    handleCaptchaResult(cdata)
  } catch (e: any) {
    if (stale()) return
    captchaError.value = e && e.message ? String(e.message) : t('nativeCaptcha.failed')
  } finally {
    // 已到点强制收尾的尝试：expireCaptchaNow 已复位按钮并恢复轮询，这里不再动
    if (!stale()) {
      captchaBusy.value = false
      // 恢复轮询，让后续状态（completed / declined 等）正常收敛；
      // 终态(exhausted/expired)按钮由 captchaDisabled 维持禁用，不受轮询影响。
      startPoll()
    }
  }
}

const PROGRESS_KEY = 'cdk_redeem_progress_v1'
const nowTick = ref(Date.now())
let nowTimer: any = null

const deviceId = (() => {
  const k = 'cdk_device_id'
  let v = localStorage.getItem(k)
  if (!v) {
    v = 'web-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
    localStorage.setItem(k, v)
  }
  return v
})()

function saveProgress() {
  try {
    const payload = {
      step: step.value,
      code: code.value,
      redemptionToken: redemptionToken.value,
      preflightToken: preflightToken.value,
      previewInfo: previewInfo.value,
      account: account.value,
      resultStatus: resultStatus.value,
      resultStage: resultStage.value,
      resultMessage: resultMessage.value,
      resultEmail: resultEmail.value,
      resultCardLastFour: resultCardLastFour.value,
      resultBody: resultBody.value,
      timeline: timeline.value,
      recoveryPending: recoveryPending.value,
      savedAt: Date.now(),
    }
    sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(payload))
  } catch {
    /* ignore quota */
  }
}

function loadProgress(): boolean {
  try {
    const raw = sessionStorage.getItem(PROGRESS_KEY)
    if (!raw) return false
    const p = JSON.parse(raw)
    if (!p || typeof p !== 'object') return false
    // 超过 7 天丢弃
    if (p.savedAt && Date.now() - Number(p.savedAt) > 7 * 24 * 3600 * 1000) {
      sessionStorage.removeItem(PROGRESS_KEY)
      return false
    }
    if (p.code) code.value = String(p.code)
    if (p.redemptionToken) redemptionToken.value = String(p.redemptionToken)
    if (p.preflightToken) preflightToken.value = String(p.preflightToken)
    if (p.previewInfo) previewInfo.value = p.previewInfo
    if (p.account && typeof p.account === 'object') {
      account.value = {
        checked: !!p.account.checked,
        email: String(p.account.email || ''),
        currentPlan: String(p.account.currentPlan || ''),
        subscriptionHasActive:
          typeof p.account.subscriptionHasActive === 'boolean' ? p.account.subscriptionHasActive : null,
        subscriptionActiveUntil: String(p.account.subscriptionActiveUntil || ''),
        canPurchaseAt: String(p.account.canPurchaseAt || ''),
        subscriptionWillRenew:
          typeof p.account.subscriptionWillRenew === 'boolean' ? p.account.subscriptionWillRenew : null,
        subscriptionRecoveryRequired: p.account.subscriptionRecoveryRequired === true,
        subscriptionIsDelinquent: typeof p.account.subscriptionIsDelinquent === 'boolean' ? p.account.subscriptionIsDelinquent : null,
        lastPayment: p.account.lastPayment || null,
        paymentMethod: p.account.paymentMethod || null,
      }
    }
    recoveryPending.value = p.recoveryPending === true
    if (p.resultStatus) resultStatus.value = String(p.resultStatus)
    if (p.resultStage) resultStage.value = String(p.resultStage)
    if (p.resultMessage) resultMessage.value = String(p.resultMessage)
    if (p.resultEmail) resultEmail.value = String(p.resultEmail)
    if (p.resultCardLastFour) resultCardLastFour.value = String(p.resultCardLastFour)
    if (p.resultBody) resultBody.value = p.resultBody
    if (Array.isArray(p.timeline)) timeline.value = p.timeline
    const s = Number(p.step) || 1
    // 已提交兑换：恢复结果页
    if (redemptionToken.value && s >= 4) {
      step.value = 4
      return true
    }
    // 预检完成：恢复确认页（含订阅摘要）
    if (preflightToken.value && s === 3) {
      step.value = 3
      return true
    }
    if (s >= 1 && s <= 4) {
      step.value = s
      return s > 1
    }
  } catch {
    /* ignore */
  }
  return false
}

function clearProgress() {
  try {
    sessionStorage.removeItem(PROGRESS_KEY)
  } catch {
    /* ignore */
  }
}

watch(
  [step, code, redemptionToken, preflightToken, previewInfo, account, recoveryPending, resultStatus, resultStage, resultMessage, resultBody, timeline],
  () => saveProgress(),
  { deep: true },
)

const resultPretty = computed(() => JSON.stringify(resultBody.value, null, 2))

const targetPlan = computed(() => {
  // 新版卡台预览带 product：补上产品前缀再判（裸 premium_monthly 两家都有；Claude/Devin/Hermes 裸键会被 GPT 判据误认）。
  // 已兑换恢复进度（tryResumeByCode）跳过了 previewInfo，此时从 resultBody.order 兜底读 plan/product，避免卡面与完成提示误落回 ChatGPT。
  const order = resultBody.value?.order || resultBody.value?.data?.order || resultBody.value?.data || resultBody.value || {}
  return cdkTargetPlan(
    previewInfo.value?.plan || previewInfo.value?.plan_type || order.plan || order.plan_type,
    previewInfo.value?.product || order.product,
  )
})
const successNoteText = computed(() => {
  const product = productDisplayName(targetPlan.value)
  return product ? t('rp.successNote', { product }) : t('rp.successNoteGeneric')
})
const isGrok = computed(() => isGrokPlan(targetPlan.value) && !isXPremiumPlan(targetPlan.value))
// 凭据式产品：卡台不产预检票，兑换时直接带登录态 credential（复用 grokSession/grokBlockingReason 做凭据 holder）。
// 值同时是 i18n 命名空间（<key>.credential/hint/placeholder/invalid、rp.<key>Label）。
const credProduct = computed(() => credProductForPlan(targetPlan.value))
const isCredProduct = computed(() => !!credProduct.value)
// 预检回来的当前档位补上产品前缀再给 planLabel（裸 pro 会被渲染成 GPT 的 Pro 20x）。
const currentPlanKey = computed(() => {
  const cur = String(account.value.currentPlan || '')
  const p = credProduct.value
  if (!cur || !p || cur.toLowerCase().startsWith(p + '_')) return cur
  return p + '_' + cur
})
// GPT(非凭据式产品、非 X)：凭 Session 充值,展示「获取 Session」4 步图文教程
const isGpt = computed(() => !isCredProduct.value && !isXPremiumPlan(targetPlan.value))
// GPT / X：必须有预检票；Grok/Gemini：预检通过且没有阻塞项即可。
const canRedeem = computed(() => isCredProduct.value ? !!grokSession.value && !grokBlockingReason.value : !!preflightToken.value)

const subscriptionStatusText = computed(() => {
  if (account.value.subscriptionHasActive === true) return '有效'
  if (
    account.value.subscriptionHasActive === false
    || String(account.value.currentPlan).toLowerCase() === 'free'
  ) {
    return '已到期 / 免费版'
  }
  return '上游未提供'
})

const subscriptionStatusTag = computed(() => {
  if (account.value.subscriptionHasActive === true) return 'success'
  if (account.value.subscriptionHasActive === false) return 'info'
  return 'info'
})

const renewalStatusText = computed(() => {
  if (account.value.subscriptionWillRenew === true) return '到期后自动续费'
  if (account.value.subscriptionWillRenew === false) return '到期后不续费'
  return '上游未提供'
})

const subscriptionRemaining = computed(() =>
  remainingTime(account.value.subscriptionActiveUntil, nowTick.value),
)

const lastPaymentAtText = computed(() => {
  const lp = account.value.lastPayment
  if (!lp) return '上游未提供'
  const at = lp.paidAt || lp.paid_at || lp.created || lp.created_at
  return at ? fmtTime(at) : '上游未提供'
})

const lastPaymentText = computed(() => {
  const lp = account.value.lastPayment
  if (!lp) return '上游未提供'
  const amount = formatPaymentAmount(lp.amountMinor ?? lp.amount_minor, lp.currency)
  const status = String(lp.status || '').toLowerCase() === 'paid' ? '已支付' : (lp.status || '上游未提供')
  return amount ? `${amount} · ${status}` : status
})

const paymentMethodText = computed(() => {
  const method = account.value.paymentMethod
  if (!method) return '上游未提供'
  const brand = String(method.brand || method.type || '').toUpperCase()
  const last4 = method.last4 || method.last_4
  const label = [brand, last4 ? `**** ${last4}` : ''].filter(Boolean).join(' ')
  const expMonth = method.expMonth || method.exp_month
  const expYear = method.expYear || method.exp_year
  const expiry = expMonth && expYear
    ? `卡片到期 ${String(expMonth).padStart(2, '0')}/${expYear}`
    : ''
  const isDefault = method.isDefault ?? method.is_default
  return [label, expiry, isDefault ? '默认支付方式' : ''].filter(Boolean).join(' · ') || '上游未提供'
})

const needsSubscriptionRecovery = computed(() => account.value.checked &&
  (account.value.subscriptionRecoveryRequired || account.value.subscriptionIsDelinquent === true))

function invalidatePreflight() {
  preflightSequence++
  preflightToken.value = ''
  grokSession.value = ''
  grokBlockingReason.value = ''
  geminiDetect.value = null
  geminiPrices.value = []
  recoveryPending.value = false
  clearAccount()
}
watch([code, sessionRaw, email, password, credMode], invalidatePreflight, { flush: 'sync' })

const alreadySatisfied = computed(() => {
  if (!account.value.checked || !targetPlan.value) return false
  if (account.value.subscriptionHasActive === false) return false
  return planSatisfied(account.value.currentPlan, targetPlan.value)
})

const alreadySatisfiedHint = computed(() => {
  const plan = planLabel(targetPlan.value)
  const until = account.value.canPurchaseAt || account.value.subscriptionActiveUntil
  if (until && account.value.subscriptionWillRenew === true) {
    return `账号已有 ${plan} 或更高套餐，当前周期至 ${fmtTime(until)} 并会自动续费，取消并到期前不能重复购买。`
  }
  if (until && account.value.subscriptionWillRenew === false) {
    return `账号已有 ${plan} 或更高套餐，最早可在 ${fmtTime(until)} 后再次购买。`
  }
  if (until) {
    return `账号已有 ${plan} 或更高套餐，当前周期至 ${fmtTime(until)}，暂不能重复购买。`
  }
  return `账号已有 ${plan} 或更高套餐，本次不能重复购买。`
})

// 档位判定（可读名 / 是否已满足）抽到 lib/plan.ts：那是纯函数、有单测钉着，
// 且「绑卡档不能被判成已满足」这条与卡台后端同源。planLabel 直接复用导入的实现；
// planSatisfied 在这里只做一层薄封装，把「当前码的 plan_flow」喂给纯函数。
function planSatisfied(currentPlan: string, requestedPlan: string) {
  return isSatisfied(currentPlan, requestedPlan, previewInfo.value?.plan_flow)
}

function remainingTime(value: string, timestamp = Date.now()) {
  const expiresAt = Date.parse(value || '')
  if (!Number.isFinite(expiresAt)) return '—'
  const minutes = Math.max(0, Math.ceil((expiresAt - timestamp) / 60000))
  if (minutes <= 0) return '已到期'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const restMinutes = minutes % 60
  if (days > 0) return `${days} 天 ${hours} 小时`
  if (hours > 0) return `${hours} 小时 ${restMinutes} 分钟`
  return `${restMinutes} 分钟`
}

function formatPaymentAmount(value: unknown, currency: unknown) {
  if (value === null || value === undefined || value === '') return ''
  const amount = Number(value)
  const code = String(currency || '').toUpperCase()
  if (!Number.isFinite(amount)) return ''
  let digits = 2
  if (code) {
    try {
      digits =
        new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).resolvedOptions()
          .maximumFractionDigits ?? 2
    } catch {
      /* use two decimals */
    }
  }
  return `${code ? `${code} ` : ''}${(amount / 10 ** digits).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

function applyAccountFromPreflight(data: any) {
  const body = data?.data && typeof data.data === 'object' ? data.data : data || {}
  account.value = {
    checked: true,
    email: String(body.email || body.account_email || ''),
    currentPlan: String(body.currentPlan || body.current_plan || body.plan || ''),
    xSubscriptionType: String(body.x_subscription_type || ''),
    subscriptionHasActive:
      typeof body.subscription_has_active === 'boolean' ? body.subscription_has_active : null,
    subscriptionActiveUntil: String(body.subscription_active_until || ''),
    canPurchaseAt: String(body.can_purchase_at || body.subscription_active_until || ''),
    subscriptionWillRenew:
      typeof body.subscription_will_renew === 'boolean' ? body.subscription_will_renew : null,
    subscriptionRecoveryRequired: body.subscription_recovery_required === true,
    // 用户明确确认后处理宽限期订阅，再读取真实状态。
    subscriptionIsDelinquent:
      typeof body.subscription_is_delinquent === 'boolean' ? body.subscription_is_delinquent : null,
    lastPayment: body.last_payment || null,
    paymentMethod: body.payment_method || null,
  }
}

function clearAccount() {
  account.value = {
    checked: false,
    email: '',
    currentPlan: '',
    subscriptionHasActive: null,
    subscriptionActiveUntil: '',
    canPurchaseAt: '',
    subscriptionWillRenew: null,
    subscriptionIsDelinquent: null,
    subscriptionRecoveryRequired: false,
    lastPayment: null,
    paymentMethod: null,
  }
}

const TERMINAL = new Set(['completed', 'declined', 'failed_precharge', 'cancelled', 'failed'])

function isTerminal(st: string) {
  return TERMINAL.has(String(st || '').toLowerCase())
}

function statusTagType(st: string) {
  const s = String(st || '').toLowerCase()
  if (s === 'completed') return 'success'
  if (['declined', 'failed_precharge', 'cancelled', 'failed'].includes(s)) return 'danger'
  if (['review', 'pending', 'card_open_review', 'card_recharge_review'].includes(s)) return 'warning'
  return 'info'
}

function categoryTag(c: string) {
  if (c === 'success' || c === 'completed') return 'success'
  if (c === 'failed' || c === 'error') return 'danger'
  if (c === 'warning') return 'warning'
  return 'info'
}

function eventDot(c: string) {
  if (c === 'success' || c === 'completed') return 'var(--good, #16a34a)'
  if (c === 'failed' || c === 'error') return 'var(--err, #dc2626)'
  if (c === 'warning') return 'var(--warn, #d97706)'
  return 'var(--primary, #2563eb)'
}

function stepLabel(stepKey: string) {
  const map: Record<string, string> = {
    queued: '排队受理',
    credential_check: '凭证校验',
    pricing: '计价',
    checkout: '开卡/绑卡',
    payment: '支付扣款',
    subscription: '订阅生效',
    invoice: '账单',
    renewal: '续费处理',
    reconcile: '对账确认',
    completed: '完成',
  }
  return map[stepKey] || stepKey || '处理中'
}

function fmtTime(v: any) {
  if (!v) return ''
  try {
    const d = new Date(v)
    if (Number.isNaN(d.getTime())) return String(v)
    return d.toLocaleString()
  } catch {
    return String(v)
  }
}

/** 粗粒度进度条：受理 → 开卡/资金 → 支付 → 开通 */
const progressSteps = computed(() => {
  const keys = [
    { key: 'accept', label: '受理' },
    { key: 'card', label: '开卡/资金' },
    { key: 'pay', label: '支付' },
    { key: 'done', label: '开通' },
  ]
  const st = String(resultStatus.value || '').toLowerCase()
  const stage = String(resultStage.value || '').toLowerCase()
  let idx = 0
  if (st === 'completed') idx = 3
  else if (['declined', 'failed_precharge', 'cancelled', 'failed'].includes(st)) {
    // 停在失败前最远一步
    if (stage.includes('pay') || stage.includes('checkout') || stage.includes('subscription')) idx = 2
    else if (stage.includes('card') || stage.includes('fund')) idx = 1
    else idx = 0
  } else if (stage.includes('subscription') || stage.includes('paid') || stage.includes('invoice')) idx = 2
  else if (stage.includes('dispatch') || stage.includes('payment') || stage.includes('checkout') || stage.includes('spend')) idx = 2
  else if (stage.includes('card') || stage.includes('fund') || stage.includes('await')) idx = 1
  else if (timeline.value.some((e) => ['payment', 'subscription', 'checkout'].includes(e.step))) idx = 2
  else if (timeline.value.length) idx = 1
  return keys.map((k, i) => ({ ...k, active: i <= idx }))
})

function extractCardLastFour(order: any): string {
  const last = String(order?.card_last_four || '').trim()
  if (/^\d{4}$/.test(last)) return last
  const n = String(order?.card_number || '').replace(/\D/g, '')
  return n.length >= 4 ? n.slice(-4) : ''
}

function applyResultPayload(data: any) {
  resultBody.value = data
  // 卡台公开结构：{ order: {status,stage,message,account_email,card_last_four}, events: [] }
  // 兼容顶层扁平 / data 包裹
  const order = data?.order || data?.data?.order || data?.data || data || {}
  const st =
    order.status ||
    data?.status ||
    data?.data?.status ||
    ''
  const stage = order.stage || data?.stage || data?.data?.stage || ''
  const message =
    order.message ||
    order.user_message ||
    data?.message ||
    data?.user_message ||
    data?.data?.message ||
    ''
  resultStatus.value = st
  resultStage.value = stage
  resultMessage.value = message
  const email = String(order.account_email || order.email || data?.account_email || '').trim()
  if (email) resultEmail.value = email
  const last4 = extractCardLastFour(order)
  if (last4) resultCardLastFour.value = last4

  let events = data?.events || data?.data?.events || order.events || []
  if (!Array.isArray(events)) events = []
  timeline.value = events.slice().sort((a: any, b: any) => {
    const ta = new Date(a.created_at || 0).getTime()
    const tb = new Date(b.created_at || 0).getTime()
    return ta - tb
  })
}

async function api(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers || {})
  headers.set('X-Redemption-Device', deviceId)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const r = await fetch(path, { ...init, headers, credentials: 'include' })
  const text = await r.text()
  let data: any = null
  try { data = text ? JSON.parse(text) : null } catch { data = { raw: text } }
  return { r, data }
}

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
  if (nowTimer) clearInterval(nowTimer)
  stopCaptchaTicker()
})

/** 完整 Session：必须含 sessionToken（JWE）；禁止纯 AT */
function extractSession(raw: string): string {
  const s = raw.trim()
  if (!s) return ''
  // 裸 JWE session-token
  if (!s.startsWith('{') && s.split('.').length >= 5) return s
  // 三段 JWT = 纯 AT → 拒绝
  if (!s.startsWith('{') && s.startsWith('eyJ') && s.split('.').length === 3) return ''
  if (s.startsWith('{')) {
    // 容错:格式化/手改后的多行 JSON 常带尾逗号,严格 JSON.parse 会抛 → 返空误报「请粘贴完整 Session」。
    // parseSessionJsonLenient 清洗后回传**严格合法**的 JSON(后端 Go 也能再 parse)。
    const parsed = parseSessionJsonLenient(s)
    if (!parsed) return ''
    const o = parsed.obj as Record<string, any>
    const st = String(o.sessionToken || o.session_token || o.token?.sessionToken || '').trim()
    if (!st) return ''
    return parsed.canonical
  }
  return s.length > 40 ? s : ''
}

async function tryResumeByCode(cdk: string): Promise<boolean> {
  const { r, data } = await api(
    '/api/v1/public/cdk/result-by-code?code=' + encodeURIComponent(cdk),
  )
  if (!r.ok) return false
  const tok = data?.redemption_token || data?.data?.redemption_token || ''
  if (tok) redemptionToken.value = tok
  applyResultPayload(data)
  if (!resultStatus.value) resultStatus.value = data?.status || data?.order?.status || 'pending'
  step.value = 4
  startPoll()
  return true
}

async function doPreview() {
  if (busy.value || recoveringSubscription.value) return
  invalidatePreflight()
  error.value = ''
  previewInfo.value = null
  if (!code.value.trim()) {
    error.value = '请输入 CDK'
    return
  }
  busy.value = true
  try {
    const cdk = code.value.trim()
    const { r, data } = await api('/api/v1/public/cdk/preview', {
      method: 'POST',
      body: JSON.stringify({ code: cdk }),
    })
    if (!r.ok) {
      const msg = data?.error || data?.msg || data?.message || 'CDK 无效或不可用'
      // 已兑换：尝试用本站绑定恢复进度，而不是卡在第一步
      if (/已兑换|已使用|used|redeemed|consumed|已消耗/i.test(String(msg))) {
        const ok = await tryResumeByCode(cdk)
        if (ok) {
          error.value = ''
          return
        }
      }
      error.value = msg
      return
    }
    // 兼容多种返回结构
    redemptionToken.value = data.redemption_token || data.data?.redemption_token || data.token || ''
    previewInfo.value = data.data || data
    if (isXPremiumPlan(targetPlan.value) || isCredProduct.value) credMode.value = 'session'
    if (!redemptionToken.value) {
      // 有的实现把 token 放在顶层其它字段
      error.value = '未返回 redemption_token，请检查卡台 Base 配置'
      return
    }
    step.value = 2
  } finally {
    busy.value = false
  }
}

async function doPreflight() {
  if (busy.value || recoveringSubscription.value) return
  invalidatePreflight()
  const sequence = preflightSequence
  error.value = ''
  busy.value = true
  try {
    let credential: any
    if (credMode.value === 'session') {
      const session = credProduct.value === 'gemini' ? geminiCredentialFor(geminiMode.value, sessionRaw.value)
        : credProduct.value ? normalizeCredential(credProduct.value, sessionRaw.value)
        : isXPremiumPlan(targetPlan.value) ? xPremiumCredential(sessionRaw.value) : extractSession(sessionRaw.value)
      if (!session) {
        error.value = credProduct.value === 'gemini' && geminiMode.value === 'login' ? t('gemini.loginFirst')
          : credProduct.value ? t(credProduct.value + '.invalid')
          : isXPremiumPlan(targetPlan.value) ? t('xPremium.invalid') : '请粘贴完整 Session JSON（必须含 sessionToken），不能只用 Access Token'
        return
      }
      credential = { mode: 'session', session }
    } else {
      if (!email.value || !password.value) {
        error.value = '请填写邮箱与密码'
        return
      }
      credential = { mode: 'mailbox', email: email.value.trim(), password: password.value }
    }
    const { r, data } = await api('/api/v1/public/cdk/preflight', {
      method: 'POST',
      body: JSON.stringify({
        code: code.value.trim(),
        redemption_token: redemptionToken.value,
        credential,
      }),
    })
    if (sequence !== preflightSequence) return
    // 凭据式产品：老卡台没有该产品的 CDK 预检（PREFLIGHT_UNSUPPORTED）或查号服务暂不可用
    // （PREFLIGHT_UNAVAILABLE）→ 查不了就不查，带着登录态照常进确认页。
    if (isCredProduct.value && !r.ok && preflightSkippable(data)) {
      grokSession.value = credential.session
      grokBlockingReason.value = ''
      step.value = 3
      return
    }
    // 卡台 envelope: { code:0, msg, data:{ email, currentPlan, subscription_*, preflight_token } }
    if (!r.ok || (data && typeof data.code === 'number' && data.code !== 0)) {
      error.value = data?.error || data?.msg || data?.message || '预检失败'
      return
    }
    const body = data?.data && typeof data.data === 'object' ? data.data : data || {}
    if (isCredProduct.value) {
      // Grok/Claude：预检只查账号，没有 preflight_token。blocking_reason 是卡台的拦截判据（登录态失效 / 已有订阅等）。
      grokSession.value = credential.session
      grokBlockingReason.value = String(body.blocking_reason || '')
      geminiDetect.value = body.gemini_detect && typeof body.gemini_detect === 'object' ? body.gemini_detect : null
      geminiPrices.value = Array.isArray(body.gemini_prices) ? body.gemini_prices : []
      applyAccountFromPreflight(data)
      step.value = 3
      return
    }
    preflightToken.value = body.preflight_token || data?.preflight_token || ''
    if (!preflightToken.value) {
      error.value = '未返回 preflight_token'
      return
    }
    applyAccountFromPreflight(data)
    step.value = 3
  } finally {
    busy.value = false
  }
}

async function recoverGraceSubscription() {
  if (busy.value || recoveringSubscription.value || !needsSubscriptionRecovery.value || !preflightToken.value) return
  const token = preflightToken.value, redemption = redemptionToken.value, sequence = preflightSequence
  recoveringSubscription.value = true
  try {
    if (!await dialog.confirm(t('grace.confirm'), { title: t('grace.title'), okText: t('grace.confirmAction'), cancelText: t('grace.dismiss'), danger: true })) return
    if (sequence !== preflightSequence || token !== preflightToken.value || redemption !== redemptionToken.value) return
    preflightToken.value = ''
    recoveryPending.value = true
    try {
      const { r, data } = await api('/api/v1/public/cdk/recover-subscription', {
        method: 'POST', body: JSON.stringify({ redemption_token: redemption, preflight_token: token, confirmed: true }),
      })
      if (sequence !== preflightSequence || redemption !== redemptionToken.value) return
      if (!r.ok || (typeof data?.code === 'number' && data.code !== 0)) throw new Error('recovery_unconfirmed')
      const result = data?.data || data
      if (result?.preflight) {
        applyAccountFromPreflight(result.preflight)
        preflightToken.value = result.preflight.preflight_token || ''
      }
      recoveryPending.value = result?.status !== 'cleared' || !preflightToken.value
      error.value = ''
      dialog.toast(t(recoveryPending.value ? 'grace.pending' : 'grace.done'), recoveryPending.value ? 'warn' : 'ok')
    } catch {
      if (sequence === preflightSequence) error.value = t('grace.refreshFailed')
    }
  } finally { recoveringSubscription.value = false }
}

async function doRedeem() {
  if (busy.value || recoveringSubscription.value || recoveryPending.value || needsSubscriptionRecovery.value || alreadySatisfied.value || !canRedeem.value) return
  error.value = ''
  busy.value = true
  try {
    const client_request_id = 'web-' + deviceId.slice(0, 8) + '-' + Date.now()
    const { r, data } = await api('/api/v1/public/cdk/redeem', {
      method: 'POST',
      body: JSON.stringify(isCredProduct.value
        ? { redemption_token: redemptionToken.value, credential: { mode: 'session', session: grokSession.value }, client_request_id }
        : { redemption_token: redemptionToken.value, preflight_token: preflightToken.value, client_request_id }),
    })
    applyResultPayload(data)
    if (!r.ok && r.status !== 202) {
      error.value = data?.error || data?.msg || data?.message || '兑换被拒绝'
    }
    if (!resultStatus.value) {
      resultStatus.value = r.ok || r.status === 202 ? 'queued' : 'error'
    }
    step.value = 4
    startPoll()
  } finally {
    busy.value = false
  }
}

function startPoll() {
  if (pollTimer) clearInterval(pollTimer)
  if (!redemptionToken.value && !code.value.trim()) {
    polling.value = false
    return
  }
  polling.value = true
  const tick = async () => {
    try {
      let r: Response
      let data: any
      if (redemptionToken.value) {
        ;({ r, data } = await api(
          '/api/v1/public/cdk/result?token=' + encodeURIComponent(redemptionToken.value),
        ))
      } else {
        ;({ r, data } = await api(
          '/api/v1/public/cdk/result-by-code?code=' + encodeURIComponent(code.value.trim()),
        ))
        if (r.ok && data?.redemption_token) {
          redemptionToken.value = data.redemption_token
        }
      }
      if (r.ok) {
        applyResultPayload(data)
        saveProgress()
        if (isTerminal(resultStatus.value)) {
          polling.value = false
          if (pollTimer) clearInterval(pollTimer)
        }
      }
    } catch {
      /* ignore transient network */
    }
  }
  tick()
  pollTimer = setInterval(tick, 3000)
}

onMounted(() => {
  nowTimer = setInterval(() => {
    nowTick.value = Date.now()
  }, 30000)
  const q = String(route.query.cdk || route.query.code || '').trim()
  if (loadProgress()) {
    if (q && code.value.trim() !== q) {
      resetAll()
      code.value = q
    } else if (step.value === 4 && (redemptionToken.value || code.value)) {
      startPoll()
    }
  } else if (q) {
    code.value = q
  }
})

function resetAll() {
  invalidatePreflight()
  if (pollTimer) clearInterval(pollTimer)
  clearProgress()
  step.value = 1
  error.value = ''
  code.value = ''
  previewInfo.value = null
  redemptionToken.value = ''
  preflightToken.value = ''
  clearAccount()
  resultBody.value = null
  resultStatus.value = ''
  resultStage.value = ''
  resultMessage.value = ''
  resultEmail.value = ''
  resultCardLastFour.value = ''
  timeline.value = []
  polling.value = false
  resetCaptchaState()
}

// ── 东方意象展示外壳的状态映射（只读本页现有状态，不改业务流程） ──
const presentationCopy = computed(() => publicContent.value!.copy)
const CRED_PAGES: Record<string, string> = {
  grok: 'https://grok.com/', gemini: 'https://one.google.com/', claude: 'https://claude.ai/',
  devin: 'https://app.devin.ai/', nous: 'https://portal.nousresearch.com/', opencode: 'https://opencode.ai/',
}
const credentialPage = computed(() => credProduct.value
  ? { url: CRED_PAGES[credProduct.value], label: t('rp.open' + credProduct.value.charAt(0).toUpperCase() + credProduct.value.slice(1)) }
  : isXPremiumPlan(targetPlan.value)
      ? { url: 'https://x.com/', label: t('rp.openX') }
      : { url: 'https://chatgpt.com/api/auth/session', label: t('rp.openSession') })
const appearanceVerifyStart = ref<number | null>(null)
watch(busy, (on) => { if (on && step.value === 1) appearanceVerifyStart.value = Date.now() })
function parseTime(v: unknown): number | null {
  const ms = Date.parse(String(v || ''))
  return Number.isFinite(ms) ? ms : null
}
const appearanceInput = computed<RechargeAppearanceInput>(() => {
  const order = resultBody.value?.order || resultBody.value?.data?.order || resultBody.value?.data || resultBody.value || {}
  return {
    step: step.value,
    busy: busy.value,
    code: code.value,
    plan: targetPlan.value,
    identified: !!previewInfo.value || !!targetPlan.value,
    resultStatus: resultStatus.value,
    terminal: isTerminal(resultStatus.value),
    needsAction: isNativeCaptcha.value && !captchaTerminal.value && !captchaTimedOut.value,
    email: account.value.email || resultEmail.value,
    orderId: String(order.order_no || order.order_id || order.id || ''),
    createdAt: parseTime(order.created_at),
    completedAt: isTerminal(resultStatus.value) ? parseTime(order.completed_at || order.finished_at || order.updated_at) : null,
    verificationStartedAt: appearanceVerifyStart.value,
  }
})
const appearancePhase = computed(() => rechargePhase(appearanceInput.value))
const appearanceCard = computed(() => rechargeCard(appearanceInput.value, appearancePhase.value))
const appearanceWorkPhase = computed(() => step.value === 1 ? 'entry' : step.value === 2 ? 'credentials' : step.value === 3 ? 'review' : isNativeCaptcha.value ? 'challenge' : 'task')
</script>

<style scoped>
.text-good { color: var(--good, #16a34a); }
.text-warn { color: var(--warn, #d97706); }
.border-primary { border-color: var(--primary) !important; }
.bg-primary\/10 { background: color-mix(in srgb, var(--primary) 12%, transparent); }
.border-brd { border-color: var(--brd); }
.account-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
  margin: 0;
}
.account-facts > div {
  min-width: 0;
}
.account-facts dt {
  margin: 0;
  font-size: 12px;
  color: var(--ink-3);
}
.account-facts dd {
  margin: 2px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink, #111827);
  word-break: break-all;
}
@media (max-width: 640px) {
  .account-facts { grid-template-columns: 1fr; }
}
</style>

<style scoped>
/* 东方意象展示外壳里本站独有的块（原项目没有对应结构）：沿用外壳工作台的 --w-* 色板与细线风格 */
.rp-second-label { display: block; margin-top: 14px !important; }
.rp-warn { border-left-color: color-mix(in srgb, var(--w-warn, #d8c59b) 70%, transparent) !important; color: var(--w-ink); }
.rp-timeline { margin-top: 18px; border-top: 1px solid var(--w-line); padding-top: 12px; }
.rp-timeline-title, .rp-timeline-wait { font-size: 11px; color: var(--w-muted); margin: 0 0 10px; }
.rp-timeline ol { list-style: none; margin: 0; padding: 0 0 0 14px; border-left: 1px solid var(--w-line); }
.rp-timeline li { position: relative; padding: 0 0 12px; }
.rp-timeline .rp-dot { position: absolute; left: -18px; top: 6px; width: 7px; height: 7px; border-radius: 50%; }
.rp-timeline li > div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
.rp-timeline b { font-size: 12px; font-weight: 500; color: var(--w-ink); }
.rp-timeline small { font-size: 10px; color: var(--w-muted); font-family: ui-monospace, monospace; }
.rp-timeline li > p { margin: 2px 0 0; font-size: 11px; line-height: 1.7; color: var(--w-muted); }
/* GPT 获取 Session 4 步图文教程卡片 */
.gpt-guide-card { border: 1px solid var(--w-line); border-radius: 12px; padding: 14px 16px; background: color-mix(in srgb, var(--w-soft, #f6f1e6) 60%, transparent); }
.gpt-guide-heading { margin: 0 0 12px; font-size: 13px; font-weight: 600; color: var(--w-ink); }
.gpt-guide { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.gpt-guide-step { display: flex; align-items: flex-start; gap: 12px; }
.gpt-guide-num { flex: none; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 600; color: var(--w-ink); background: color-mix(in srgb, var(--primary, #b4884b) 20%, transparent); }
.gpt-guide-body { flex: 1 1 auto; min-width: 0; }
.gpt-guide-title { margin: 0; font-size: 13px; font-weight: 500; color: var(--w-ink); }
.gpt-guide-text { margin: 2px 0 0; font-size: 12px; line-height: 1.6; color: var(--w-muted); }
.gpt-guide-btn { flex: none; align-self: center; white-space: nowrap; font-size: 12px; padding: 5px 12px; border-radius: 8px; border: 1px solid var(--w-line); color: var(--w-ink); text-decoration: none; transition: background .15s; }
.gpt-guide-btn:hover { background: color-mix(in srgb, var(--primary, #b4884b) 14%, transparent); }
@media (max-width: 640px) { .gpt-guide-btn { align-self: flex-start; } }
.rp-debug { margin-top: 14px; font-size: 10px; color: var(--w-muted); }
.rp-debug summary { cursor: pointer; user-select: none; }
.rp-debug pre { margin-top: 8px; max-height: 12rem; overflow: auto; padding: 10px; border: 1px solid var(--w-line); border-radius: 7px; background: var(--w-input); color: var(--w-ink); font-size: 10px; }
</style>
