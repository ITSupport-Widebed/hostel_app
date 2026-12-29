<template>
  <!-- What a guest sees after scanning (29 Dec 2026). Used by the guest page and by the PMS's phone preview. -->
  <div class="gv" :lang="lang || 'en'">
    <div class="gv-scroll" ref="scroll">
      <template v-if="!lang">
        <div class="gv-hero"><GuestScene /></div>
        <div class="gv-pick">
          <h1>{{ page.property }}</h1>
          <p>{{ w.pick }}</p>
          <button type="button" v-for="l in page.langs" :key="l" :lang="l" @click="setLang(l)">{{ names[l] }}</button>
        </div>
      </template>

      <template v-else-if="view === 'home'">
        <div class="gv-hero low"><GuestScene />
          <button type="button" class="gv-lang" v-if="page.langs.length > 1" :aria-label="`${w.pick}: ${names[lang]}`" @click="setLang('')"><i v-html="svg('globe')"></i>{{ names[lang] }}</button></div>
        <div class="gv-title">
          <span class="gv-unit">{{ w.unit }} {{ page.unit }}</span>
          <h1>{{ page.property }}</h1>
          <p class="gv-text" v-if="info.welcome">{{ info.welcome }}</p>
        </div>
        <div class="gv-grid">
          <button type="button" class="gv-tile" v-for="(t, i) in tiles" :key="t.key" :class="{ full: i === tiles.length - 1 && i % 2 === 0 }" :data-go="t.key" :style="{ background: t.color }" @click="go(t.key)"><i v-html="svg(t.key)"></i>{{ w[t.key] }}</button>
          <button type="button" class="gv-tile wide" v-if="page.hasPrivate" data-go="my" @click="go('my')"><i v-html="svg('key')"></i><span>{{ w.my }}<small>{{ secret ? w.myIn : w.mySub }}</small></span></button>
        </div>
      </template>

      <template v-else>
        <div class="gv-head"><button type="button" ref="back" :aria-label="w.back" @click="go('home')"><i v-html="svg('back')"></i></button><h1>{{ w[view] }}</h1></div>
        <div class="gv-body">
          <template v-if="view === 'songs' || view === 'movies'">
            <a class="gv-media" v-for="m in list" :key="m.id" :href="`https://www.youtube.com/watch?v=${m.id}`" target="_blank" rel="noopener">
              <img :src="`https://i.ytimg.com/vi/${m.id}/mqdefault.jpg`" alt="" width="112" height="63" loading="lazy">
              <span><b>{{ m.title }}</b><small>{{ w.youtube }}</small></span>
            </a>
            <p v-if="!list.length">{{ w.empty }}</p>
          </template>
          <p class="gv-box gv-text" v-else-if="view === 'bus'">{{ info.bus }}</p>
          <template v-else-if="view === 'stay'">
            <div class="gv-box" v-for="k in stayKeys" :key="k"><h2>{{ w[k] }}</h2><p class="gv-text">{{ info[k] }}</p></div>
          </template>
          <template v-else-if="secret">
            <div class="gv-box" v-for="(v, k) in secret" :key="k"><small>{{ w[k] }}</small><b class="gv-secret">{{ v }}</b></div>
            <button type="button" class="gv-plain" @click="leave">{{ w.signOut }}</button>
          </template>
          <form v-else class="gv-form" novalidate @submit.prevent="submit">
            <label>{{ w.booking }}<input v-model.trim="no" autocomplete="username" autocapitalize="characters" spellcheck="false" placeholder="DM-015"></label>
            <small>{{ w.hint }}</small>
            <label>{{ w.password }}<input v-model="password" type="password" autocomplete="current-password"></label>
            <p class="gv-err" v-if="error" role="alert">{{ error }}</p>
            <button class="gv-main" :disabled="busy">{{ busy ? w.signingIn : w.signIn }}</button>
            <small>{{ w.noLogin }}</small>
          </form>
        </div>
      </template>
    </div>

    <div class="gv-bar" v-if="lang && page.contacts.length"><button type="button" class="gv-main" ref="contact" @click="openSheet"><i v-html="svg('phone')"></i>{{ w.contact }}</button></div>

    <div class="gv-over" v-if="sheet" @click.self="closeSheet" @keydown.esc="closeSheet" @keydown.tab="trap">
      <div class="gv-sheet" ref="sheet" role="dialog" aria-modal="true" :aria-label="w.contact">
        <header><h2>{{ w.contact }}</h2><button type="button" ref="shut" :aria-label="w.close" @click="closeSheet"><i v-html="svg('x')"></i></button></header>
        <div class="gv-contact" v-for="c in page.contacts" :key="c.key">
          <b>{{ w[c.key] }}</b>
          <p>{{ c.no }}<template v-if="c.hrs"><br>{{ c.hrs }}</template></p>
          <div><a :href="`tel:+${c.digits}`">{{ w.call }}</a><a v-if="c.wa" :href="`https://wa.me/${c.digits}`" target="_blank" rel="noopener">WhatsApp</a></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import GuestScene from './GuestScene.vue';
