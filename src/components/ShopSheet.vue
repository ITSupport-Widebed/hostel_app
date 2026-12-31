<template>
  <!-- Inside the popup of the shop: one product, the cart, or what to do after ordering -->
  <div class="ss">
    <template v-if="item">
      <img v-if="item.img && !bad" class="ss-pic" :src="item.img" alt="" @error="bad = true">
      <p class="ss-price">{{ money(item.price) }}</p>
      <p class="ss-about" v-if="item.about">{{ item.about }}</p>
      <fieldset v-if="item.opts.length"><legend>{{ w.choose }}</legend><label v-for="o in item.opts" :key="o"><input type="radio" name="ss-opt" :value="o" v-model="opt" :disabled="item.out"><span>{{ o }}</span></label></fieldset>
      <p class="ss-bad" role="alert" v-if="ask">{{ w.choose }}</p>
      <div class="ss-buy" v-if="!item.out"><div class="ss-n"><button type="button" :disabled="n < 2" :aria-label="w.less" @click="n--"><i v-html="svg('minus')"></i></button><b aria-live="polite">{{ n }}</b><button type="button" :disabled="n >= maxQty" :aria-label="w.more" @click="n++"><i v-html="svg('plus')"></i></button></div>
        <button type="button" class="ss-go" @click="add">{{ w.addCart }}</button></div>
      <button type="button" class="ss-go" v-else disabled>{{ w.soldOut }}</button>
    </template>

    <template v-else-if="sent">
      <p role="status" class="ss-help">{{ w.orderSent.replace('{r}', order) }}</p>
      <button type="button" class="ss-go" @click="$emit('finish')">{{ w.orderDone }}</button>
      <a class="ss-plain" :href="url" target="_blank" rel="noopener">{{ w.orderAgain }}</a>
      <button type="button" class="ss-plain" @click="sent = false">{{ w.orderBack }}</button>
    </template>

    <template v-else-if="lines.length">
      <ul><li v-for="l in lines" :key="l.key">
        <img v-if="l.item.img" :src="l.item.img" alt="" width="60" height="60"><span v-else class="ss-none"><i v-html="svg('shop')"></i></span>
        <div><b>{{ l.item.name }}</b><small><template v-if="l.opt">{{ l.opt }} · </template>{{ money(l.sum) }}</small></div>
        <div class="ss-n small"><button type="button" :aria-label="`${l.n > 1 ? w.less : w.remove}: ${l.item.name}`" @click="$emit('count', l, l.n - 1)"><i v-html="svg(l.n > 1 ? 'minus' : 'trash')"></i></button><b>{{ l.n }}</b><button type="button" :disabled="l.n >= maxQty" :aria-label="`${w.more}: ${l.item.name}`" @click="$emit('count', l, l.n + 1)"><i v-html="svg('plus')"></i></button></div></li></ul>
      <p class="ss-total"><span>{{ w.total }}</span><b aria-live="polite">{{ money(total) }}</b></p>
      <div class="ss-field" v-for="f in fields" :key="f.id"><label :for="'ss-' + f.id">{{ w[f.label] }}</label>
        <input :id="'ss-' + f.id" :ref="f.id" v-model="buyer[f.id]" :type="f.type" :maxlength="f.max" :autocomplete="f.auto" :required="f.must" :aria-invalid="wrong(f.id)" :aria-describedby="wrong(f.id) ? `ss-${f.id}-bad` : null">
        <p class="ss-bad" :id="`ss-${f.id}-bad`" v-if="wrong(f.id)">{{ w[f.bad] }}</p></div>
      <p class="ss-help">{{ w.orderHelp }}</p>
      <a class="ss-go" v-if="!bads.length" :href="url" target="_blank" rel="noopener" @click="sent = true">{{ w.order }}</a>
      <button type="button" class="ss-go" v-else @click="check">{{ w.order }}</button>
    </template>
    <p v-else class="ss-help">{{ w.emptyCart }}</p>
  </div>
</template>

