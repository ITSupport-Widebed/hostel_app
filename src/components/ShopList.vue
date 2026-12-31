<template>
  <!-- The products of the shop. A tap opens one (ShopSheet.vue) -->
  <div class="sl"><button type="button" v-for="(p, i) in items" :key="p.id" :style="{ '--i': Math.min(i, 8) }" @click="$emit('open', p)">
    <span class="sl-pic"><img v-if="p.img && !bad.includes(p.id)" :src="p.img" alt="" loading="lazy" @load="$event.target.classList.add('in')" @error="bad.push(p.id)"><i v-else v-html="svg('shop')"></i><em v-if="p.out">{{ w.soldOut }}</em></span>
    <b>{{ p.name }}</b><span>{{ money(p.price) }}</span></button></div>
</template>

<script>
import { svg } from '@/lib/guest-icons.js';
import { money } from '@/lib/shop.js';
export default { props: { items: { type: Array, required: true }, w: { type: Object, required: true } }, emits: ['open'], data: () => ({ bad: [] }), methods: { svg, money } };
</script>

<style scoped>
.sl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; }
.sl button { display: flex; flex-direction: column; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; animation: sl-up .45s calc(var(--i) * 45ms) cubic-bezier(.2, .7, .3, 1) backwards; transition: transform .18s; }
.sl button:active { transform: scale(.97); }
.sl-pic { position: relative; display: grid; place-items: center; aspect-ratio: 1; margin-bottom: 8px; border-radius: 20px; overflow: hidden; background: #F5E4DE; color: #7A2B45; }
.sl-pic img { width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .3s; }
.sl-pic img.in { opacity: 1; }
.sl-pic i { width: 44px; }
.sl-pic em { position: absolute; left: 10px; bottom: 10px; padding: 4px 11px; border-radius: 14px; background: #1F1418; color: #fff; font-size: 14px; font-style: normal; font-weight: 600; }
.sl b { font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.sl b + span { color: #64565B; }
@keyframes sl-up { from { opacity: 0; transform: translateY(14px); } }
</style>
