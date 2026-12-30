<template>
  <Transition name="gp" mode="out-in"><main class="gp" v-if="page"><GuestView steps :page="page" :sign-in="signIn" :start-lang="lang" :start-secret="secret" @lang="keepLang" @signout="signOut" /></main>
  <PageMessage v-else-if="error" :title="gone ? 'This page is not available' : 'We could not open the page'">{{ error }}<template #action><button v-if="!gone" type="button" @click="load">Try again</button></template></PageMessage>
  <PageMessage v-else key="open" title="Opening…" /></Transition>
</template>

<script>
// The page a guest opens by scanning a unit's QR code: /g/<code> (29 Dec 2026). No Firestore here: everything goes through api/guest.js.
// "My stay" uses the tenant portal's own login (booking no. + password). The browser asks the portal itself, so the portal's
// wrong-password counting sees each guest's own address; api/guest.js then checks that session before it answers.
import GuestView from '@/components/GuestView.vue';
import PageMessage from '@/components/PageMessage.vue';

const PORTAL = (import.meta.env.VITE_TENANT_PORTAL_URL || '').replace(/\/$/, ''), LANG = 'wb.guest.lang', SESSION = 'wb.guest.session';
const saved = (box, key) => { try { return box.getItem(key) || ''; } catch { return ''; } };
const keep = (box, key, v) => { try { if (v) box.setItem(key, v); else box.removeItem(key); } catch { /* private mode */ } };
async function post(url, body) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('No connection. Check your internet and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Please try again.'), { status: r.status });
  return j;
}

export default {
  components: { GuestView, PageMessage },
  props: { code: { type: String, required: true } },
  data: () => ({ page: null, error: '', gone: false, lang: saved(localStorage, LANG), secret: null }),
  created() { this.load(); },
  methods: {
    async load() {
      this.error = '';
      try {
        const { page } = await post('/api/guest', { action: 'get', code: this.code });
        const token = saved(sessionStorage, SESSION);
        if (token && page.hasPrivate) await this.open(token).catch(() => keep(sessionStorage, SESSION, ''));
        this.page = page;
        document.title = `${page.property} · ${page.unit}`;
      } catch (e) { this.gone = e.status === 404; this.error = e.message; }
    },
    async open(token) { this.secret = (await post('/api/guest', { action: 'private', code: this.code, token })).info; return this.secret; },
    async signIn(bookingNo, password) {
      if (!PORTAL) throw new Error('Sign-in is not set up yet. Please contact the front office.');
      const { token } = await post(`${PORTAL}/api/tenant`, { action: 'login', bookingNo, password });
      const info = await this.open(token);
      keep(sessionStorage, SESSION, token);
      return info;
    },
    signOut() { this.secret = null; keep(sessionStorage, SESSION, ''); },
    keepLang(l) { keep(localStorage, LANG, l); }
  }
};
</script>

<style scoped>
.gp { height: 100vh; height: 100dvh; max-width: 520px; margin: 0 auto; background: #F3EDEB; }
.gp-enter-active, .gp-leave-active { transition: opacity .2s; }
.gp-enter-from, .gp-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .gp-enter-active, .gp-leave-active { transition: none; } }
</style>
