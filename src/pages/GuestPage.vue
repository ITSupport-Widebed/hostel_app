<template>
  <div class="gp">
    <main class="gp-page" v-if="page && opened"><GuestView steps :start-view="startView" :start-cart="cart" @cart="keepCart" :page="page" :start-lang="startView ? helloLang : lang" @lang="keepLang" :cast="cast" :connect="connect" :find-tvs="findTvs" :ask-tv="askTv" :connected="!!tvCode" /></main>
    <Transition name="gp"><PageMessage v-if="error" :title="gone ? 'This page is not available' : 'We could not open the page'">{{ error }}<template #action><button v-if="!gone" type="button" @click="load">Try again</button></template></PageMessage></Transition>
    <Transition name="wl"><AdScreen v-if="ad" :ads="page.ads" :lang="helloLang" @done="open('')" @shop="open('shop')" /></Transition>
    <Transition name="wl"><WelcomeScreen v-if="!opened && !ad && !error" :page="page" :lang="helloLang" @click="enter" /></Transition>
  </div>
</template>

<script>
// The page a guest opens by scanning a unit's QR code: /g/<code> (29 Dec 2026). No Firestore here: everything goes through api/guest.js.
import AdScreen from '@/components/AdScreen.vue';
import GuestView from '@/components/GuestView.vue';
import PageMessage from '@/components/PageMessage.vue';
import WelcomeScreen from '@/components/WelcomeScreen.vue';

const CART = 'wb.guest.cart', TV = 'wb.guest.tv', LANG = 'wb.guest.lang', SEEN = 'wb.guest.seen';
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
  components: { AdScreen, GuestView, PageMessage, WelcomeScreen },
  props: { code: { type: String, required: true } },
  data: () => ({ page: null, error: '', gone: false, lang: saved(localStorage, LANG), opened: false, ad: false, startView: '', cart: [], tvCode: '' }),
  computed: { helloLang() { const l = this.page?.langs || []; return l.includes(this.lang) ? this.lang : l.length === 1 ? l[0] : 'en'; } },
  created() { const [code, tv] = saved(localStorage, TV).split(':'); if (code === this.code && tv) this.tvCode = tv; try { const c = JSON.parse(saved(localStorage, CART)); if (c.code === this.code && Array.isArray(c.cart)) this.cart = c.cart; } catch { /* no cart yet */ } this.load(); },
  unmounted() { clearTimeout(this.timer); },
  methods: {
    async load() {
      this.error = '';
      try {
        const { page } = await post('/api/guest', { action: 'get', code: this.code });
        this.page = page;
        for (const s of page.ads?.slides || []) new Image().src = s.img;   // on their way while the welcome shows
        this.timer = setTimeout(this.enter, saved(sessionStorage, SEEN) === this.code ? HELLO_AGAIN : HELLO);
        keep(sessionStorage, SEEN, this.code);
        document.title = `${page.property} · ${page.unit}`;
      } catch (e) { this.gone = e.status === 404; this.error = e.message; }
    },
    // The welcome, then the ads when staff turned them on, then the page. An ad's button can open the shop at once
    enter() { if (!this.page || this.ad || this.opened) return; clearTimeout(this.timer); if (this.page.ads) this.ad = true; else this.opened = true; },
    open(view) { this.startView = view; this.ad = false; this.opened = true; },
    keepCart(cart) { this.cart = cart; keep(localStorage, CART, cart.length ? JSON.stringify({ code: this.code, cart }) : ''); },
    // ---- the TV this phone is connected to, remembered together with the unit's code ----
    keepTv(tvCode) { this.tvCode = tvCode; keep(localStorage, TV, tvCode && `${this.code}:${tvCode}`); },
    async connect(tvCode) { this.keepTv((await post('/api/guest', { action: 'tvConnect', code: this.code, tvCode })).tvCode); },
    async findTvs() { return (await post('/api/guest', { action: 'tvFind', code: this.code })).tvs; },
    // Asks a TV on the same Wi-Fi and waits until someone presses OK on its remote. going() = the guest is still waiting; false = they stopped
    async askTv(id, going) {
      const { ask } = await post('/api/guest', { action: 'tvAsk', code: this.code, id });
      while (going()) {
        await new Promise(r => setTimeout(r, 2000));
        if (!going()) return false;
        let r; try { r = await post('/api/guest', { action: 'tvAsked', code: this.code, ask }); } catch (e) { if (e.status) throw e; continue; }   // no internet for a moment
        if (r.tvCode && going()) { this.keepTv(r.tvCode); return true; }
      }
      return false;
    },
    // 'state', 'play' with a video's id, 'pause', 'resume', 'stop', 'leave'. 409 = the TV was disconnected meanwhile
    async cast(act, id) {
      const tvCode = this.tvCode;
      try { const { tv } = await post('/api/guest', { action: 'tv', code: this.code, tvCode, do: act, id }); if (act === 'leave') this.keepTv(''); return tv; }
      catch (e) { if (e.status === 409 && this.tvCode === tvCode) this.keepTv(''); throw e; }
    },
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
