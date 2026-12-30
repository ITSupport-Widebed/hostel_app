<template>
  <div class="gp">
    <main class="gp-page" v-if="page && opened"><GuestView steps :page="page" :sign-in="signIn" :start-lang="lang" :start-secret="secret" @lang="keepLang" @signout="signOut" /></main>
    <Transition name="gp"><PageMessage v-if="error" :title="gone ? 'This page is not available' : 'We could not open the page'">{{ error }}<template #action><button v-if="!gone" type="button" @click="load">Try again</button></template></PageMessage></Transition>
    <Transition name="wl"><WelcomeScreen v-if="!opened && !error" :page="page" :lang="helloLang" @click="enter" /></Transition>
  </div>
</template>

<script>
// The page a guest opens by scanning a unit's QR code: /g/<code> (29 Dec 2026). No Firestore here: everything goes through api/guest.js.
// "My stay" uses the tenant portal's own login (booking no. + password). The browser asks the portal itself, so the portal's
// wrong-password counting sees each guest's own address; api/guest.js then checks that session before it answers.
import GuestView from '@/components/GuestView.vue';
import PageMessage from '@/components/PageMessage.vue';
import WelcomeScreen from '@/components/WelcomeScreen.vue';

const PORTAL = (import.meta.env.VITE_TENANT_PORTAL_URL || '').replace(/\/$/, ''), LANG = 'wb.guest.lang', SESSION = 'wb.guest.session', SEEN = 'wb.guest.seen';
const HELLO = 1900, HELLO_AGAIN = 900;   // how long the welcome stays, in ms; shorter when the same tab opens the page again. A tap skips it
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
  components: { GuestView, PageMessage, WelcomeScreen },
  props: { code: { type: String, required: true } },
  data: () => ({ page: null, error: '', gone: false, lang: saved(localStorage, LANG), secret: null, opened: false }),
  computed: { helloLang() { const l = this.page?.langs || []; return l.includes(this.lang) ? this.lang : l.length === 1 ? l[0] : 'en'; } },
  created() { this.load(); },
  unmounted() { clearTimeout(this.timer); },
  methods: {
    async load() {
      this.error = '';
      try {
        const { page } = await post('/api/guest', { action: 'get', code: this.code });
        const token = saved(sessionStorage, SESSION);
        if (token && page.hasPrivate) await this.open(token).catch(() => keep(sessionStorage, SESSION, ''));
        this.page = page;
        this.timer = setTimeout(this.enter, saved(sessionStorage, SEEN) === this.code ? HELLO_AGAIN : HELLO);
        keep(sessionStorage, SEEN, this.code);
        document.title = `${page.property} · ${page.unit}`;
      } catch (e) { this.gone = e.status === 404; this.error = e.message; }
    },
    enter() { if (this.page) { clearTimeout(this.timer); this.opened = true; } },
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
.gp { position: relative; height: 100vh; height: 100dvh; max-width: 520px; margin: 0 auto; overflow: hidden; background: #F3EDEB; }
.gp-page { height: 100%; }
/* The welcome opens up into the page */
.wl-leave-active { transition: opacity .55s ease, transform .55s cubic-bezier(.4, 0, .6, 1); pointer-events: none; }
.wl-leave-to { opacity: 0; transform: scale(1.12); }
.gp-enter-active, .gp-leave-active { transition: opacity .2s; }
.gp-enter-from, .gp-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .gp-enter-active, .gp-leave-active, .wl-leave-active { transition: none; } }
</style>
