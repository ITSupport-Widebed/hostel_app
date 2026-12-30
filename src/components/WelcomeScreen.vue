<template>
  <!-- The first thing a guest sees: the logo with rings going out from it while the page loads, then the welcome (30 Dec 2026) -->
  <div class="wl" role="status">
    <div class="wl-mark"><i v-for="n in 3" :key="n" :style="{ '--n': n - 1 }"></i><img src="/logo-mark.png" alt="Widebed" width="104" height="104"></div>
    <div class="wl-text">
      <p v-if="page" key="hello" :lang="lang"><b>{{ title }}</b><span>{{ w.unit }} {{ page.unit }}</span></p>
      <p v-else key="open" class="wl-wait">Opening…</p>
    </div>
  </div>
</template>

<script>
import { WORDS } from '@/lib/guest-words.js';
export default {
  props: { page: { type: Object, default: null }, lang: { type: String, default: 'en' } },
  computed: {
    w() { return WORDS[this.lang] || WORDS.en; },
    title() { return this.w.hello.replace('{p}', () => this.page.property); }
  }
};
</script>

<style scoped>
.wl { --ease: cubic-bezier(.22, .8, .24, 1); position: absolute; inset: 0; z-index: 5; display: grid; align-content: center; justify-items: center; gap: 30px; padding: 24px; overflow: hidden; background: radial-gradient(110% 55% at 100% 100%, #F4CDBC, rgba(244, 205, 188, 0) 72%), radial-gradient(80% 36% at 0 62%, #F3DCDA, rgba(243, 220, 218, 0)), #F3EDEB; color: #1F1418; text-align: center; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.wl-mark { position: relative; width: 104px; height: 104px; }
.wl-mark img { position: relative; display: block; border-radius: 50%; background: #fff; box-shadow: 0 18px 34px -18px rgba(75, 21, 40, .5); animation: wl-in .8s cubic-bezier(.3, 1.4, .5, 1) backwards; }
.wl-mark i { position: absolute; inset: 0; border: 1.5px solid #7A2B45; border-radius: 50%; opacity: 0; animation: wl-ring 2.7s calc(.35s + var(--n) * .9s) linear infinite; }
.wl-text { display: grid; align-content: start; min-height: 84px; max-width: 100%; }
.wl-text p { margin: 0; }
.wl-text b { display: block; font-size: 28px; font-weight: 500; line-height: 1.15; letter-spacing: -.03em; overflow-wrap: anywhere; text-wrap: balance; animation: wl-up .7s .15s var(--ease) backwards; }
.wl-text span { display: block; margin-top: 8px; font-size: 17px; color: #64565B; animation: wl-up .7s .3s var(--ease) backwards; }
/* Only when the internet is slow */
.wl-wait { font-size: 17px; color: #64565B; animation: wl-up .5s .9s var(--ease) backwards; }
@keyframes wl-in { from { opacity: 0; transform: scale(.6); } }
@keyframes wl-up { from { opacity: 0; transform: translateY(16px); } }
@keyframes wl-ring { 0% { opacity: .5; transform: scale(1); } 100% { opacity: 0; transform: scale(3.4); } }
@media (prefers-reduced-motion: reduce) { .wl * { animation: none !important; } }
</style>
