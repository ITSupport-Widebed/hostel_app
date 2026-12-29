<template>
  <!-- What a guest sees after scanning (29 Dec 2026). Used by the guest page and by the PMS's phone preview. -->
  <div class="gv" :lang="lang || 'en'">
    <!-- One page at a time. The key makes a change of page a transition: both are there for a moment, one on top of the other -->
    <div class="gv-stage"><Transition :name="motion" appear><div class="gv-page" :key="pageKey" :class="{ fresh: motion === 'gv-next' }" ref="pane">
      <template v-if="!lang">
        <div class="gv-hero"><GuestScene /><img v-if="page.photo && !photoBad" class="gv-photo" :src="page.photo" alt="" @load="$event.target.classList.add('in')" @error="photoBad = true"></div>
        <div class="gv-pick">
          <h1>{{ page.property }}</h1>
          <p>{{ w.pick }}</p>
          <button type="button" v-for="(l, i) in page.langs" :key="l" :lang="l" :style="{ '--i': i }" @click="setLang(l)">{{ names[l] }}</button>
        </div>
      </template>

      <template v-else-if="view === 'home'">
        <div class="gv-hero low" :class="{ pic: page.photo && !photoBad }"><GuestScene /><img v-if="page.photo && !photoBad" class="gv-photo" :src="page.photo" alt="" @load="$event.target.classList.add('in')" @error="photoBad = true">
          <button type="button" class="gv-lang" v-if="page.langs.length > 1" :aria-label="`${w.pick}: ${names[lang]}`" @click="setLang('')"><i v-html="svg('globe')"></i>{{ names[lang] }}</button></div>
        <div class="gv-title">
          <div class="gv-pills"><span class="gv-unit">{{ w.unit }} {{ page.unit }}</span><a class="gv-map" v-if="map" :href="map.url" target="_blank" rel="noopener"><i v-html="svg('pin')"></i>{{ w.map }}</a></div>
          <h1>{{ page.property }}</h1>
          <p class="gv-text" v-if="info.welcome">{{ info.welcome }}</p>
        </div>
        <div class="gv-grid">
          <button type="button" class="gv-tile" v-for="(t, i) in tiles" :key="t.key" :class="{ full: i === tiles.length - 1 && i % 2 === 0 }" :data-go="t.key" :style="{ background: t.color, '--i': i }" @click="go(t.key)"><i v-html="svg(t.key)"></i>{{ w[t.key] }}</button>
          <button type="button" class="gv-tile wide" v-if="page.hasPrivate" data-go="my" :style="{ '--i': tiles.length }" @click="go('my')"><i v-html="svg('key')"></i><span>{{ w.my }}<small>{{ secret ? w.myIn : w.mySub }}</small></span></button>
        </div>
      </template>

      <template v-else>
        <div class="gv-top">
          <div class="gv-head"><button type="button" ref="back" :aria-label="w.back" @click="go('home')"><i v-html="svg('back')"></i></button><h1>{{ w[view] }}</h1></div>
          <template v-if="isMedia && list.length">
            <div class="gv-search"><i v-html="svg('search')"></i>
              <input ref="find" type="search" v-model="q" :placeholder="searchWord" :aria-label="searchWord" enterkeyhint="search" autocomplete="off" @keydown.enter="$event.target.blur()">
              <Transition name="gv-fade"><button type="button" v-if="q" :aria-label="w.clear" @click="clearSearch"><i v-html="svg('x')"></i></button></Transition></div>
            <div class="gv-chips" v-if="cats.length > 1"><button type="button" v-for="c in ['all', ...cats]" :key="c" :aria-pressed="c === shownCat" :style="{ '--t': color }" @click="pickCat(c, $event)">{{ w[c] }}</button></div>
          </template>
        </div>
        <div class="gv-body">
          <template v-if="isMedia">
            <TransitionGroup tag="div" name="gv-row" class="gv-rows" appear>
              <component :is="r.head ? 'h2' : 'a'" v-for="(r, i) in rows" :key="r.key" :class="r.head ? 'gv-cat' : 'gv-media'" :style="{ '--i': Math.min(i, 8) }" v-bind="r.head ? {} : { href: `https://www.youtube.com/watch?v=${r.m.id}`, target: '_blank', rel: 'noopener' }">
                <template v-if="r.head">{{ w[r.head] }}</template>
                <template v-else><span class="gv-thumb"><img :src="`https://i.ytimg.com/vi/${r.m.id}/mqdefault.jpg`" alt="" width="112" height="63" loading="lazy" @load="$event.target.classList.add('in')"></span>
                  <span><b>{{ r.m.title }}</b><small>{{ w.youtube }}</small></span></template>
              </component>
            </TransitionGroup>
            <Transition name="gv-fade"><div class="gv-none" v-if="list.length && !rows.length"><p role="status">{{ w.noMatch }}</p><button type="button" class="gv-plain" @click="clearSearch">{{ w.clear }}</button></div></Transition>
            <p v-if="!list.length">{{ w.empty }}</p>
          </template>
          <div class="gv-box" v-else-if="view === 'bus'"><InfoText :text="info.bus" list icon="bus" /></div>
          <template v-else-if="view === 'stay'">
            <div class="gv-box" v-for="(k, i) in stayKeys" :key="k" :style="{ '--i': i }"><h2>{{ w[k] }}</h2>
              <a class="gv-spot" v-if="k === 'place' && spotMap" :href="map.url" target="_blank" rel="noopener" :aria-label="w.openMap"><iframe :src="spotMap" title="" tabindex="-1" loading="lazy"></iframe></a>
              <InfoText :text="k === 'place' ? placeText : info[k]" :list="k === 'rules'" :icon="k === 'rules' ? 'check' : k === 'times' ? 'clock' : k" :map="map?.url" :map-word="w.openMap" /></div>
          </template>
          <template v-else-if="secret">
            <div class="gv-box" v-for="(v, k, i) in secret" :key="k" :style="{ '--i': i }"><small>{{ w[k] }}</small><b class="gv-secret" v-if="k === 'wpw'">{{ v }}</b><InfoText v-else class="gv-note" :text="v" /></div>
            <button type="button" class="gv-plain" @click="leave">{{ w.signOut }}</button>
          </template>
          <form v-else class="gv-form" novalidate @submit.prevent="submit">
            <label>{{ w.booking }}<input v-model.trim="no" autocomplete="username" autocapitalize="characters" spellcheck="false" placeholder="DM-015"></label>
            <small>{{ w.hint }}</small>
            <label>{{ w.password }}<input v-model="password" type="password" autocomplete="current-password"></label>
            <Transition name="gv-fade"><p class="gv-err" v-if="error" role="alert">{{ error }}</p></Transition>
            <button class="gv-main" :disabled="busy">{{ busy ? w.signingIn : w.signIn }}</button>
            <small>{{ w.noLogin }}</small>
          </form>
        </div>
      </template>
    </div></Transition></div>

    <Transition name="gv-rise" appear><div class="gv-bar" v-if="lang && page.contacts.length"><button type="button" class="gv-main" ref="contact" @click="openSheet"><i v-html="svg('phone')"></i> {{ w.contact }}</button></div></Transition>

    <Transition name="gv-pop"><div class="gv-over" v-if="sheet" @click.self="closeSheet" @keydown.esc="closeSheet" @keydown.tab="trap">
      <div class="gv-sheet" ref="sheet" role="dialog" aria-modal="true" :aria-label="w.contact">
        <header><h2>{{ w.contact }}</h2><button type="button" ref="shut" :aria-label="w.close" @click="closeSheet"><i v-html="svg('x')"></i></button></header>
        <div class="gv-contact" v-for="c in page.contacts" :key="c.key">
          <b>{{ w[c.key] }}</b>
          <p>{{ c.no }}<template v-if="c.hrs"><br>{{ c.hrs }}</template></p>
          <div><a :href="`tel:+${c.digits}`">{{ w.call }}</a><a v-if="c.wa" :href="`https://wa.me/${c.digits}`" target="_blank" rel="noopener">WhatsApp</a></div>
        </div>
      </div>
    </div></Transition>
  </div>
