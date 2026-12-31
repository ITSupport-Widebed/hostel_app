<template>
  <!-- The ads after a scan (31 Dec 2026), set in the PMS (Portfolio > Guest QR > Ads): the pictures share ads.secs, and after ads.skip they can be skipped -->
  <section class="ad" role="dialog" aria-modal="true" :aria-label="w.ad" :lang="lang" @keydown.esc="canSkip && $emit('done')">
    <Transition :name="spent ? 'ad' : 'ad-first'"><div class="ad-slide" :key="slide.id" v-if="slide"><img class="ad-back" :src="slide.img" alt=""><img class="ad-pic" :src="slide.img" :alt="slide.name"></div></Transition>
    <div class="ad-top"><div class="ad-line" aria-hidden="true"><span v-for="(s, i) in good" :key="s.id"><i :style="{ transform: `scaleX(${Math.min(1, Math.max(0, spent / each - i))})` }"></i></span></div>
      <button type="button" ref="skip" v-if="ads.skip < ads.secs" :aria-disabled="!canSkip" @click="canSkip && $emit('done')">{{ canSkip ? w.adSkip : w.adSkipIn.replace('{n}', Math.ceil(ads.skip - spent)) }}</button></div>
    <template v-if="slide?.go"><button type="button" class="ad-go" v-if="slide.go === 'shop'" @click="$emit('shop')">{{ w.adShop }}</button><a class="ad-go" v-else :href="slide.go" target="_blank" rel="noopener">{{ w.adOpen }}</a></template>
  </section>
</template>

<script>
import { WORDS } from '@/lib/guest-words.js';
const WAIT = 4000;   // the pictures get this long to arrive; a slow phone never waits for an ad
export default {
  props: { ads: { type: Object, required: true }, lang: { type: String, default: 'en' } },   // ads = { secs, skip, slides [{ id, img, name, go }] }
  emits: ['done', 'shop'],
  data: () => ({ good: [], spent: 0 }),
  computed: {
    w() { return WORDS[this.lang] || WORDS.en; },
    each() { return this.ads.secs / this.good.length; },
    slide() { return this.good[Math.min(this.good.length - 1, Math.floor(this.spent / this.each))]; },
    canSkip() { return this.spent >= this.ads.skip; }
  },
  async mounted() {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(s); i.onerror = () => r(null); i.src = s.img; setTimeout(r, WAIT, null); });
    const good = (await Promise.all(this.ads.slides.map(load))).filter(Boolean);
    if (this.over) return;
    if (!good.length) { this.$emit('done'); return; }
    this.good = good; this.$nextTick(() => this.$refs.skip?.focus({ preventScroll: true }));
    // Time counts only while the page is on the screen
    let last = performance.now();
    this.timer = setInterval(() => { const now = performance.now(); if (!document.hidden) this.spent += Math.min(1, (now - last) / 1000); last = now; if (this.spent >= this.ads.secs) { clearInterval(this.timer); this.$emit('done'); } }, 100);
  },
  unmounted() { this.over = true; clearInterval(this.timer); }
};
</script>

<style scoped>
.ad { position: absolute; inset: 0; z-index: 6; overflow: hidden; background: #1F1418; color: #fff; font-family: 'Inter Tight Variable', system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif; font-size: 16px; -webkit-tap-highlight-color: transparent; }
.ad-slide, .ad-slide img { position: absolute; inset: 0; width: 100%; height: 100%; }
.ad-pic { object-fit: contain; }
.ad-back { object-fit: cover; filter: blur(28px) brightness(.55); transform: scale(1.15); }   /* fills what a picture of another shape leaves open */
.ad-top { position: absolute; inset: 0 0 auto; display: grid; gap: 12px; padding: calc(12px + env(safe-area-inset-top, 0px)) 14px 40px; background: linear-gradient(rgba(20, 16, 14, .6), transparent); pointer-events: none; }
.ad-line { display: flex; gap: 5px; }
.ad-line span { flex: 1; height: 3px; border-radius: 2px; overflow: hidden; background: rgba(255, 255, 255, .35); }
.ad-line i { display: block; height: 100%; background: #fff; transform-origin: 0 0; transition: transform .1s linear; }
.ad button, .ad-go { font: inherit; font-weight: 600; cursor: pointer; }
.ad-top button { justify-self: end; min-height: 46px; padding: 0 20px; border: 0; border-radius: 23px; background: #fff; color: #1F1418; font-variant-numeric: tabular-nums; pointer-events: auto; transition: background .2s, color .2s; }
.ad-top button[aria-disabled="true"] { background: rgba(20, 16, 14, .72); color: #fff; cursor: default; }
.ad :focus-visible { outline: 3px solid #F0C9B8; outline-offset: 2px; }
.ad-go { position: absolute; left: 20px; right: 20px; bottom: calc(24px + env(safe-area-inset-bottom, 0px)); display: grid; place-items: center; min-height: 56px; border: 0; border-radius: 20px; background: #F0C9B8; color: #4B1528; text-decoration: none; }
.ad-enter-active, .ad-leave-active { transition: transform .5s cubic-bezier(.2, .7, .3, 1); }
.ad-first-enter-active { transition: opacity .35s; } .ad-first-enter-from { opacity: 0; }
.ad-enter-from { transform: translateX(100%); } .ad-leave-to { transform: translateX(-100%); }
@media (prefers-reduced-motion: reduce) { .ad-enter-active, .ad-leave-active, .ad-line i { transition: none; } }
</style>
