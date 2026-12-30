<template>
  <main class="pm"><img src="/logo-mark.png" alt="Widebed" width="56" height="56"><h1>{{ title }}</h1><p><slot /></p><slot name="action" /></main>
</template>
<script>
export default { props: { title: { type: String, required: true } } };
</script>
<style scoped>
.pm { min-height: 100vh; min-height: 100dvh; display: grid; align-content: center; justify-items: center; gap: 12px; padding: 24px; background: #F3EDEB; text-align: center; }
.pm h1 { margin: 0; font-size: 22px; line-height: 1.2; }
.pm p { margin: 0; max-width: 34ch; }
.pm :slotted(button) { min-height: 48px; padding: 0 22px; border: 0; border-radius: 16px; background: #4B1528; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
</style>