<script>
import { svg } from '@/lib/guest-icons.js';
import { MAX_QTY, badFields, money, newRef, orderText, orderUrl, totalOf } from '@/lib/shop.js';
const FIELDS = [
  { id: 'name', label: 'yourName', bad: 'badName', type: 'text', max: 60, auto: 'name', must: true },
  { id: 'phone', label: 'yourPhone', bad: 'badPhone', type: 'tel', max: 25, auto: 'tel', must: true },
  { id: 'email', label: 'yourEmail', bad: 'badEmail', type: 'email', max: 100, auto: 'email', must: false },
  { id: 'note', label: 'orderNote', type: 'text', max: 200, auto: 'off', must: false }
];
export default {
  props: {
    w: { type: Object, required: true }, page: { type: Object, required: true },
    item: { type: Object, default: null },    // the product to show; null = the cart
    lines: { type: Array, required: true },   // linesOf() in lib/shop.js
    buyer: { type: Object, required: true }   // { name, phone, email, note }: the page's own, so closing the cart keeps what was typed
  },
  emits: ['add', 'count', 'finish'],
  data() { return { opt: this.item?.opts.length === 1 ? this.item.opts[0] : '', n: 1, ask: false, bad: false, checked: false, fields: FIELDS, sent: false, order: newRef(), maxQty: MAX_QTY }; },
  computed: {
    bads() { return badFields(this.buyer); },
    total() { return totalOf(this.lines); },
    url() { return orderUrl(this.page.shop.to, orderText({ ref: this.order, property: this.page.property, unit: this.page.unit, lines: this.lines, ...this.buyer })); }
  },
  watch: { opt() { this.ask = false; } },
  methods: {
    svg, money,
    wrong(id) { return this.checked && this.bads.includes(id); },
    check() { this.checked = true; this.$refs[this.bads[0]]?.[0]?.focus(); },
    add() { if (this.item.opts.length && !this.opt) { this.ask = true; return; } this.$emit('add', { id: this.item.id, opt: this.opt, n: this.n }); }
  }
};
</script>

<style scoped>
.ss { --a: #4B1528; display: grid; gap: 12px; padding-top: 8px; }
.ss p { margin: 0; }
.ss button, .ss a { font: inherit; cursor: pointer; transition: transform .18s, opacity .2s; }
.ss button:active:not(:disabled), .ss a:active { transform: scale(.97); }
.ss-pic { display: block; width: 100%; max-height: 42vh; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 18px; background: #F5E4DE; }
.ss-price { font-size: 22px; font-weight: 600; }
.ss-about { white-space: pre-line; overflow-wrap: anywhere; }
.ss .ss-help { color: #64565B; font-size: 15px; }
.ss .ss-bad { color: #A3182B; font-size: 15px; }
.ss fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; border: 0; }
.ss legend { padding: 0 0 8px; font-weight: 600; }
.ss fieldset label { position: relative; }
.ss fieldset input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.ss fieldset span { display: grid; place-items: center; min-width: 52px; min-height: 46px; padding: 0 16px; border: 1px solid #8C7F84; border-radius: 14px; font-weight: 600; transition: background .2s, color .2s; }
.ss fieldset input:checked + span { border-color: var(--a); background: var(--a); color: #fff; }
.ss fieldset input:focus-visible + span { outline: 3px solid var(--a); outline-offset: 2px; }
.ss-buy { display: flex; gap: 12px; }
.ss-n { display: flex; align-items: center; flex: none; border: 1px solid #DDD5D9; border-radius: 16px; }
.ss-n button { display: grid; place-items: center; width: 48px; height: 52px; padding: 0; border: 0; background: none; color: inherit; }
.ss-n.small button { width: 44px; height: 44px; }
.ss-n button:disabled { opacity: .3; cursor: default; }
.ss-n i { width: 18px; }
.ss-n b { min-width: 24px; text-align: center; font-variant-numeric: tabular-nums; }
.ss .ss-go { display: grid; place-items: center; flex: 1; width: 100%; min-height: 54px; padding: 6px 16px; border: 0; border-radius: 16px; background: var(--a); color: #fff; font-weight: 600; text-align: center; text-decoration: none; }
.ss .ss-go:disabled { opacity: .5; cursor: default; }
.ss .ss-plain { display: grid; place-items: center; width: 100%; min-height: 48px; border: 1px solid #DDD5D9; border-radius: 14px; background: #fff; color: inherit; font-weight: 600; text-decoration: none; }
.ss ul { margin: 0; padding: 0; list-style: none; }
.ss li { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #E0D8D8; }
.ss li > img, .ss-none { flex: none; width: 60px; height: 60px; border-radius: 14px; object-fit: cover; background: #F5E4DE; }
.ss-none { display: grid; place-items: center; color: #7A2B45; }
.ss-none i { width: 26px; }
.ss li > div:nth-child(2) { flex: 1; min-width: 0; line-height: 1.3; overflow-wrap: anywhere; }
.ss li > div:nth-child(2) b { font-weight: 600; }
.ss small { display: block; margin-top: 2px; color: #64565B; font-size: 14px; }
.ss-total { display: flex; justify-content: space-between; font-size: 19px; font-weight: 600; }
.ss-field { display: grid; gap: 6px; font-size: 15px; font-weight: 600; }
.ss-field input { box-sizing: border-box; width: 100%; height: 48px; padding: 0 14px; border: 1px solid #8C7F84; border-radius: 14px; background: #fff; color: inherit; font: inherit; font-size: 16px; font-weight: 400; }
.ss-field input[aria-invalid="true"] { border-color: #A3182B; }
.ss-field .ss-bad { font-weight: 400; }
.ss-field input:focus { outline: 0; border-color: var(--a); box-shadow: 0 0 0 3px rgba(75, 21, 40, .16); }
</style>
