<template>
  <main class="pv"><GuestView v-if="data" :key="data.key" :page="page" :sign-in="signIn" /><p v-else>Waiting for the PMS…</p></main>
</template>

<script>
// The phone preview inside the PMS (Portfolio > Guest QR). The PMS sends the page being edited with postMessage; nothing is read or saved here.
//   to the PMS:   { type: 'guest-preview-ready' }
//   from the PMS: { type: 'guest-preview', key, page, unitId, unit, property, place }   page = the guestPages record; a new key starts again
import GuestView from '@/components/GuestView.vue';
import { publicPage, privateInfo } from '@/lib/guest-page.js';

const EXTRA = (import.meta.env.VITE_PMS_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const fromPms = o => /^https:\/\/widebed-pms(-[a-z0-9-]+)?\.vercel\.app$/.test(o) || /^http:\/\/localhost:51\d\d$/.test(o) || EXTRA.includes(o);

export default {
  components: { GuestView },
  data: () => ({ data: null }),
  computed: { page() { return publicPage(this.data.page, this.data); } },
  mounted() {
    window.addEventListener('message', this.take);
    // Says only "ready", so any parent may hear it
    if (window.parent !== window) window.parent.postMessage({ type: 'guest-preview-ready' }, '*');
  },
  unmounted() { window.removeEventListener('message', this.take); },
  methods: {
    take(e) { if (e.source === window.parent && fromPms(e.origin) && e.data?.type === 'guest-preview' && e.data.page) this.data = e.data; },
    // Staff see the private part without a login: it is what they are typing
    async signIn() { return privateInfo(this.data.page, this.data.unitId); }
  }
};
</script>

<style scoped>
.pv { height: 100vh; height: 100dvh; background: #ECEBEE; }
.pv :deep(*) { scrollbar-width: none; }   /* a phone shows no scroll bar */
.pv > p { margin: 0; padding: 24px; text-align: center; }
</style>
