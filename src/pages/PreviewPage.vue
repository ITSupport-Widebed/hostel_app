<template>
  <main class="pv"><template v-if="data"><GuestView :key="data.key + data.show + !!page.shop + toShop" :page="page" :start-lang="data.show ? 'en' : ''" :start-view="data.show === 'shop' || toShop ? 'shop' : ''" />
    <AdScreen v-if="data.show === 'ads' && page.ads && seen !== adKey" :key="adKey" :ads="page.ads" @done="seen = adKey" @shop="seen = shopKey = adKey" /></template><p v-else>Waiting for the PMS…</p></main>
</template>

<script>
// The phone preview inside the PMS (Portfolio > Guest QR). The PMS sends the page being edited with postMessage; nothing is read or saved here.
//   to the PMS:   { type: 'guest-preview-ready' }
//   from the PMS: { type: 'guest-preview', key, page, show, unitId, unit, property, place }   show = '' | 'shop' | 'ads': what is being edited; page = the guestPages record; a new key starts again
import AdScreen from '@/components/AdScreen.vue';
import GuestView from '@/components/GuestView.vue';
import { publicPage } from '@/lib/guest-page.js';

const EXTRA = (import.meta.env.VITE_PMS_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const fromPms = o => /^https:\/\/widebed-pms(-[a-z0-9-]+)?\.vercel\.app$/.test(o) || /^http:\/\/localhost:51\d\d$/.test(o) || EXTRA.includes(o);

export default {
  components: { AdScreen, GuestView },
  data: () => ({ data: null, seen: '', shopKey: '' }),
  computed: {
    toShop() { return this.data.show === 'ads' && this.shopKey === this.adKey; },   // an ad's button was pressed
    page() { return publicPage(this.data.page, this.data); }, adKey() { return this.data.key + JSON.stringify(this.page.ads); } },
  mounted() {
    window.addEventListener('message', this.take);
    // Says only "ready", so any parent may hear it
    if (window.parent !== window) window.parent.postMessage({ type: 'guest-preview-ready' }, '*');
  },
  unmounted() { window.removeEventListener('message', this.take); },
  methods: {
    take(e) { if (e.source === window.parent && fromPms(e.origin) && e.data?.type === 'guest-preview' && e.data.page) this.data = e.data; }
  }
};
</script>

<style scoped>
.pv { position: relative; overflow: hidden; height: 100vh; height: 100dvh; background: #F3EDEB; }
.pv :deep(*) { scrollbar-width: none; }   /* a phone shows no scroll bar */
.pv > p { margin: 0; padding: 24px; text-align: center; }
</style>
