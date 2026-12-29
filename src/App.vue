<template>
  <GuestPage v-if="code" :code="code" />
  <PreviewPage v-else-if="path === '/preview'" />
  <PageMessage v-else title="Scan the QR code in your unit">It opens songs, movies, stay information and contact numbers.</PageMessage>
</template>

<script>
// Two addresses: /g/<code> = the guest page, /preview = the phone preview the PMS shows in a frame (Portfolio > Guest QR)
import GuestPage from './pages/GuestPage.vue';
import PreviewPage from './pages/PreviewPage.vue';
import PageMessage from './components/PageMessage.vue';

export default {
  components: { GuestPage, PreviewPage, PageMessage },
  data() { const path = location.pathname.replace(/\/$/, ''); return { path, code: /^\/g\/([^/]+)$/.exec(path)?.[1] || '' }; }
};
</script>
