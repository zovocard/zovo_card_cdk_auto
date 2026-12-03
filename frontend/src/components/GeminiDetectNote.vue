<template>
  <div class="space-y-2">
    <div v-if="!detect" class="alert text-sm" style="background: var(--warn-soft, #fef3c7); color: var(--warn, #b45309); border-color: var(--warn, #d97706)">{{ t('gemini.deletePaymentNote') }}</div>
    <div v-else-if="detect.has_profile" class="alert text-sm" style="background: var(--soft); border-color: var(--brd)">
      {{ t('gemini.detectHasProfile', { region: detect.profile_country || detect.account_country || '—' }) }}
    </div>
    <div v-else class="alert alert-success text-sm">{{ t('gemini.detectNoProfile') }}</div>
    <div v-if="price" class="flex justify-between text-sm">
      <span class="text-muted">{{ t('gemini.priceLabel') }}</span>
      <span class="text-ink text-right">
        <template v-if="price.intro">{{ t('gemini.priceIntro', { intro: price.intro, price: price.price }) }}</template>
        <template v-else>{{ price.price }}</template>
        {{ price.yearly ? t('gemini.perYear') : t('gemini.perMonth') }}
        <span v-if="price.usdCents > 0" class="text-muted">（{{ t('gemini.usdApprox', { amount: '$' + (price.usdCents / 100).toFixed(2) }) }}）</span>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { geminiPriceFor, geminiPriceView, type GeminiDetect } from '../lib/gemini-login'

// Gemini 检查凭证结果：账号支付资料探测（三态，与卡台网页面板一致）+ 本码档位该号的实价。
const props = defineProps<{ detect: GeminiDetect | null; prices: unknown; plan: string }>()
const { t } = useI18n({ useScope: 'global' })
const price = computed(() => {
  const gp = geminiPriceFor(props.prices, props.plan)
  return gp ? geminiPriceView(gp) : null
})
</script>