</template>

<script>
import GuestScene from './GuestScene.vue';
import InfoText from './InfoText.vue';
import { svg } from '@/lib/guest-icons.js';
import { infoLines, isAddress, mapOf } from '@/lib/info-lines.js';
import { LANGS, CATS } from '@/lib/guest-page.js';
import { WORDS } from '@/lib/guest-words.js';

const TILE = { songs: '#B23A48', movies: '#1E5F74', stay: '#8A5200', bus: '#4B4E8C' };
// Accents don't matter in a search: "cafe" finds "Café"
const plain = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default {
  components: { GuestScene, InfoText },
  props: {
    page: { type: Object, required: true },            // publicPage() in lib/guest-page.js
    signIn: { type: Function, required: true },        // async (bookingNo, password) -> { wpw, note }; throws with a message to show
    startLang: { type: String, default: '' },
    startSecret: { type: Object, default: null }       // already signed in on this phone
  },
  emits: ['lang', 'signout'],
  data() { return { lang: this.page.langs.includes(this.startLang) ? this.startLang : this.page.langs.length === 1 ? this.page.langs[0] : '', view: 'home', motion: 'gv-next', q: '', cat: 'all', sheet: false, no: '', password: '', busy: false, error: '', secret: this.startSecret, photoBad: false, names: LANGS }; },
  computed: {
    w() { return WORDS[this.lang] || WORDS.en; },
    info() { return this.page.info[this.lang] || this.page.info.en || {}; },
    stayKeys() { return ['place', 'wifi', 'times', 'rules'].filter(k => (k === 'place' ? this.placeText || this.spotMap : this.info[k])); },
    // The address staff wrote, else the property's own from the PMS
    written() { return infoLines(this.info.place).find(r => r.label && isAddress(r.label))?.value || ''; },
    placeText() { const a = this.page.place.address; return [!this.written && a && `${this.w.address}: ${a}`, this.info.place].filter(Boolean).join('\n'); },
    map() { return mapOf({ ...this.page.place, property: this.page.property, address: this.written || this.page.place.address }); },
    // A small map picture (OpenStreetMap) when the property has an exact pin
    spotMap() {
      const s = this.map?.spot; if (!s) return '';
      const d = .0035, box = [s.lng - d, s.lat - d * .55, s.lng + d, s.lat + d * .55].map(n => n.toFixed(5)).join(',');
      return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${s.lat},${s.lng}`;
    },
    // A button with nothing behind it is left out
    tiles() {
      const has = t => this.page.media.some(m => m.type === t);
      const on = { songs: has('songs'), movies: has('movies'), stay: this.stayKeys.length > 0, bus: !!this.info.bus };
      return Object.keys(TILE).filter(k => on[k]).map(key => ({ key, color: TILE[key] }));
    },
    pageKey() { return !this.lang ? 'pick' : this.view === 'my' && this.secret ? 'my-in' : this.view; },
    color() { return TILE[this.view]; },
    // ---- songs and movies ----
    isMedia() { return this.view === 'songs' || this.view === 'movies'; },
    searchWord() { return this.view === 'songs' ? this.w.searchSongs : this.w.searchMovies; },
    list() { return this.page.media.filter(m => m.type === this.view); },
    cats() { return (CATS[this.view] || []).filter(c => this.list.some(m => m.cat === c)); },
    shownCat() { return this.cats.includes(this.cat) ? this.cat : 'all'; },
    // A heading per category, then its links. The search looks in the title and in the category's name
    rows() {
      const words = plain(this.q).split(/\s+/).filter(Boolean), one = this.cats.length < 2;
      return this.cats.filter(c => this.shownCat === 'all' || c === this.shownCat).flatMap(c => {
        const hits = this.list.filter(m => m.cat === c && words.every(x => plain(`${m.title} ${this.w[c]}`).includes(x)));
        return hits.length ? [...(one ? [] : [{ key: `h-${c}`, head: c }]), ...hits.map(m => ({ key: m.id, m }))] : [];
      });
    }
  },
  watch: { 'page.photo'() { this.photoBad = false; }, 'page.langs'(l) { if (this.lang && !l.includes(this.lang)) this.lang = 'en'; }, q() { this.toTop(); } },
  methods: {
    svg,
    setLang(l) { this.motion = l ? 'gv-next' : 'gv-prev'; this.lang = l; this.view = 'home'; if (l) this.$emit('lang', l); },
    async go(v) {
      const from = this.view;
      this.motion = v === 'home' ? 'gv-prev' : 'gv-next';
      this.view = v; this.error = ''; this.password = ''; this.q = ''; this.cat = 'all';
      await this.$nextTick();
      (v === 'home' ? this.$el.querySelector(`[data-go="${from}"]`) : this.$refs.back)?.focus({ preventScroll: true });
    },
    toTop() { this.$refs.pane?.scrollTo(0, 0); },
    pickCat(c, e) { this.cat = c; this.toTop(); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' }); },
    clearSearch() { this.q = ''; this.$refs.find?.focus(); },
    async submit() {
      if (this.busy) return;
      this.busy = true; this.error = '';
      try { this.secret = await this.signIn(this.no, this.password); this.password = ''; await this.$nextTick(); this.$refs.back?.focus({ preventScroll: true }); }
      catch (e) { this.error = e.message; }
      this.busy = false;
    },
    leave() { this.motion = 'gv-prev'; this.secret = null; this.$emit('signout'); },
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
.gv { --a: #C2452B; --ink: #1F2328; --ink2: #4A5363; --line: #F0E7E2; --ease: cubic-bezier(.2, .7, .3, 1); position: relative; height: 100%; display: flex; flex-direction: column; background: #FAF6F3; color: var(--ink); font-size: 16px; line-height: 1.5; text-align: left; overflow: hidden; color-scheme: light; }
.gv h1, .gv h2, .gv p { margin: 0; }
.gv :deep(svg) { display: block; width: 100%; }
.gv i { display: block; flex: none; width: 24px; }
.gv button { font: inherit; color: inherit; cursor: pointer; }
.gv :focus-visible { outline: 3px solid var(--a); outline-offset: 2px; }
.gv-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; }
.gv-page { position: absolute; inset: 0; overflow-y: auto; scroll-behavior: smooth; background: #FAF6F3; }
.gv-hero { position: relative; height: 200px; overflow: hidden; }
.gv-hero.low { height: 116px; }
.gv-hero.pic { height: 190px; }
.gv-hero :deep(svg) { height: 100%; }
.gv-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .35s; }
.gv-photo.in { opacity: 1; }
.gv-lang { position: absolute; top: 12px; right: 12px; display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border: 0; border-radius: 99px; background: #fff; font-size: 14px; font-weight: 600; }
.gv-lang i { width: 17px; }
.gv-pick { display: grid; gap: 10px; padding: 22px 20px; }
.gv-pick h1, .gv-title h1 { font-size: 24px; line-height: 1.15; font-weight: 700; letter-spacing: -.01em; }
.gv-pick p { color: var(--ink2); margin-bottom: 4px; }
.gv-pick button { min-height: 56px; padding: 0 16px; border: 1px solid #E9DDD6; border-radius: 13px; background: #fff; text-align: left; font-size: 17px; font-weight: 600; }
.gv-title { padding: 8px 18px 0; }
.gv-title p { color: var(--ink2); margin-top: 6px; }
.gv-pills { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; }
.gv-map { display: inline-flex; align-items: center; gap: 5px; min-height: 44px; padding: 0 4px; color: #A93B23; font-size: 15px; font-weight: 600; text-decoration: none; }
.gv-map i { width: 18px; }
.gv-spot { display: block; height: 180px; margin: 8px 0 14px; border-radius: 11px; overflow: hidden; background: #E9DDD6; }
.gv-spot iframe { width: 100%; height: 100%; border: 0; pointer-events: none; }
.gv-note { margin-top: 8px; }
.gv-unit { display: inline-block; padding: 3px 9px; border-radius: 7px; background: #FDEBE6; color: #A93B23; font-size: 14px; font-weight: 600; }
.gv-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; padding: 14px 16px 20px; }
.gv-tile { display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; gap: 10px; min-height: 106px; padding: 14px; border: 0; border-radius: 18px; text-align: left; font-size: 18px !important; font-weight: 650 !important; line-height: 1.2; overflow-wrap: anywhere; }
.gv-tile:not(.wide) { color: #fff; }
.gv-tile i { width: 38px; }
.gv-tile.full { grid-column: 1 / -1; }
.gv-tile.wide { grid-column: 1 / -1; flex-direction: row; align-items: center; justify-content: flex-start; gap: 14px; min-height: 74px; background: #fff; border: 1px solid #E9DDD6; }
.gv-tile.wide i { color: var(--a); }
.gv small { display: block; font-size: 14px; font-weight: 400; color: var(--ink2); }
.gv-top { position: sticky; top: 0; z-index: 2; padding-bottom: 4px; background: #FAF6F3; }
.gv-head { display: flex; align-items: center; gap: 8px; padding: 12px; }
.gv-search { position: relative; display: flex; align-items: center; margin: 0 18px 10px; }
.gv-search > i { position: absolute; left: 14px; width: 20px; color: var(--ink2); pointer-events: none; }
.gv-search input { width: 100%; height: 48px; padding: 0 48px 0 44px; border: 1px solid #D9CBC3; border-radius: 14px; background: #fff; color: inherit; font: inherit; appearance: none; transition: border-color .2s, box-shadow .2s; }
.gv-search input:focus { outline: 0; border-color: var(--a); box-shadow: 0 0 0 3px rgba(194, 69, 43, .18); }
.gv-search input::placeholder { color: #6B6560; opacity: 1; }
.gv-search input::-webkit-search-cancel-button { display: none; }
.gv-search button { position: absolute; right: 2px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 12px; background: none; }
.gv-search button i { width: 18px; }
.gv-chips { display: flex; gap: 8px; padding: 3px 18px 8px; overflow-x: auto; scroll-behavior: smooth; scrollbar-width: none; }
.gv-chips::-webkit-scrollbar { display: none; }
.gv-chips button { flex: none; min-height: 44px; padding: 0 16px; border: 1px solid #E0D3CB; border-radius: 99px; background: #fff; font-size: 15px; font-weight: 600; }
.gv-chips button[aria-pressed="true"] { border-color: var(--t); background: var(--t); color: #fff; }
.gv-head h1 { font-size: 22px; font-weight: 700; }
.gv-head button, .gv-sheet header button { display: grid; place-items: center; width: 44px; height: 44px; flex: none; border: 0; border-radius: 10px; background: #fff; }
.gv-body { display: grid; gap: 11px; padding: 2px 18px 22px; }
.gv-rows { position: relative; }
.gv .gv-cat { margin: 0; padding: 10px 0 8px; font-size: 16px; font-weight: 650; }
.gv .gv-cat:first-child { padding-top: 0; }
.gv-media { display: flex; align-items: center; gap: 12px; min-height: 63px; margin-bottom: 11px; border-radius: 10px; color: inherit; text-decoration: none; }
.gv-thumb { flex: none; width: 112px; height: 63px; border-radius: 10px; overflow: hidden; background: #E9DDD6; }
.gv-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .3s; }
.gv-thumb img.in { opacity: 1; }
.gv-none { display: grid; gap: 12px; justify-items: center; padding: 20px 0; }
.gv-none .gv-plain { padding: 0 20px; }
.gv-media b { display: block; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.gv-box { padding: 14px; border: 1px solid var(--line); border-radius: 14px; background: #fff; }
.gv-box h2 { margin-bottom: 12px; font-size: 16px; font-weight: 650; }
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
.gv-sheet { width: 100%; max-height: 92%; overflow: auto; padding: 16px 18px calc(16px + env(safe-area-inset-bottom, 0px)); border-radius: 22px 22px 0 0; background: #fff; }
.gv-sheet header { display: flex; justify-content: space-between; align-items: center; }
.gv-sheet h2 { font-size: 19px; }
.gv-contact { padding: 12px 0; border-top: 1px solid var(--line); }
.gv-contact p { margin-bottom: 8px; font-size: 15px; color: var(--ink2); }
.gv-contact div { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; }
.gv-contact a { display: grid; place-items: center; min-height: 46px; border: 1px solid var(--a); border-radius: 11px; color: var(--a); font-weight: 600; text-decoration: none; }
.gv-contact a:first-child { background: var(--a); color: #fff; }
/* ---- motion ---- */
.gv button, .gv-contact a, .gv-media { transition: transform .18s var(--ease), background-color .2s, border-color .2s, color .2s, opacity .2s; }
.gv button:active, .gv-contact a:active, .gv-media:active { transform: scale(.97); }
/* From page to page: forward comes in from the right, back from the left */
.gv-next-enter-active, .gv-prev-enter-active { transition: transform .32s var(--ease), opacity .24s; }
.gv-next-leave-active, .gv-prev-leave-active { transition: transform .32s var(--ease), opacity .18s; pointer-events: none; }
.gv-next-enter-from, .gv-prev-leave-to { opacity: 0; transform: translateX(36px); }
.gv-prev-enter-from, .gv-next-leave-to { opacity: 0; transform: translateX(-24px); }
/* Buttons and boxes of a page just opened come up one after another */
.fresh .gv-pick button, .fresh .gv-tile, .fresh .gv-box { animation: gv-up .38s var(--ease) backwards; animation-delay: calc(60ms + var(--i, 0) * 45ms); }
@keyframes gv-up { from { opacity: 0; transform: translateY(14px); } }
/* Songs and movies: filtered rows slide to their new place */
.gv-row-enter-active { transition: transform .3s var(--ease), opacity .24s; transition-delay: calc(var(--i, 0) * 22ms); }
.gv-row-move { transition: transform .3s var(--ease); }
.gv-row-leave-active { position: absolute; left: 0; right: 0; transition: opacity .14s; }
.gv-row-enter-from { opacity: 0; transform: translateY(12px); }
.gv-row-leave-to { opacity: 0; }
.gv-fade-enter-active, .gv-fade-leave-active { transition: opacity .2s; }
.gv-fade-enter-from, .gv-fade-leave-to { opacity: 0; }
.gv-rise-enter-active, .gv-rise-leave-active { transition: transform .32s var(--ease); }
.gv-rise-enter-from, .gv-rise-leave-to { transform: translateY(100%); }
.gv-pop-enter-active, .gv-pop-leave-active { transition: opacity .3s; }
.gv-pop-enter-active .gv-sheet, .gv-pop-leave-active .gv-sheet { transition: transform .3s var(--ease); }
.gv-pop-enter-from, .gv-pop-leave-to { opacity: 0; }
.gv-pop-enter-from .gv-sheet, .gv-pop-leave-to .gv-sheet { transform: translateY(100%); }
/* For guests whose phone is set to reduce motion */
@media (prefers-reduced-motion: reduce) {
  .gv, .gv * { animation: none !important; transition-duration: .01ms !important; transition-delay: 0s !important; scroll-behavior: auto !important; }
}
</style>
