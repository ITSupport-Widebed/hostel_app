<template>
  <!-- What a guest sees after scanning (29 Dec 2026). Used by the guest page and by the PMS's phone preview. -->
  <div class="gv" :class="{ kb: keys }" :lang="lang || 'en'" @pointerdown.capture="keys = false" @keydown.tab.capture="keys = true">
    <!-- A large, faint drawing of what the page is about -->
    <Transition name="gv-fade"><i class="gv-art" v-if="art" :key="art" v-html="svg(art)"></i></Transition>
    <!-- One page at a time. The key makes a change of page a transition: both are there for a moment, one on top of the other -->
    <div class="gv-stage" :inert="covered"><Transition :name="motion" appear><div class="gv-page" :key="pageKey" :class="{ fresh: motion === 'gv-next' }" ref="pane">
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
        <!-- My stay is the tenant portal: the guest signs in there, and stays signed in there -->
        <component :is="portal ? 'a' : 'div'" class="gv-key" v-bind="portal ? { href: portal, target: steps ? null : '_blank', rel: 'noopener' } : {}">
          <span class="gv-key-top" v-if="portal">{{ w.my }}<i v-html="svg('key')"></i></span>
          <span>{{ w.unit }}<b>{{ page.unit }}</b></span>
          <span class="gv-key-go" v-if="portal">{{ w.mySub }}</span>
        </component>
        <p class="gv-text gv-more" v-if="hello.text">{{ hello.text }}</p>
        <div class="gv-grid">
          <button type="button" class="gv-tile" v-for="(k, i) in tiles" :key="k" :class="{ full: i === tiles.length - 1 && i % 2 === 0 }" :data-go="k" :style="{ '--i': i + 1 }" @click="go(k)"><i v-html="svg(k)"></i><span>{{ w[k] }}<small>{{ k === 'stay' ? staySub : w[k + 'Sub'] }}</small></span></button>
        </div>
      </template>

      <template v-else>
        <div class="gv-top">
          <div class="gv-head"><button type="button" ref="back" :aria-label="w.back" @click="back"><i v-html="svg('back')"></i></button><h1>{{ w[view] }}</h1>
            <button type="button" class="gv-tv" :class="{ on: connected }" ref="tvOpener" v-if="isMedia && cast" @click="openTv(null)"><i v-html="svg('tv')"></i>{{ connected ? w.tvOn : w.tvConnect }}</button></div>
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
          <ShopList v-else-if="view === 'shop'" :items="page.shop.items" :w="w" @open="openShop" />
          <div class="gv-box" v-else-if="view === 'bus'"><InfoText :text="info.bus" list icon="bus" /></div>
          <template v-else-if="view === 'stay'">
            <div class="gv-box" :class="{ dark: k === 'times' }" v-for="(k, i) in stayKeys" :key="k" :style="{ '--i': i }"><h2>{{ w[k] }}</h2>
              <div class="gv-spot" v-if="k === 'place' && spotMap.length"><a :href="map.url" target="_blank" rel="noopener" :aria-label="w.openMap"><img v-for="t in spotMap" :key="t.src" :src="t.src" :style="{ left: `calc(50% + ${t.x}px)`, top: `calc(50% + ${t.y}px)` }" alt="" width="256" height="256"><i v-html="svg('pin')"></i></a>
                <a class="gv-osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></div>
              <InfoText :text="k === 'place' ? placeText : k === 'note' ? page.note : info[k]" :list="k === 'rules'" :icon="k === 'rules' ? 'check' : k === 'times' ? 'clock' : k" :map="map?.url" :map-word="w.openMap" />
              <div class="gv-wifi" v-if="k === 'wifi' && page.wpw"><small>{{ w.wpw }}</small><b class="gv-secret">{{ page.wpw }}</b>
                <button type="button" class="gv-copy" @click="copy(page.wpw)"><i :key="copied" v-html="svg(copied ? 'check' : 'copy')"></i><span aria-live="polite">{{ copied ? w.copied : w.copy }}</span></button></div></div>
          </template>
        </div>
      </template>
    </div></Transition></div>

    <!-- What the connected TV is doing; stays while the guest looks around -->
    <Transition name="gv-fade"><div class="gv-now" :class="{ low: !bar }" v-if="lang && tv" :inert="covered"><i v-html="svg('tv')"></i><p role="status"><b>{{ tv.title }}</b><small>{{ tvWord }}</small></p>
      <button type="button" v-if="tv.status === 'playing' || tv.status === 'paused'" :aria-label="tv.status === 'paused' ? w.tvResume : w.tvPause" @click="toTv(tv.status === 'paused' ? 'resume' : 'pause', tv)"><i v-html="svg(tv.status === 'paused' ? 'play' : 'pause')"></i></button>
      <button type="button" :aria-label="w.tvStop" @click="toTv('stop', tv)"><i v-html="svg('x')"></i></button></div></Transition>
    <Transition name="gv-rise" appear><div class="gv-bar" v-if="lang && bar" :inert="covered"><button type="button" class="gv-call gv-cart" ref="cartBar" v-if="bar === 'cart'" @click="openShop(null)"><i v-html="svg('shop')"></i><span>{{ w.viewCart }} ({{ count }})</span><b>{{ money(sum) }}</b></button><button type="button" class="gv-call" ref="contact" v-else @click="openSheet"><i v-html="svg('phone')"></i> {{ w.contact }}</button></div></Transition>

    <Transition name="gv-pop"><div class="gv-over" v-if="sheet" @click.self="back" @keydown.esc="back" @keydown.tab="trap">
      <div class="gv-sheet" ref="sheet" role="dialog" aria-modal="true" :aria-label="w.contact">
        <header><h2>{{ w.contact }}</h2><button type="button" ref="shut" :aria-label="w.close" @click="back"><i v-html="svg('x')"></i></button></header>
        <div class="gv-contact" v-for="c in page.contacts" :key="c.key">
          <b>{{ w[c.key] }}</b>
          <p>{{ c.no }}<template v-if="c.hrs"><br>{{ c.hrs }}</template></p>
          <div><a :href="`tel:+${c.digits}`">{{ w.call }}</a><a v-if="c.wa" :href="`https://wa.me/${c.digits}`" target="_blank" rel="noopener">WhatsApp</a></div>
        </div>
      </div>
    </div></Transition>

    <!-- One product of the shop, or the cart -->
    <Transition name="gv-pop"><div class="gv-over" v-if="shopBox" @click.self="back" @keydown.esc="back" @keydown.tab="trap">
      <div class="gv-sheet" ref="sheet" role="dialog" aria-modal="true" :aria-label="shopBox.item ? shopBox.item.name : w.cart">
        <header><h2>{{ shopBox.item ? shopBox.item.name : w.cart }}</h2><button type="button" ref="shutShop" :aria-label="w.close" @click="back"><i v-html="svg('x')"></i></button></header>
        <ShopSheet :w="w" :page="page" :item="shopBox.item" :lines="lines" :buyer="buyer" @add="addCart" @count="(l, n) => { cart = setCount(cart, l, n); }" @finish="cart = []; back()" />
      </div>
    </div></Transition>

    <!-- Connect TV, once per phone: pick a TV on the same Wi-Fi and press OK on its remote, or type the code on its screen -->
    <Transition name="gv-pop"><div class="gv-over" v-if="tvBox" @click.self="back" @keydown.esc="back" @keydown.tab="trap">
      <form class="gv-sheet" ref="sheet" role="dialog" aria-modal="true" :aria-label="w.tvConnect" novalidate @submit.prevent="connectTv">
        <header><h2>{{ connected ? w.tvOn : w.tvConnect }}</h2><button type="button" ref="shutTv" :aria-label="w.close" @click="back"><i v-html="svg('x')"></i></button></header>
        <button type="button" class="gv-plain gv-wide" v-if="connected" :disabled="tvBusy" @click="leaveTv">{{ w.tvLeave }}</button>
        <template v-else>
          <ol><li>{{ w.tvStep1 }} <b>{{ tvAddress }}</b></li><li>{{ w.tvStep2 }}</li></ol>
          <h3>{{ w.tvNear }}</h3>
          <div class="gv-tvs" role="status">
            <p v-if="tvAsking"><i v-html="svg('tv')"></i>{{ w.tvAllow }}</p>
            <template v-else><button type="button" class="gv-plain" v-for="t in tvs" :key="t.id" :disabled="tvBusy" @click="pickTv(t.id)"><i v-html="svg('tv')"></i>{{ w.tvName }} {{ t.no }}</button><p v-if="!tvs.length">{{ w.tvLook }}</p></template>
          </div>
          <label for="gv-tvcode">{{ w.tvCode }}</label>
          <input id="gv-tvcode" ref="tvInput" v-model="tvCode" maxlength="9" placeholder="ABC 234" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" :disabled="tvBusy" @input="tvBad = ''">
          <p class="gv-bad" role="alert" v-if="tvBad">{{ tvBad }}</p>
          <button class="gv-copy" :disabled="tvBusy || tvAsking || !tvCode.trim()"><i v-html="svg('tv')"></i>{{ tvBusy ? w.tvSending : tvNext ? w.tvPlay : w.tvConnect }}</button>
        </template>
      </form>
    </div></Transition>

    <!-- The video plays here, in the middle of the screen. Some owners allow it on YouTube only: then a link to it -->
    <Transition name="gv-play" @after-enter="ready = true"><div class="gv-over mid" v-if="playing" @click.self="back" @keydown.esc="back">
      <div class="gv-player" role="dialog" aria-modal="true" :aria-label="playing.title">
        <header><h2>{{ playing.title }}</h2><button type="button" ref="stop" :aria-label="w.close" @click="back"><i v-html="svg('x')"></i></button></header>
        <div class="gv-video" :style="{ backgroundImage: blocked ? 'none' : `url(https://i.ytimg.com/vi/${playing.id}/mqdefault.jpg)` }"><iframe v-if="ready && !blocked" ref="video" :src="videoUrl" :title="playing.title" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" @load="listen"></iframe>
          <div v-else-if="blocked"><p role="status">{{ w.noPlay }}</p><a :href="`https://www.youtube.com/watch?v=${playing.id}`" target="_blank" rel="noopener">{{ w.openYt }}</a></div></div>
        <div class="gv-cast" v-if="cast && !blocked"><button type="button" class="gv-copy" @click="playOnTv"><i v-html="svg('tv')"></i>{{ w.tvPlay }}</button></div>
      </div>
    </div></Transition>
  </div>
