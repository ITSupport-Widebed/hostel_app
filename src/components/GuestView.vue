<template>
  <!-- What a guest sees after scanning (29 Dec 2026). Used by the guest page and by the PMS's phone preview. -->
  <div class="gv" :lang="lang || 'en'">
    <!-- One page at a time. The key makes a change of page a transition: both are there for a moment, one on top of the other -->
    <div class="gv-stage" :inert="!!playing"><Transition :name="motion" appear><div class="gv-page" :key="pageKey" :class="{ fresh: motion === 'gv-next', mid: view === 'my' && !secret }" ref="pane">
      <template v-if="!lang">
        <div class="gv-hero" :class="{ pic: photo }"><img v-if="photo" class="gv-photo" :src="page.photo" alt="" @load="$event.target.classList.add('in')" @error="photoBad = true">
          <div class="gv-hello"><h1>{{ page.property }}</h1><p>{{ w.pick }}</p></div>
        </div>
        <div class="gv-pick">
          <button type="button" v-for="(l, i) in page.langs" :key="l" :lang="l" :style="{ '--i': i }" @click="setLang(l)">{{ names[l] }}</button>
        </div>
      </template>

      <template v-else-if="view === 'home'">
        <!-- The property's photo from the PMS; a property without one starts with the key card -->
        <div class="gv-hero" :class="{ pic: photo }"><img v-if="photo" class="gv-photo" :src="page.photo" alt="" @load="$event.target.classList.add('in')" @error="photoBad = true">
          <h1 class="gv-hello" :class="{ long: hello.title.length > 30 }">{{ hello.title }}</h1>
          <div class="gv-tools">
            <button type="button" class="gv-round" v-if="page.langs.length > 1" :aria-label="`${w.pick}: ${names[lang]}`" @click="setLang('')"><i v-html="svg('globe')"></i>{{ names[lang] }}</button>
            <a class="gv-round" v-if="map" :href="map.url" target="_blank" rel="noopener"><i v-html="svg('pin')"></i>{{ w.map }}</a>
          </div>
        </div>
        <component :is="page.hasPrivate ? 'button' : 'div'" class="gv-key" v-bind="page.hasPrivate ? { type: 'button', 'data-go': 'my' } : {}" @click="page.hasPrivate && go('my')">
          <span class="gv-key-top" v-if="page.hasPrivate">{{ w.my }}<i v-html="svg('key')"></i></span>
          <span>{{ w.unit }}<b>{{ page.unit }}</b></span>
          <span class="gv-key-go" v-if="page.hasPrivate">{{ secret ? w.myIn : w.mySub }}</span>
        </component>
        <p class="gv-text gv-more" v-if="hello.text">{{ hello.text }}</p>
        <div class="gv-grid">
          <button type="button" class="gv-tile" v-for="(k, i) in tiles" :key="k" :class="{ full: i === tiles.length - 1 && i % 2 === 0 }" :data-go="k" :style="{ '--i': i + 1 }" @click="go(k)"><i v-html="svg(k)"></i><span>{{ w[k] }}<small>{{ k === 'stay' ? staySub : w[k + 'Sub'] }}</small></span></button>
        </div>
      </template>

      <template v-else>
        <div class="gv-top">
          <div class="gv-head"><button type="button" ref="back" :aria-label="w.back" @click="go('home')"><i v-html="svg('back')"></i></button><h1>{{ w[view] }}</h1></div>
          <template v-if="isMedia && list.length">
            <div class="gv-search"><i v-html="svg('search')"></i>
              <input ref="find" type="search" v-model="q" :placeholder="searchWord" :aria-label="searchWord" enterkeyhint="search" autocomplete="off" @keydown.enter="$event.target.blur()">
              <Transition name="gv-fade"><button type="button" v-if="q" :aria-label="w.clear" @click="clearSearch"><i v-html="svg('x')"></i></button></Transition></div>
            <div class="gv-chips" v-if="cats.length > 1"><button type="button" v-for="c in ['all', ...cats]" :key="c" :aria-pressed="c === shownCat" @click="pickCat(c, $event)">{{ w[c] }}</button></div>
          </template>
        </div>
        <div class="gv-body">
          <template v-if="isMedia">
            <TransitionGroup tag="div" name="gv-row" class="gv-rows" appear>
              <component :is="r.head ? 'h2' : 'button'" v-for="(r, i) in rows" :key="r.key" :class="r.head ? 'gv-cat' : 'gv-media'" :style="{ '--i': Math.min(i, 8) }" v-bind="r.head ? {} : { type: 'button' }" @click="r.m && play(r.m, $event)">
                <template v-if="r.head">{{ w[r.head] }}</template>
                <template v-else><span class="gv-thumb"><img :src="`https://i.ytimg.com/vi/${r.m.id}/mqdefault.jpg`" alt="" width="112" height="63" loading="lazy" @load="$event.target.classList.add('in')"><i v-html="svg('play')"></i></span>
                  <span><b>{{ r.m.title }}</b><small>{{ w.play }}</small></span></template>
              </component>
            </TransitionGroup>
            <Transition name="gv-fade"><div class="gv-none" v-if="list.length && !rows.length"><p role="status">{{ w.noMatch }}</p><button type="button" class="gv-plain" @click="clearSearch">{{ w.clear }}</button></div></Transition>
            <p v-if="!list.length">{{ w.empty }}</p>
          </template>
          <div class="gv-box" v-else-if="view === 'bus'"><InfoText :text="info.bus" list icon="bus" /></div>
          <template v-else-if="view === 'stay'">
            <div class="gv-box" :class="{ dark: k === 'times' }" v-for="(k, i) in stayKeys" :key="k" :style="{ '--i': i }"><h2>{{ w[k] }}</h2>
              <a class="gv-spot" v-if="k === 'place' && spotMap" :href="map.url" target="_blank" rel="noopener" :aria-label="w.openMap"><iframe :src="spotMap" title="" tabindex="-1" loading="lazy"></iframe></a>
              <InfoText :text="k === 'place' ? placeText : info[k]" :list="k === 'rules'" :icon="k === 'rules' ? 'check' : k === 'times' ? 'clock' : k" :map="map?.url" :map-word="w.openMap" /></div>
          </template>
          <template v-else-if="secret">
            <div class="gv-box" :class="{ dark: k === 'wpw' }" v-for="(v, k, i) in secret" :key="k" :style="{ '--i': i }"><small>{{ w[k] }}</small><b class="gv-secret" v-if="k === 'wpw'">{{ v }}</b><InfoText v-else class="gv-note" :text="v" /></div>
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

    <Transition name="gv-rise" appear><div class="gv-bar" v-if="lang && page.contacts.length" :inert="!!playing"><button type="button" class="gv-call" ref="contact" @click="openSheet"><i v-html="svg('phone')"></i> {{ w.contact }}</button></div></Transition>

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

    <!-- The video plays here, in the middle of the screen. Some owners allow it on YouTube only: then a link to it -->
    <Transition name="gv-play"><div class="gv-over mid" v-if="playing" @click.self="stop" @keydown.esc="stop">
      <div class="gv-player" role="dialog" aria-modal="true" :aria-label="playing.title">
        <header><h2>{{ playing.title }}</h2><button type="button" ref="stop" :aria-label="w.close" @click="stop"><i v-html="svg('x')"></i></button></header>
        <div class="gv-video"><iframe v-if="!blocked" ref="video" :src="videoUrl" :title="playing.title" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" @load="listen"></iframe>
          <div v-else><p role="status">{{ w.noPlay }}</p><a :href="`https://www.youtube.com/watch?v=${playing.id}`" target="_blank" rel="noopener">{{ w.openYt }}</a></div></div>
      </div>
    </div></Transition>
  </div>
