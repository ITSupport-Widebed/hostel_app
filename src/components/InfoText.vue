<template>
  <!-- A text from the PMS as rows with icons (lib/info-lines.js). The address row opens the map. -->
  <div class="it">
    <template v-for="(r, i) in rows" :key="i">
      <component :is="toMap(r) ? 'a' : 'div'" v-if="r.icon" class="it-row" v-bind="toMap(r) ? { href: map, target: '_blank', rel: 'noopener' } : {}">
        <i v-html="svg(r.icon)"></i>
        <span><small v-if="r.label">{{ r.label }}</small><span class="it-v"><template v-for="(p, n) in partsOf(r)" :key="n"><a v-if="p.href" :href="p.href" target="_blank" rel="noopener">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></span>
          <b v-if="toMap(r)">{{ mapWord }}</b></span>
      </component>
      <p v-else class="it-v"><template v-for="(p, n) in linkParts(r.value)" :key="n"><a v-if="p.href" :href="p.href" target="_blank" rel="noopener">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></p>
    </template>
  </div>
</template>

<script>
import { infoLines, linkParts, isAddress } from '@/lib/info-lines.js';
import { svg } from '@/lib/guest-icons.js';
export default {
  props: { text: { type: String, default: '' }, list: Boolean, icon: { type: String, default: 'dot' }, map: { type: String, default: '' }, mapWord: { type: String, default: '' } },
  computed: { rows() { return infoLines(this.text, { list: this.list, icon: this.icon }); } },
  methods: {
    svg, linkParts,
    toMap(r) { return !!this.map && !!r.label && isAddress(r.label); },
    // A link inside the address link would not work
    partsOf(r) { return this.toMap(r) ? [{ text: r.value }] : linkParts(r.value); }
  }
};
</script>

<style scoped>
.it { display: grid; gap: 14px; }
.it-row { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 12px; align-items: start; color: inherit; text-decoration: none; }
.it-row > i { display: grid; place-items: center; width: 38px; height: 38px; padding: 8px; border-radius: 19px; background: var(--it-bg, #F5E4DE); color: var(--it-fg, #4B1528); }
.it-row > span { align-self: center; min-width: 0; }
.it small { display: block; font-size: 14px; line-height: 1.35; color: var(--it-soft, #64565B); }
.it-v { display: block; margin: 0; white-space: pre-line; overflow-wrap: anywhere; }
.it a:not(.it-row), .it b { color: var(--it-link, #7A2B45); font-weight: 600; }
.it b { display: block; margin-top: 2px; font-size: 15px; }
</style>