</template>

<script>
import InfoText from './InfoText.vue';
import ShopList from './ShopList.vue';
import ShopSheet from './ShopSheet.vue';
import { svg } from '@/lib/guest-icons.js';
import { helloOf, infoLines, isAddress, mapOf } from '@/lib/info-lines.js';
import { LANGS, CATS } from '@/lib/guest-page.js';
import { WORDS } from '@/lib/guest-words.js';
import { addTo, countOf, linesOf, money, setCount, totalOf } from '@/lib/shop.js';
import { tvStatus } from '@/lib/tv-status.js';

const YT = 'https://www.youtube-nocookie.com';   // YouTube's own player, without cookies until a video plays
const PORTAL = (import.meta.env.VITE_TENANT_PORTAL_URL || '').trim().replace(/\/$/, '');   // the tenant portal; a guest who is signed in there already goes straight in
const TILES = ['stay', 'bus', 'songs', 'movies', 'shop'];
// Accents don't matter in a search: "cafe" finds "Café"
const plain = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default {
  components: { InfoText, ShopList, ShopSheet },
  props: {
    page: { type: Object, required: true },            // publicPage() in lib/guest-page.js
    startView: { type: String, default: '' },          // 'shop' = opens there (an ad's button)
    startCart: { type: Array, default: () => [] },     // what this phone had in its cart, kept by GuestPage.vue
    startLang: { type: String, default: '' },
    cast: { type: Function, default: null },           // talks to the connected TV (GuestPage.vue); null = the PMS's preview, which has no TV
    connect: { type: Function, default: null }, findTvs: { type: Function, default: null }, askTv: { type: Function, default: null },
    connected: Boolean,
    steps: Boolean                                     // the phone's Back button closes what is open (not in the PMS's preview: it shares the PMS's history)
  },
  emits: ['lang', 'cart'],
  data() { return { lang: this.page.langs.includes(this.startLang) ? this.startLang : this.page.langs.length === 1 ? this.page.langs[0] : '', view: this.startView === 'shop' && this.page.shop ? 'shop' : 'home', shopBox: null, cart: this.startCart, buyer: { name: '', phone: '', email: '', note: '' }, motion: 'gv-next', q: '', cat: 'all', sheet: false, photoBad: false, playing: null, ready: false, blocked: false, tv: null, tvBox: false, tvNext: null, tvCode: '', tvBad: '', tvBusy: false, tvs: [], tvAsking: '', tvAddress: `${location.host}/tv`, copied: false, keys: false, names: LANGS, portal: PORTAL && `${PORTAL}/t/login` }; },
  computed: {
    w() { return WORDS[this.lang] || WORDS.en; },
    covered() { return !!(this.playing || this.tvBox || this.shopBox); },
    lines() { return linesOf(this.cart, this.page.shop?.items || []); },
    count() { return countOf(this.lines); },
    sum() { return totalOf(this.lines); },
    // The button at the bottom: the cart while in the shop with something in it, else Contact us
    bar() { return this.view === 'shop' && this.count ? 'cart' : this.page.contacts.length ? 'contact' : ''; },
    info() { return this.page.info[this.lang] || this.page.info.en || {}; },
    photo() { return !!this.page.photo && !this.photoBad; },
    usual() { return this.w.hello.replace('{p}', () => this.page.property); },
    // The heading: what staff wrote as the welcome message, else "Welcome to" and the property's name
    // Where they wrote it only in English, other languages get the usual words in their own language
    hello() {
      const usual = this.usual, h = helloOf(this.info.welcome, usual);
      return this.lang !== 'en' && this.info.welcome === this.page.info.en?.welcome ? { ...h, title: usual } : h;
    },
    // What is inside Stay info, in a few words
    staySub() { return [(this.info.wifi || this.page.wpw) && this.w.wifi, this.map && this.w.address, this.info.rules && this.w.rules].filter(Boolean).join(', '); },
    stayKeys() { return ['times', 'wifi', 'note', 'place', 'rules'].filter(k => (k === 'place' ? this.placeText || this.spotMap : k === 'note' ? this.page.note : this.info[k] || (k === 'wifi' && this.page.wpw))); },
    // The address staff wrote, else the property's own from the PMS
    written() { return infoLines(this.info.place).find(r => r.label && isAddress(r.label))?.value || ''; },
    placeText() { const a = this.page.place.address; return [!this.written && a && `${this.w.address}: ${a}`, this.info.place].filter(Boolean).join('\n'); },
    map() { return mapOf({ ...this.page.place, property: this.page.property, address: this.written || this.page.place.address }); },
    // A small map picture when the property has an exact pin: OpenStreetMap's own tiles, laid out around the pin
    spotMap() {
      const s = this.map?.spot; if (!s) return [];
      const z = 16, n = 2 ** z, a = s.lat * Math.PI / 180, x = (s.lng + 180) / 360 * n, y = (1 - Math.asinh(Math.tan(a)) / Math.PI) / 2 * n, px = v => Math.round(v * 256);
      return [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => ({ i: Math.floor(x) + i, j: Math.floor(y) + j })))
        .map(t => ({ src: `https://tile.openstreetmap.org/${z}/${t.i}/${t.j}.png`, x: px(t.i - x), y: px(t.j - y) })).filter(t => t.y < 90 && t.y > -346);
    },
    // A button with nothing behind it is left out
    tiles() {
      const has = t => this.page.media.some(m => m.type === t);
      const on = { songs: has('songs'), movies: has('movies'), stay: this.stayKeys.length > 0, bus: !!this.info.bus, shop: !!this.page.shop };
      return TILES.filter(k => on[k]);
    },
    art() { return !this.lang ? 'globe' : this.view === 'home' ? '' : this.view; },
    pageKey() { return this.lang ? this.view : 'pick'; },
    tvWord() { return { sending: this.w.tvSending, playing: this.w.tvPlaying, paused: this.w.tvPaused, press: this.w.tvPress, blocked: this.w.noPlay }[this.tv.status] || this.w.tvFail; },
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
  watch: { cart(c) { this.$emit('cart', c); }, 'page.shop'(s) { if (!s && this.view === 'shop') { this.view = 'home'; this.shopBox = null; } }, 'page.photo'() { this.photoBad = false; }, 'page.langs'(l) { if (this.lang && !l.includes(this.lang)) this.lang = 'en'; }, q() { this.toTop(); } },
  mounted() { window.addEventListener('message', this.fromVideo); if (this.steps) { window.addEventListener('popstate', this.popped); if (this.view !== 'home') this.step(); } if (this.connected) this.lookAtTv(this.tvTurn = 1); },
  unmounted() { this.tvTurn = 0; this.tvAsking = ''; this.tvBox = false; clearTimeout(this.tvTimer); clearTimeout(this.findTimer); window.removeEventListener('message', this.fromVideo); window.removeEventListener('popstate', this.popped); clearTimeout(this.leaving); clearTimeout(this.readyTimer); },
  methods: {
    svg, money, setCount,
    setLang(l) { this.motion = l ? 'gv-next' : 'gv-prev'; this.lang = l; this.view = 'home'; if (l) this.$emit('lang', l); },
    // ---- Back: a step in the browser's history for each page or popup that opens, so the phone's Back button closes it ----
    step() { if (this.steps) history.pushState({ gv: 1 }, ''); },
    back() {
      if (!this.steps) return this.undo();
      if (this.leaving) return;   // a double tap must not leave the guest page
      this.leaving = setTimeout(this.popped, 600);   // should the browser not answer
      history.back();
    },
    popped() { clearTimeout(this.leaving); this.leaving = 0; this.undo(); },
    undo() { if (this.playing) this.stop(); else if (this.tvBox) this.closeTv(); else if (this.shopBox) this.closeShop(); else if (this.sheet) this.closeSheet(); else if (this.view !== 'home') this.show('home'); },
    go(v) { this.step(); return this.show(v); },
    async show(v) {
      const from = this.view;
      this.motion = v === 'home' ? 'gv-prev' : 'gv-next';
      this.view = v; this.q = ''; this.cat = 'all';
      await this.$nextTick();
      (v === 'home' ? this.$el.querySelector(`[data-go="${from}"]`) : this.$refs.back)?.focus({ preventScroll: true });
    },
    toTop() { this.$refs.pane?.scrollTo(0, 0); },
    // Moves only the row of categories. scrollIntoView would also move the PMS's phone frame around this page
    pickCat(c, e) {
      const b = e.currentTarget, row = b.parentElement, at = b.getBoundingClientRect(), box = row.getBoundingClientRect();
      this.cat = c; this.toTop(); row.scrollLeft += at.left + at.width / 2 - box.left - box.width / 2;
    },
    clearSearch() { this.q = ''; this.$refs.find?.focus(); },
    // The player reads its size once, when it starts. So it starts after the popup has stopped moving (the timer: should the browser skip the motion)
    async play(m, e) { this.step(); this.opener = e.currentTarget; this.blocked = this.ready = false; this.playing = m; clearTimeout(this.readyTimer); this.readyTimer = setTimeout(() => { this.ready = true; }, 600); await this.$nextTick(); this.$refs.stop?.focus({ preventScroll: true }); },
    async stop() { clearTimeout(this.readyTimer); this.playing = null; await this.$nextTick(); this.opener?.focus({ preventScroll: true }); },
    // YouTube's player tells what happens in it once asked. 101, 150: the owner does not allow it outside YouTube; 100: removed or private
    listen() { this.fitVideo(); setTimeout(this.fitVideo, 1500); this.$refs.video?.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); },
    // One pixel more and back: the player measures itself again and fills the popup
    fitVideo() { const f = this.$refs.video; if (f) { f.style.height = 'calc(100% + 2px)'; setTimeout(() => { f.style.height = ''; }, 80); } },
    fromVideo(e) {
      if (!this.playing || e.origin !== YT || e.source !== this.$refs.video?.contentWindow) return;
      let d; try { d = JSON.parse(e.data); } catch { return; }
      if (d.event === 'onReady') this.fitVideo();
      if (d.event === 'onError' && [100, 101, 150].includes(Number(d.info?.errorCode ?? d.info))) this.blocked = true;
    },
    // ---- the shop ----
    async openShop(item) { this.step(); this.opener = document.activeElement; this.shopBox = { item }; await this.$nextTick(); this.$refs.shutShop?.focus({ preventScroll: true }); },
    async closeShop() { this.shopBox = null; await this.$nextTick(); (this.opener?.isConnected ? this.opener : this.$refs.cartBar || this.$refs.back)?.focus({ preventScroll: true }); },
    addCart(line) { this.cart = addTo(this.cart, line); this.back(); },
    // ---- the TV ----
    // Not connected yet: the popup for the code takes the place of the video's (and its step in the history), then the video plays
    playOnTv() {
      const m = this.playing;
      if (this.connected) { this.back(); this.toTv('play', m); }
      else { clearTimeout(this.readyTimer); this.playing = null; this.openTv(m, true); }
    },
    async openTv(next, stepped) {
      if (!stepped) this.step();
      this.tvNext = next; this.tvCode = this.tvBad = this.tvAsking = ''; this.tvs = []; this.tvBox = true; if (!this.connected) this.lookForTvs();
      await this.$nextTick(); this.$refs.shutTv?.focus({ preventScroll: true });
    },
    async closeTv() { this.tvBox = false; this.tvAsking = ''; clearTimeout(this.findTimer); this.tvNext = null; await this.$nextTick(); this.$refs.tvOpener?.focus({ preventScroll: true }); },
    // As long as the popup is open: a TV shows up a moment after its page was opened
    async lookForTvs() {
      clearTimeout(this.findTimer);
      if (!document.hidden && !this.tvAsking) { try { const found = await this.findTvs(); if (!this.tvAsking) this.tvs = found; } catch { /* asked again below */ } }
      if (this.tvBox && !this.connected) { clearTimeout(this.findTimer); this.findTimer = setTimeout(this.lookForTvs, 4000); }
    },
    async pickTv(id) {
      this.tvAsking = id; this.tvBad = '';
      try { if (await this.askTv(id, () => this.tvAsking === id)) this.joined(); }
      catch (e) { if (this.tvAsking === id) this.tvBad = e.status === 409 ? this.w.tvDenied : this.w.tvFail; }
      if (this.tvAsking === id) this.tvAsking = '';
    },
    // Connected: the popup closes, and the video they wanted plays
    joined() {
      const next = this.tvNext;
      if (this.tvBox) this.back();
      if (next) this.toTv('play', next); else this.lookAtTv(this.tvTurn = (this.tvTurn || 0) + 1);
    },
    async connectTv() {
      if (this.tvBusy || this.tvAsking || this.connected || !this.tvCode.trim()) return;
      this.tvBusy = true; this.tvBad = '';
      try {
        await this.connect(this.tvCode);
        this.joined();
      } catch (e) { this.tvBad = e.status === 409 ? this.w.tvWrong : this.w.tvFail; }
      this.tvBusy = false;
    },
    async leaveTv() {
      this.tvBusy = true; this.tvTurn = (this.tvTurn || 0) + 1; clearTimeout(this.tvTimer);
      try { await this.cast('leave'); } catch { /* it was gone already, or no internet: then it still says connected */ }
      this.tvBusy = false; if (!this.connected) this.tv = null; if (this.tvBox) this.back();
    },
    // One tap at a time counts: an answer to an earlier one is dropped (tvTurn)
    async toTv(act, { id, title }) {
      const turn = this.tvTurn = (this.tvTurn || 0) + 1;
      clearTimeout(this.tvTimer); this.tvSince = Date.now();
      this.tv = act === 'stop' ? null : { id, title, status: 'sending' };
      try { await this.cast(act, id); if (act !== 'stop') this.lookAtTv(turn); }
      catch {
        if (turn !== this.tvTurn) return;
        this.tv = this.connected ? { id, title, status: 'fail' } : null;
        if (!this.connected && act === 'play' && !this.playing && !this.tvBox) this.openTv({ id, title });   // disconnected meanwhile: ask for the new code
      }
    },
    // Often until the TV answers, then now and then: the video ends, or someone else in the unit picks another
    async lookAtTv(turn) {
      let wait = 15000;
      if (!document.hidden) {
        let s; try { s = await this.cast('state'); } catch { s = null; }
        if (turn !== this.tvTurn) return;
        if (!this.connected) { this.tv = null; return; }
        if (s) {
          const status = tvStatus(s, this.tvSince ? Date.now() - this.tvSince : Infinity);
          // Nothing on, or an old tap the TV never took: no bar when the page has just opened
          if (status === 'off' || (status === 'fail' && !this.tv)) { this.tv = null; return; }
          this.tv = { id: s.now.id, title: s.now.title, status };
          if (status === 'fail' || status === 'blocked') return;
          if (status === 'sending' || status === 'press') wait = 2000;
        }
      }
      this.tvTimer = setTimeout(() => this.lookAtTv(turn), wait);
    },
    async copy(text) {
      try { await navigator.clipboard.writeText(text); }
      catch {   // older phones, and inside the PMS's frame
        const t = Object.assign(document.createElement('textarea'), { value: text, readOnly: true, style: 'position:fixed;opacity:0' });
        document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return;
      }
      this.copied = true; clearTimeout(this.copyTimer); this.copyTimer = setTimeout(() => { this.copied = false; }, 2500);
    },
    // The popup is still below the screen when it gets the focus: without preventScroll the whole page jumps up to it
    async openSheet() { this.step(); this.sheet = true; await this.$nextTick(); this.$refs.shut?.focus({ preventScroll: true }); },
    async closeSheet() { this.sheet = false; await this.$nextTick(); this.$refs.contact?.focus({ preventScroll: true }); },
    // Tab stays inside the popup
    trap(e) {
      const all = [...this.$refs.sheet.querySelectorAll('a, button:not(:disabled), input:not(:disabled)')], first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
};
</script>

<style scoped>
.gv { --a: #4B1528; --a2: #7A2B45; --blush: #F0C9B8; --tint: #F5E4DE; --ink: #1F1418; --ink2: #64565B; --bg: #F3EDEB; --line: #E0D8D8; --edge: #8C7F84; --lift: 0 1px 2px rgba(31, 20, 24, .06), 0 10px 24px -12px rgba(31, 20, 24, .18); --ease: cubic-bezier(.2, .7, .3, 1); position: relative; height: 100%; display: flex; flex-direction: column; color: var(--ink); font-family: 'Inter Tight Variable', system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif; font-size: 16px; line-height: 1.45; text-align: left; overflow: hidden; overflow: clip; color-scheme: light; -webkit-tap-highlight-color: transparent; }
/* The background: warm light from below and the rings of the key card. The top stays plain, as the headings there stick while a list scrolls */
.gv { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='520' height='520' fill='none' stroke='%237A2B45' stroke-width='1.2'%3E%3Ccircle cx='260' cy='260' r='20' stroke-opacity='0.300'/%3E%3Ccircle cx='260' cy='260' r='39' stroke-opacity='0.278'/%3E%3Ccircle cx='260' cy='260' r='58' stroke-opacity='0.256'/%3E%3Ccircle cx='260' cy='260' r='77' stroke-opacity='0.233'/%3E%3Ccircle cx='260' cy='260' r='96' stroke-opacity='0.211'/%3E%3Ccircle cx='260' cy='260' r='115' stroke-opacity='0.189'/%3E%3Ccircle cx='260' cy='260' r='134' stroke-opacity='0.167'/%3E%3Ccircle cx='260' cy='260' r='153' stroke-opacity='0.144'/%3E%3Ccircle cx='260' cy='260' r='172' stroke-opacity='0.122'/%3E%3Ccircle cx='260' cy='260' r='191' stroke-opacity='0.100'/%3E%3Ccircle cx='260' cy='260' r='210' stroke-opacity='0.078'/%3E%3Ccircle cx='260' cy='260' r='229' stroke-opacity='0.056'/%3E%3Ccircle cx='260' cy='260' r='248' stroke-opacity='0.033'/%3E%3C/svg%3E") right -230px bottom -190px no-repeat, url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='520' height='520' fill='none' stroke='%237A2B45' stroke-width='1.2'%3E%3Ccircle cx='260' cy='260' r='20' stroke-opacity='0.170'/%3E%3Ccircle cx='260' cy='260' r='39' stroke-opacity='0.157'/%3E%3Ccircle cx='260' cy='260' r='58' stroke-opacity='0.145'/%3E%3Ccircle cx='260' cy='260' r='77' stroke-opacity='0.132'/%3E%3Ccircle cx='260' cy='260' r='96' stroke-opacity='0.120'/%3E%3Ccircle cx='260' cy='260' r='115' stroke-opacity='0.107'/%3E%3Ccircle cx='260' cy='260' r='134' stroke-opacity='0.094'/%3E%3Ccircle cx='260' cy='260' r='153' stroke-opacity='0.082'/%3E%3Ccircle cx='260' cy='260' r='172' stroke-opacity='0.069'/%3E%3Ccircle cx='260' cy='260' r='191' stroke-opacity='0.057'/%3E%3Ccircle cx='260' cy='260' r='210' stroke-opacity='0.044'/%3E%3Ccircle cx='260' cy='260' r='229' stroke-opacity='0.031'/%3E%3Ccircle cx='260' cy='260' r='248' stroke-opacity='0.019'/%3E%3C/svg%3E") left -330px top 44% no-repeat,
  radial-gradient(110% 55% at 100% 100%, #F4CDBC, rgba(244, 205, 188, 0) 72%), radial-gradient(80% 36% at 0 62%, #F3DCDA, rgba(243, 220, 218, 0)), var(--bg); }
.gv-art { position: absolute; right: -46px; bottom: 92px; width: 250px !important; color: var(--a2); opacity: .26; transform: rotate(-8deg); pointer-events: none; }
.gv-art :deep(svg) { stroke-width: .24; }
.gv h1, .gv h2, .gv p { margin: 0; }
.gv :deep(svg) { display: block; width: 100%; }
.gv i { display: block; flex: none; width: 24px; }
.gv button { font: inherit; color: inherit; cursor: pointer; }
/* The ring is for people who move with the keyboard; a page that was opened by a tap shows none */
.gv :focus-visible { outline: none; }
.gv.kb :focus-visible { outline: 3px solid var(--a); outline-offset: 2px; }
.gv-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; overflow: clip; -webkit-mask-image: linear-gradient(#000 calc(100% - 14px), transparent); mask-image: linear-gradient(#000 calc(100% - 14px), transparent); }
.gv-page { position: absolute; inset: 0; overflow-y: auto; scroll-behavior: smooth; }
.gv-hero { position: relative; display: flex; align-items: flex-start; gap: 14px; padding: 20px; }
/* Dark at the top for the heading; the lower part melts into the page, so the photo has no edge */
.gv-hero.pic { min-height: 350px; padding-bottom: 142px; overflow: hidden; color: #fff; }
.gv-hero.pic::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgba(31, 20, 24, .74), rgba(31, 20, 24, .5) 34%, rgba(31, 20, 24, 0) 66%); }
.gv-hello { position: relative; z-index: 1; flex: 1; min-width: 0; }
.gv h1.gv-hello, .gv-hello h1 { font-size: 36px; line-height: 1.08; font-weight: 500; letter-spacing: -.035em; overflow-wrap: break-word; }
.gv h1.gv-hello.long { font-size: 28px; line-height: 1.14; letter-spacing: -.025em; }
@media (max-width: 350px) { .gv h1.gv-hello, .gv-hello h1 { font-size: 29px; } }
.gv-hello p { margin-top: 8px; font-size: 17px; }
.gv-tools { position: relative; z-index: 1; display: grid; justify-items: end; gap: 8px; }
.gv-round { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 0; border-radius: 22px; background: #fff; color: var(--ink) !important; font-size: 15px !important; font-weight: 500 !important; text-decoration: none; }
.gv-round i { width: 18px; }
/* The room key card: the unit, and the way into My stay */
.gv-key { position: relative; display: flex; text-decoration: none; flex-direction: column; justify-content: space-between; align-items: stretch; gap: 14px; width: calc(100% - 40px); min-height: 200px; margin: 0 20px; padding: 18px 22px 20px; border: 0; border-radius: 24px; color: #fff !important; text-align: left; box-shadow: 0 22px 34px -18px rgba(75, 21, 40, .65);
  background: repeating-radial-gradient(circle at 91% 96%, transparent 0 20px, rgba(233, 185, 166, .3) 20.6px, transparent 21.4px) var(--a); }
.gv-hero.pic + .gv-key { margin-top: -118px; }
div.gv-key { min-height: 128px; justify-content: flex-end; }
.gv-key span { display: block; font-size: 15px; }
.gv-key b { display: block; font-size: 44px; font-weight: 500; line-height: 1.08; letter-spacing: -.03em; overflow-wrap: anywhere; }
.gv .gv-key-top { display: flex; justify-content: space-between; align-items: center; font-size: 17px; font-weight: 500; }
.gv .gv-key-go { align-self: flex-start; padding: 7px 14px; border-radius: 18px; background: var(--blush); color: var(--a); font-weight: 600; }
.gv-more { padding: 16px 20px 0; color: var(--ink2); }
.gv-photo { --fade: linear-gradient(#000 42%, rgba(0, 0, 0, .9) 52%, rgba(0, 0, 0, .68) 63%, rgba(0, 0, 0, .36) 75%, rgba(0, 0, 0, .1) 87%, transparent 97%); -webkit-mask-image: var(--fade); mask-image: var(--fade); position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transform: scale(1.07); transform-origin: 50% 100%; transition: opacity .6s, transform 1.8s var(--ease); }
.gv-photo.in { opacity: 1; transform: none; }
.gv-pick { position: relative; display: grid; gap: 10px; padding: 0 20px 22px; }
.gv-hero.pic + .gv-pick { margin-top: -118px; }
.gv-pick button { min-height: 60px; padding: 0 20px; border: 0; border-radius: 20px; background: #fff; box-shadow: var(--lift); text-align: left; font-size: 18px; font-weight: 600; }
.gv-spot { position: relative; height: 180px; margin: 8px 0 14px; border-radius: 11px; overflow: hidden; background: #E9E1DF; }
.gv-spot > a:first-child { position: absolute; inset: 0; }
.gv-spot img { position: absolute; max-width: none; }
.gv-spot i { position: absolute; left: 50%; top: 50%; width: 44px; margin: -38px 0 0 -22px; color: var(--a); }
.gv-spot i :deep(path) { fill: var(--a); stroke: #fff; }
.gv-spot i :deep(circle) { fill: #fff; stroke: none; }
.gv-spot .gv-osm { position: absolute; right: 0; bottom: 0; padding: 2px 7px; border-radius: 8px 0 0; background: rgba(255, 255, 255, .85); color: var(--ink2); font-size: 11px; text-decoration: none; }
.gv-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding: 14px 20px 20px; }
.gv-tile { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-height: 132px; padding: 14px 16px; border: 0; border-radius: 22px; background: #fff; box-shadow: var(--lift); text-align: left; font-size: 18px !important; font-weight: 600 !important; line-height: 1.25; letter-spacing: -.01em; overflow-wrap: anywhere; }
.gv .gv-tile:lang(ta) { font-size: 14px !important; }
.gv h1.gv-hello:lang(ta) { font-size: 23px; line-height: 1.25; letter-spacing: 0; }
.gv-tile i { width: 44px; padding: 11px; border-radius: 22px; background: var(--tint); color: var(--a); }
.gv-tile small { margin-top: 2px; letter-spacing: 0; line-height: 1.35; }
.gv-tile.full { grid-column: 1 / -1; }
.gv small { display: block; font-size: 14px; font-weight: 400; color: var(--ink2); }
.gv-top { position: sticky; top: 0; z-index: 2; background: var(--bg); }
.gv-top::after { content: ''; position: absolute; left: 0; right: 0; top: 100%; height: 10px; background: linear-gradient(var(--bg), rgba(243, 237, 235, 0)); pointer-events: none; }
.gv-head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 20px 20px 14px; }
.gv-search { position: relative; display: flex; align-items: center; margin: 0 20px 10px; }
.gv-search > i { position: absolute; left: 14px; width: 20px; color: var(--ink2); pointer-events: none; }
.gv-search input { width: 100%; height: 48px; padding: 0 48px 0 44px; border: 1px solid var(--edge); border-radius: 14px; background: #fff; color: inherit; font: inherit; appearance: none; transition: border-color .2s, box-shadow .2s; }
.gv-search input:focus { outline: 0; border-color: var(--a); box-shadow: 0 0 0 3px rgba(75, 21, 40, .16); }
.gv-search input::placeholder { color: #6B6560; opacity: 1; }
.gv-search input::-webkit-search-cancel-button { display: none; }
.gv-search button { position: absolute; right: 2px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 12px; background: none; }
.gv-search button i { width: 18px; }
.gv-chips { display: flex; gap: 8px; padding: 3px 20px 8px; overflow-x: auto; scroll-behavior: smooth; scrollbar-width: none; }
.gv-chips::-webkit-scrollbar { display: none; }
.gv-chips button { flex: none; min-height: 44px; padding: 0 16px; border: 1px solid #D9D3D7; border-radius: 99px; background: #fff; font-size: 15px; font-weight: 600; }
.gv-chips button[aria-pressed="true"] { border-color: var(--a); background: var(--a); color: #fff; }
.gv-head h1 { max-width: calc(100% - 62px); font-size: 32px; line-height: 1.1; font-weight: 500; letter-spacing: -.035em; overflow-wrap: anywhere; }
.gv-head button, .gv-sheet header button { display: grid; place-items: center; width: 48px; height: 48px; flex: none; border: 0; border-radius: 24px; background: #fff; }
.gv-sheet header button { background: var(--bg); }
.gv-body { display: grid; gap: 11px; padding: 10px 20px 22px; }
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
.gv-box.dark { background: repeating-radial-gradient(circle at 96% 104%, transparent 0 20px, rgba(233, 185, 166, .2) 20.6px, transparent 21.4px) var(--a); color: #fff; --it-bg: rgba(255, 255, 255, .12); --it-fg: var(--blush); --it-soft: var(--blush); --it-link: var(--blush); }
.gv .gv-box.dark small, .gv .gv-box.dark h2 { color: var(--blush); }
.gv-box.dark :focus-visible { outline-color: var(--blush); }
.gv-box h2 { margin-bottom: 12px; font-size: 16px; font-weight: 600; color: var(--a2); }
.gv-text { white-space: pre-line; overflow-wrap: anywhere; }
.gv-secret { font-size: 26px; font-weight: 500; letter-spacing: -.01em; line-height: 1.3; overflow-wrap: anywhere; user-select: all; white-space: pre-line; }
/* The Wi-Fi password in Stay info, with its Copy button */
.gv-wifi { margin-top: 16px; }
.gv-wifi b { display: block; }
.gv-copy { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 48px; margin-top: 12px; border: 0; border-radius: 14px; background: var(--blush); color: var(--a) !important; font-weight: 600 !important; }
.gv-copy i { width: 20px; }
.gv-call { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 58px; border: 0; border-radius: 20px; background: #fff; box-shadow: var(--lift); font-size: 17px !important; font-weight: 600 !important; }
.gv-call i { width: 21px; }
.gv .gv-cart { justify-content: flex-start; padding: 0 20px; background: var(--a); color: #fff; }
.gv-cart b { margin-left: auto; font-weight: 600; }
.gv-plain { min-height: 48px; border: 1px solid #DDD5D9; border-radius: 13px; background: #fff; font-weight: 600 !important; }
.gv-bar { padding: 8px 20px calc(16px + env(safe-area-inset-bottom, 0px)); }
.gv-over { position: absolute; inset: 0; z-index: 3; display: flex; align-items: flex-end; background: rgba(20, 16, 14, .5); }
.gv-sheet { width: 100%; max-height: 92%; overflow: auto; padding: 16px 18px calc(16px + env(safe-area-inset-bottom, 0px)); border-radius: 22px 22px 0 0; background: #fff; }
.gv-sheet header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.gv-sheet h2 { min-width: 0; font-size: 19px; line-height: 1.3; overflow-wrap: anywhere; }
.gv-over.mid { align-items: center; padding: 16px; background: rgba(20, 16, 14, .72); }
.gv-player { width: 100%; max-height: 100%; overflow: auto; border-radius: 22px; background: #fff; }
.gv-player header { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 12px 12px 18px; }
.gv-player h2 { min-width: 0; font-size: 17px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.gv-player header button { display: grid; place-items: center; flex: none; width: 48px; height: 48px; border: 0; border-radius: 24px; background: var(--bg); }
.gv-video { aspect-ratio: 16 / 9; background: #000 center / cover; color: #fff; overflow: hidden; }
.gv-video iframe { display: block; width: 100%; height: calc(100% + 1px); border: 0; }
.gv-video > div { display: grid; place-content: center; justify-items: center; gap: 14px; height: 100%; padding: 16px; text-align: center; }
.gv-video a { display: grid; place-items: center; min-height: 46px; padding: 0 20px; border-radius: 11px; background: #fff; color: var(--a); font-weight: 600; text-decoration: none; }
.gv .gv-tv { display: flex; align-items: center; gap: 8px; width: auto; height: auto; min-height: 44px; margin-left: auto; padding: 6px 14px; border-radius: 22px; font-size: 15px; font-weight: 600; line-height: 1.2; text-align: left; }
.gv .gv-tv i { width: 20px; }
.gv .gv-tv.on { background: var(--a); color: #fff; }
.gv-sheet ol { margin: 6px 0 16px; padding-left: 22px; }
.gv-sheet li { padding: 4px 0; }
.gv-sheet li b { overflow-wrap: anywhere; user-select: all; }
.gv-sheet h3 { margin: 0 0 8px; font-size: 16px; font-weight: 600; }
.gv-tvs { display: grid; gap: 8px; margin-bottom: 18px; }
.gv-tvs .gv-plain { display: flex; align-items: center; gap: 12px; min-height: 54px; padding: 0 16px; border-color: var(--edge); font-size: 17px; }
.gv-tvs p { color: var(--ink2); font-size: 15px; }
.gv-tvs p:has(i) { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 13px; background: var(--tint); color: var(--a); font-weight: 600; }
.gv-tvs p i { animation: gv-wait 1.4s ease-in-out infinite alternate; }
@keyframes gv-wait { to { opacity: .35; } }
.gv-sheet label { display: block; margin-bottom: 6px; font-weight: 600; }
.gv-sheet input { width: 100%; height: 58px; padding: 0 16px; border: 1px solid var(--edge); border-radius: 14px; background: #fff; color: inherit; font: inherit; font-size: 26px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; }
.gv-sheet input:focus { outline: 0; border-color: var(--a); box-shadow: 0 0 0 3px rgba(75, 21, 40, .16); }
.gv-sheet input::placeholder { color: #A89CA1; opacity: 1; }
.gv .gv-bad { margin-top: 8px; color: #A3182B; font-size: 15px; }
.gv-copy:disabled { opacity: .55; cursor: default; }
.gv-wide { width: 100%; margin-top: 12px; }
.gv-cast { padding: 0 14px 14px; }
.gv-now { position: relative; display: flex; align-items: center; gap: 6px; margin: 8px 20px 0; padding: 6px 6px 6px 16px; border-radius: 20px; background: var(--a); color: #fff; }
.gv-now.low { margin-bottom: calc(16px + env(safe-area-inset-bottom, 0px)); }
.gv-now p { flex: 1; min-width: 0; padding: 0 6px; line-height: 1.3; }
.gv-now b { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gv .gv-now small { color: var(--blush); }
.gv-now button { display: grid; place-items: center; flex: none; width: 46px; height: 46px; border: 0; border-radius: 23px; background: rgba(255, 255, 255, .14); }
.gv-now button i { width: 20px; }
.gv.kb .gv-now :focus-visible { outline-color: var(--blush); }
.gv-contact { padding: 12px 0; border-top: 1px solid var(--line); }
.gv-contact p { margin-bottom: 8px; font-size: 15px; color: var(--ink2); }
.gv-contact div { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; }
.gv-contact a { display: grid; place-items: center; min-height: 46px; border: 1px solid var(--a); border-radius: 11px; color: var(--a); font-weight: 600; text-decoration: none; }
.gv-contact a:first-child { background: var(--a); color: #fff; }
/* ---- motion ---- */
.gv button, .gv-contact a, .gv-media { transition: transform .18s var(--ease), background-color .2s, border-color .2s, color .2s, opacity .2s; }
.gv button:active, .gv-contact a:active, .gv-media:active { transform: scale(.97); }
/* From page to page: forward comes in from the right, back from the left */
.gv-next-enter-active, .gv-prev-enter-active { transition: transform .42s var(--ease), opacity .3s; }
.gv-next-leave-active, .gv-prev-leave-active { transition: transform .42s var(--ease), opacity .2s; pointer-events: none; }
.gv-next-enter-from, .gv-prev-leave-to { opacity: 0; transform: translateX(48px); }
.gv-prev-enter-from, .gv-next-leave-to { opacity: 0; transform: translateX(-28px) scale(.97); }
/* Buttons and boxes of a page just opened come up one after another */
.fresh .gv-hello, .fresh .gv-tools, .fresh .gv-more, .fresh .gv-pick button, .fresh .gv-key, .fresh .gv-tile, .fresh .gv-box, .fresh .gv-plain, .gv-contact { animation: gv-up .5s var(--ease) backwards; animation-delay: calc(60ms + var(--i, 0) * 55ms); }
.fresh .gv-plain { --i: 2; }
.gv-contact:nth-child(3) { --i: 1; } .gv-contact:nth-child(n + 4) { --i: 2; }
@keyframes gv-up { from { opacity: 0; transform: translateY(18px); } }
.gv-copy i { animation: gv-dot .5s .12s cubic-bezier(.3, 1.4, .5, 1) backwards; }
.gv-copy i { animation-delay: 0s; animation-duration: .3s; }
@keyframes gv-dot { from { opacity: 0; transform: scale(.6); } }
/* Light passes once over the key card */
.gv-key { position: relative; overflow: hidden; }
.gv-key::before { content: ''; position: absolute; inset: 0; background: linear-gradient(105deg, transparent 38%, rgba(255, 255, 255, .17) 50%, transparent 62%); transform: translateX(100%); pointer-events: none; }
.fresh .gv-key::before { animation: gv-light 1.2s .55s ease-in-out backwards; }
@keyframes gv-light { from { transform: translateX(-100%); } }
/* The faint drawing draws itself */
.gv-art :deep(svg *) { animation: gv-draw 1.5s .15s ease-out backwards; }
@keyframes gv-draw { from { stroke-dasharray: 80; stroke-dashoffset: 80; } to { stroke-dasharray: 80; stroke-dashoffset: 0; } }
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
  .gv, .gv *, .gv *::before { animation: none !important; transition-duration: .01ms !important; transition-delay: 0s !important; scroll-behavior: auto !important; }
}
</style>