</template>

<script>
import InfoText from './InfoText.vue';
import { svg } from '@/lib/guest-icons.js';
import { helloOf, infoLines, isAddress, mapOf } from '@/lib/info-lines.js';
import { LANGS, CATS } from '@/lib/guest-page.js';
import { WORDS } from '@/lib/guest-words.js';

const YT = 'https://www.youtube-nocookie.com';   // YouTube's own player, without cookies until a video plays
const TILES = ['stay', 'bus', 'songs', 'movies'];
// Accents don't matter in a search: "cafe" finds "Café"
const plain = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default {
  components: { InfoText },
  props: {
    page: { type: Object, required: true },            // publicPage() in lib/guest-page.js
    signIn: { type: Function, required: true },        // async (bookingNo, password) -> { wpw, note }; throws with a message to show
    startLang: { type: String, default: '' },
    startSecret: { type: Object, default: null }       // already signed in on this phone
  },
  emits: ['lang', 'signout'],
  data() { return { lang: this.page.langs.includes(this.startLang) ? this.startLang : this.page.langs.length === 1 ? this.page.langs[0] : '', view: 'home', motion: 'gv-next', q: '', cat: 'all', sheet: false, no: '', password: '', busy: false, error: '', secret: this.startSecret, photoBad: false, playing: null, blocked: false, names: LANGS }; },
  computed: {
    w() { return WORDS[this.lang] || WORDS.en; },
    info() { return this.page.info[this.lang] || this.page.info.en || {}; },
    photo() { return !!this.page.photo && !this.photoBad; },
    // The heading: what staff wrote as the welcome message, else "Welcome to" and the property's name
    // Where they wrote it only in English, other languages get the usual words in their own language
    hello() {
      const usual = this.w.hello.replace('{p}', () => this.page.property), h = helloOf(this.info.welcome, usual);
      return this.lang !== 'en' && this.info.welcome === this.page.info.en?.welcome ? { ...h, title: usual } : h;
    },
    // What is inside Stay info, in a few words
    staySub() { return [this.info.wifi && this.w.wifi, this.map && this.w.address, this.info.rules && this.w.rules].filter(Boolean).join(', '); },
    stayKeys() { return ['times', 'wifi', 'place', 'rules'].filter(k => (k === 'place' ? this.placeText || this.spotMap : this.info[k])); },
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
      return TILES.filter(k => on[k]);
    },
    pageKey() { return !this.lang ? 'pick' : this.view === 'my' && this.secret ? 'my-in' : this.view; },
    // ---- songs and movies ----
    videoUrl() { return `${YT}/embed/${this.playing.id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`; },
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
  mounted() { window.addEventListener('message', this.fromVideo); },
  unmounted() { window.removeEventListener('message', this.fromVideo); },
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
    async play(m, e) { this.opener = e.currentTarget; this.blocked = false; this.playing = m; await this.$nextTick(); this.$refs.stop?.focus(); },
    async stop() { this.playing = null; await this.$nextTick(); this.opener?.focus({ preventScroll: true }); },
    // YouTube's player tells what happens in it once asked. 101, 150: the owner does not allow it outside YouTube; 100: removed or private
    listen() { this.$refs.video?.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); },
    fromVideo(e) {
      if (!this.playing || e.origin !== YT || e.source !== this.$refs.video?.contentWindow) return;
      let d; try { d = JSON.parse(e.data); } catch { return; }
      if (d.event === 'onError' && [100, 101, 150].includes(Number(d.info?.errorCode ?? d.info))) this.blocked = true;
    },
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
.gv { --a: #4B1528; --a2: #7A2B45; --blush: #F0C9B8; --tint: #F5E4DE; --ink: #1F1418; --ink2: #64565B; --bg: #ECEBEE; --line: #DDD9DD; --lift: 0 1px 2px rgba(31, 20, 24, .06), 0 10px 24px -12px rgba(31, 20, 24, .18); --ease: cubic-bezier(.2, .7, .3, 1); position: relative; height: 100%; display: flex; flex-direction: column; background: var(--bg); color: var(--ink); font-family: 'Inter Tight Variable', system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif; font-size: 16px; line-height: 1.45; text-align: left; overflow: hidden; color-scheme: light; }
.gv h1, .gv h2, .gv p { margin: 0; }
.gv :deep(svg) { display: block; width: 100%; }
.gv i { display: block; flex: none; width: 24px; }
.gv button { font: inherit; color: inherit; cursor: pointer; }
.gv :focus-visible { outline: 3px solid var(--a); outline-offset: 2px; }
.gv-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; }
.gv-page { position: absolute; inset: 0; overflow-y: auto; scroll-behavior: smooth; background: var(--bg); }
.gv-hero { position: relative; display: flex; align-items: flex-start; gap: 14px; padding: 20px; }
/* Dark at the top for the heading; the lower part melts into the page, so the photo has no edge */
.gv-hero.pic { min-height: 350px; padding-bottom: 142px; overflow: hidden; color: #fff; }
.gv-hero.pic::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgba(31, 20, 24, .74), rgba(31, 20, 24, .5) 34%, rgba(31, 20, 24, 0) 66%); }
.gv-hello { position: relative; z-index: 1; flex: 1; min-width: 0; }
.gv h1.gv-hello, .gv-hello h1 { font-size: 36px; line-height: 1.08; font-weight: 500; letter-spacing: -.035em; overflow-wrap: break-word; }
.gv h1.gv-hello.long { font-size: 28px; line-height: 1.14; letter-spacing: -.025em; }
.gv-hello p { margin-top: 8px; font-size: 17px; }
.gv-tools { position: relative; z-index: 1; display: grid; justify-items: end; gap: 8px; }
.gv-round { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 0; border-radius: 22px; background: #fff; color: var(--ink) !important; font-size: 15px !important; font-weight: 500 !important; text-decoration: none; }
.gv-round i { width: 18px; }
/* The room key card: the unit, and the way into My stay */
.gv-key { position: relative; display: flex; flex-direction: column; justify-content: space-between; align-items: stretch; gap: 14px; width: calc(100% - 40px); min-height: 200px; margin: 0 20px; padding: 18px 22px 20px; border: 0; border-radius: 24px; color: #fff !important; text-align: left; box-shadow: 0 22px 34px -18px rgba(75, 21, 40, .65);
  background: repeating-radial-gradient(circle at 91% 96%, transparent 0 20px, rgba(233, 185, 166, .3) 20.6px, transparent 21.4px) var(--a); }
.gv-hero.pic + .gv-key { margin-top: -118px; }
div.gv-key { min-height: 128px; justify-content: flex-end; }
.gv-key span { display: block; font-size: 15px; }
.gv-key b { display: block; font-size: 44px; font-weight: 500; line-height: 1.08; letter-spacing: -.03em; overflow-wrap: anywhere; }
.gv .gv-key-top { display: flex; justify-content: space-between; align-items: center; font-size: 17px; font-weight: 500; }
.gv .gv-key-go { align-self: flex-start; padding: 7px 14px; border-radius: 18px; background: var(--blush); color: var(--a); font-weight: 600; }
.gv-more { padding: 16px 20px 0; color: var(--ink2); }
.gv-photo { --fade: linear-gradient(#000 42%, rgba(0, 0, 0, .9) 52%, rgba(0, 0, 0, .68) 63%, rgba(0, 0, 0, .36) 75%, rgba(0, 0, 0, .1) 87%, transparent 97%); -webkit-mask-image: var(--fade); mask-image: var(--fade); position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .35s; }
.gv-photo.in { opacity: 1; }
.gv-pick { position: relative; display: grid; gap: 10px; padding: 0 20px 22px; }
.gv-hero.pic + .gv-pick { margin-top: -118px; }
.gv-pick button { min-height: 60px; padding: 0 20px; border: 0; border-radius: 20px; background: #fff; box-shadow: var(--lift); text-align: left; font-size: 18px; font-weight: 600; }
.gv-spot { display: block; height: 180px; margin: 8px 0 14px; border-radius: 11px; overflow: hidden; background: #DDD5D9; }
.gv-spot iframe { width: 100%; height: 100%; border: 0; pointer-events: none; }
.gv-note { margin-top: 8px; }
.gv-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding: 14px 20px 20px; }
.gv-tile { display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; gap: 12px; min-height: 132px; padding: 14px 16px; border: 0; border-radius: 22px; background: #fff; box-shadow: var(--lift); text-align: left; font-size: 18px !important; font-weight: 600 !important; line-height: 1.25; letter-spacing: -.01em; overflow-wrap: anywhere; }
.gv .gv-tile:lang(ta) { font-size: 14px !important; }
.gv h1.gv-hello:lang(ta) { font-size: 23px; line-height: 1.25; letter-spacing: 0; }
.gv-tile i { width: 44px; padding: 11px; border-radius: 22px; background: var(--tint); color: var(--a); }
.gv-tile small { margin-top: 2px; letter-spacing: 0; line-height: 1.35; }
.gv-tile.full { grid-column: 1 / -1; }
.gv small { display: block; font-size: 14px; font-weight: 400; color: var(--ink2); }
.gv-top { position: sticky; top: 0; z-index: 2; padding-bottom: 4px; background: var(--bg); }
.gv-head { display: flex; align-items: center; gap: 14px; padding: 20px 20px 14px; }
.gv-search { position: relative; display: flex; align-items: center; margin: 0 20px 10px; }
.gv-search > i { position: absolute; left: 14px; width: 20px; color: var(--ink2); pointer-events: none; }
.gv-search input { width: 100%; height: 48px; padding: 0 48px 0 44px; border: 1px solid #CFC8CC; border-radius: 14px; background: #fff; color: inherit; font: inherit; appearance: none; transition: border-color .2s, box-shadow .2s; }
.gv-search input:focus { outline: 0; border-color: var(--a); box-shadow: 0 0 0 3px rgba(75, 21, 40, .16); }
.gv-search input::placeholder { color: #6B6560; opacity: 1; }
.gv-search input::-webkit-search-cancel-button { display: none; }
.gv-search button { position: absolute; right: 2px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 12px; background: none; }
.gv-search button i { width: 18px; }
.gv-chips { display: flex; gap: 8px; padding: 3px 20px 8px; overflow-x: auto; scroll-behavior: smooth; scrollbar-width: none; }
.gv-chips::-webkit-scrollbar { display: none; }
.gv-chips button { flex: none; min-height: 44px; padding: 0 16px; border: 1px solid #D9D3D7; border-radius: 99px; background: #fff; font-size: 15px; font-weight: 600; }
.gv-chips button[aria-pressed="true"] { border-color: var(--a); background: var(--a); color: #fff; }
.gv-head h1 { font-size: 32px; line-height: 1.1; font-weight: 500; letter-spacing: -.035em; overflow-wrap: anywhere; }
.gv-head button, .gv-sheet header button { display: grid; place-items: center; width: 48px; height: 48px; flex: none; border: 0; border-radius: 24px; background: #fff; }
.gv-sheet header button { background: var(--bg); }
.gv-body { display: grid; gap: 11px; padding: 2px 20px 22px; }
.gv-rows { position: relative; }
.gv .gv-cat { margin: 0; padding: 10px 0 8px; font-size: 16px; font-weight: 650; }
.gv .gv-cat:first-child { padding-top: 0; }
.gv-media { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 63px; margin-bottom: 11px; padding: 0; border: 0; border-radius: 10px; background: none; text-align: left; }
.gv-thumb { position: relative; flex: none; width: 112px; height: 63px; border-radius: 10px; overflow: hidden; background: #DDD5D9; }
.gv-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .3s; }
.gv-thumb img.in { opacity: 1; }
.gv .gv-thumb i { position: absolute; left: 6px; bottom: 6px; width: 24px; padding: 6px; border-radius: 12px; background: rgba(31, 20, 24, .72); color: #fff; }
.gv-none { display: grid; gap: 12px; justify-items: center; padding: 20px 0; }
.gv-none .gv-plain { padding: 0 20px; }
.gv-media b { display: block; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.gv-box { padding: 18px; border-radius: 22px; background: #fff; box-shadow: var(--lift); }
.gv-box.dark { background: var(--a); color: #fff; --it-bg: rgba(255, 255, 255, .12); --it-fg: var(--blush); --it-soft: var(--blush); --it-link: var(--blush); }
.gv .gv-box.dark small, .gv .gv-box.dark h2 { color: var(--blush); }
.gv-box.dark :focus-visible { outline-color: var(--blush); }
.gv-box h2 { margin-bottom: 12px; font-size: 16px; font-weight: 600; color: var(--a2); }
.gv-text { white-space: pre-line; overflow-wrap: anywhere; }
.gv-secret { font-size: 26px; font-weight: 500; letter-spacing: -.01em; line-height: 1.3; overflow-wrap: anywhere; user-select: all; white-space: pre-line; }
/* The sign-in form in the middle; on a short screen it starts at the top and scrolls */
.gv-page.mid { display: flex; flex-direction: column; }
.mid .gv-body { flex: 1; align-content: center; }
.gv-form { display: grid; gap: 12px; }
.gv-form label { display: grid; gap: 5px; font-size: 15px; font-weight: 600; }
.gv-form input { width: 100%; height: 50px; padding: 0 14px; border: 1px solid #CFC8CC; border-radius: 12px; background: #fff; color: inherit; font: inherit; font-weight: 400; }
.gv-err { color: #B91C1C; }
.gv-main { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 52px; border: 0; border-radius: 16px; background: var(--a); color: #fff !important; font-weight: 600 !important; }
.gv-call { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 58px; border: 0; border-radius: 20px; background: #fff; box-shadow: var(--lift); font-size: 17px !important; font-weight: 600 !important; }
.gv-call i { width: 21px; }
.gv-main:disabled { opacity: .6; }
.gv-plain { min-height: 48px; border: 1px solid #DDD5D9; border-radius: 13px; background: #fff; font-weight: 600 !important; }
.gv-bar { padding: 8px 20px calc(16px + env(safe-area-inset-bottom, 0px)); background: var(--bg); }
.gv-over { position: absolute; inset: 0; z-index: 3; display: flex; align-items: flex-end; background: rgba(20, 16, 14, .5); }
.gv-sheet { width: 100%; max-height: 92%; overflow: auto; padding: 16px 18px calc(16px + env(safe-area-inset-bottom, 0px)); border-radius: 22px 22px 0 0; background: #fff; }
.gv-sheet header { display: flex; justify-content: space-between; align-items: center; }
.gv-sheet h2 { font-size: 19px; }
.gv-over.mid { align-items: center; padding: 16px; background: rgba(20, 16, 14, .72); }
.gv-player { width: 100%; max-height: 100%; overflow: auto; border-radius: 22px; background: #fff; }
.gv-player header { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 12px 12px 18px; }
.gv-player h2 { min-width: 0; font-size: 17px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.gv-player header button { display: grid; place-items: center; flex: none; width: 48px; height: 48px; border: 0; border-radius: 24px; background: var(--bg); }
.gv-video { aspect-ratio: 16 / 9; background: #000; color: #fff; }
.gv-video iframe { display: block; width: 100%; height: 100%; border: 0; }
.gv-video > div { display: grid; place-content: center; justify-items: center; gap: 14px; height: 100%; padding: 16px; text-align: center; }
.gv-video a { display: grid; place-items: center; min-height: 46px; padding: 0 20px; border-radius: 11px; background: #fff; color: var(--a); font-weight: 600; text-decoration: none; }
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
.fresh .gv-pick button, .fresh .gv-key, .fresh .gv-tile, .fresh .gv-box { animation: gv-up .38s var(--ease) backwards; animation-delay: calc(60ms + var(--i, 0) * 45ms); }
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
.gv-play-enter-active, .gv-play-leave-active { transition: opacity .24s; }
.gv-play-enter-active .gv-player, .gv-play-leave-active .gv-player { transition: transform .28s var(--ease); }
.gv-play-enter-from, .gv-play-leave-to { opacity: 0; }
.gv-play-enter-from .gv-player, .gv-play-leave-to .gv-player { transform: scale(.94); }
/* For guests whose phone is set to reduce motion */
@media (prefers-reduced-motion: reduce) {
  .gv, .gv * { animation: none !important; transition-duration: .01ms !important; transition-delay: 0s !important; scroll-behavior: auto !important; }
}
</style>