import { LANGS } from '@/lib/guest-page.js';
import { WORDS } from '@/lib/guest-words.js';

const ICONS = {
  songs: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  movies: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="m3 9 1-5 17-2v3.5L3 9M8 3.7l2 4.2M14 3l2 4"/>',
  stay: '<path d="M3 19v-9M3 16h18v3M21 16v-2a4 4 0 0 0-4-4h-6v6"/><circle cx="7" cy="12" r="2"/>',
  bus: '<rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M3 11h18M9 5v6M15 5v6"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
  back: '<path d="m15 5-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>'
};

export default {
  components: { GuestScene },
  props: {
    page: { type: Object, required: true },            // publicPage() in lib/guest-page.js
    signIn: { type: Function, required: true },        // async (bookingNo, password) -> { wpw, note }; throws with a message to show
    startLang: { type: String, default: '' },
    startSecret: { type: Object, default: null }       // already signed in on this phone
  },
  emits: ['lang', 'signout'],
  data() { return { lang: this.page.langs.includes(this.startLang) ? this.startLang : this.page.langs.length === 1 ? this.page.langs[0] : '', view: 'home', sheet: false, no: '', password: '', busy: false, error: '', secret: this.startSecret, names: LANGS }; },
  computed: {
    w() { return WORDS[this.lang] || WORDS.en; },
    info() { return this.page.info[this.lang] || this.page.info.en || {}; },
    stayKeys() { return ['wifi', 'times', 'rules'].filter(k => this.info[k]); },
    // A button with nothing behind it is left out
    tiles() {
      const has = t => this.page.media.some(m => m.type === t);
      return [{ key: 'songs', color: '#B23A48', on: has('songs') }, { key: 'movies', color: '#1E5F74', on: has('movies') },
        { key: 'stay', color: '#8A5200', on: this.stayKeys.length > 0 }, { key: 'bus', color: '#4B4E8C', on: !!this.info.bus }].filter(t => t.on);
    },
    list() { return this.page.media.filter(m => m.type === this.view); }
  },
  watch: { 'page.langs'(l) { if (this.lang && !l.includes(this.lang)) this.lang = 'en'; } },
  methods: {
    svg(k) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`; },
    setLang(l) { this.lang = l; this.view = 'home'; this.top(); if (l) this.$emit('lang', l); },
    async go(v) {
      const from = this.view;
      this.view = v; this.error = ''; this.password = '';
      await this.$nextTick(); this.top();
      (v === 'home' ? this.$el.querySelector(`[data-go="${from}"]`) : this.$refs.back)?.focus({ preventScroll: true });
    },
    top() { if (this.$refs.scroll) this.$refs.scroll.scrollTop = 0; },
    async submit() {
      if (this.busy) return;
      this.busy = true; this.error = '';
      try { this.secret = await this.signIn(this.no, this.password); this.password = ''; }
      catch (e) { this.error = e.message; }
      this.busy = false;
    },
    leave() { this.secret = null; this.$emit('signout'); },
    async openSheet() { this.sheet = true; await this.$nextTick(); this.$refs.shut?.focus(); },
    async closeSheet() { this.sheet = false; await this.$nextTick(); this.$refs.contact?.focus(); },
    // Tab stays inside the popup
    trap(e) {
      const all = [...this.$refs.sheet.querySelectorAll('a, button')], first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
};
</script>

<style scoped>
.gv { --a: #C2452B; --ink: #1F2328; --ink2: #4A5363; --line: #F0E7E2; position: relative; height: 100%; display: flex; flex-direction: column; background: #FAF6F3; color: var(--ink); font-size: 16px; line-height: 1.5; text-align: left; overflow: hidden; color-scheme: light; }
.gv h1, .gv h2, .gv p { margin: 0; }
.gv :deep(svg) { display: block; width: 100%; }
.gv i { display: block; flex: none; width: 24px; }
.gv button { font: inherit; color: inherit; cursor: pointer; }
.gv :focus-visible { outline: 3px solid var(--a); outline-offset: 2px; }
.gv-scroll { flex: 1; min-height: 0; overflow-y: auto; }
.gv-hero { position: relative; height: 200px; overflow: hidden; }
.gv-hero.low { height: 116px; }
.gv-hero :deep(svg) { height: 100%; }
.gv-lang { position: absolute; top: 12px; right: 12px; display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border: 0; border-radius: 99px; background: #fff; font-size: 14px; font-weight: 600; }
.gv-lang i { width: 17px; }
.gv-pick { display: grid; gap: 10px; padding: 22px 20px; }
.gv-pick h1, .gv-title h1 { font-size: 24px; line-height: 1.15; font-weight: 700; letter-spacing: -.01em; }
.gv-pick p { color: var(--ink2); margin-bottom: 4px; }
.gv-pick button { min-height: 56px; padding: 0 16px; border: 1px solid #E9DDD6; border-radius: 13px; background: #fff; text-align: left; font-size: 17px; font-weight: 600; }
.gv-title { padding: 14px 18px 0; }
.gv-title p { color: var(--ink2); margin-top: 6px; }
.gv-unit { display: inline-block; margin-bottom: 7px; padding: 3px 9px; border-radius: 7px; background: #FDEBE6; color: #A93B23; font-size: 14px; font-weight: 600; }
.gv-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; padding: 14px 16px 20px; }
.gv-tile { display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; gap: 10px; min-height: 106px; padding: 14px; border: 0; border-radius: 18px; text-align: left; font-size: 18px !important; font-weight: 650 !important; line-height: 1.2; overflow-wrap: anywhere; transition: transform .15s; }
.gv-tile:not(.wide) { color: #fff; }
.gv-tile i { width: 38px; }
.gv-tile:active { transform: scale(.97); }
.gv-tile.full { grid-column: 1 / -1; }
.gv-tile.wide { grid-column: 1 / -1; flex-direction: row; align-items: center; justify-content: flex-start; gap: 14px; min-height: 74px; background: #fff; border: 1px solid #E9DDD6; }
.gv-tile.wide i { color: var(--a); }
.gv small { display: block; font-size: 14px; font-weight: 400; color: var(--ink2); }
.gv-head { display: flex; align-items: center; gap: 8px; padding: 12px; }
.gv-head h1 { font-size: 22px; font-weight: 700; }
.gv-head button, .gv-sheet header button { display: grid; place-items: center; width: 44px; height: 44px; flex: none; border: 0; border-radius: 10px; background: #fff; }
.gv-body { display: grid; gap: 11px; padding: 2px 18px 22px; }
.gv-media { display: flex; align-items: center; gap: 12px; min-height: 63px; color: inherit; text-decoration: none; }
.gv-media img { flex: none; width: 112px; height: 63px; border-radius: 10px; object-fit: cover; background: #E9DDD6; }
.gv-media b { display: block; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.gv-box { padding: 14px; border: 1px solid var(--line); border-radius: 14px; background: #fff; }
.gv-box h2 { margin-bottom: 4px; font-size: 16px; font-weight: 650; }
.gv-text { white-space: pre-line; overflow-wrap: anywhere; }
.gv-secret { font-size: 19px; overflow-wrap: anywhere; user-select: all; white-space: pre-line; }
.gv-form { display: grid; gap: 12px; }
.gv-form label { display: grid; gap: 5px; font-size: 15px; font-weight: 600; }
.gv-form input { width: 100%; height: 50px; padding: 0 14px; border: 1px solid #D9CBC3; border-radius: 12px; background: #fff; color: inherit; font: inherit; font-weight: 400; }
.gv-err { color: #B91C1C; }
.gv-main { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 52px; border: 0; border-radius: 13px; background: var(--a); color: #fff !important; font-weight: 650 !important; }
.gv-main i { width: 21px; }
.gv-main:disabled { opacity: .6; }
.gv-plain { min-height: 48px; border: 1px solid #E9DDD6; border-radius: 13px; background: #fff; font-weight: 600 !important; }
.gv-bar { padding: 10px 14px calc(12px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--line); background: #fff; }
.gv-over { position: absolute; inset: 0; z-index: 3; display: flex; align-items: flex-end; background: rgba(20, 16, 14, .5); }
.gv-sheet { width: 100%; max-height: 92%; overflow: auto; padding: 16px 18px calc(16px + env(safe-area-inset-bottom, 0px)); border-radius: 22px 22px 0 0; background: #fff; animation: gv-up .22s cubic-bezier(.2, .7, .3, 1); }
@keyframes gv-up { from { transform: translateY(40px); opacity: .3; } }
.gv-sheet header { display: flex; justify-content: space-between; align-items: center; }
.gv-sheet h2 { font-size: 19px; }
.gv-contact { padding: 12px 0; border-top: 1px solid var(--line); }
.gv-contact p { margin-bottom: 8px; font-size: 15px; color: var(--ink2); }
.gv-contact div { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; }
.gv-contact a { display: grid; place-items: center; min-height: 46px; border: 1px solid var(--a); border-radius: 11px; color: var(--a); font-weight: 600; text-decoration: none; }
.gv-contact a:first-child { background: var(--a); color: #fff; }
@media (prefers-reduced-motion: reduce) { .gv-sheet { animation: none; } .gv-tile { transition: none; } }
</style>
