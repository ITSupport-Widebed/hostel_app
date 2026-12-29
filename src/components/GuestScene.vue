<template>
  <!-- The drawn header of the guest page: a building by the water. Shown behind the building photo while it loads, and when the property has none. -->
  <svg viewBox="0 0 342 206" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient :id="id" x2="0" y2="1"><stop stop-color="#F9A27F" /><stop offset="1" stop-color="#FFE3CF" /></linearGradient></defs>
    <rect width="342" height="206" :fill="`url(#${id})`" /><circle cx="82" cy="84" r="27" fill="#FFF4E4" />
    <path d="M0 132q60-34 120-12t110-16 112 14v90H0z" fill="#1E6F7D" opacity=".35" /><path d="M0 150h342v56H0z" fill="#1E6F7D" />
    <path d="M0 164q43-9 86 0t86 0 86 0 86 0v42H0z" fill="#fff" opacity=".13" />
    <path d="M196 58h62v112h-62z" fill="#fff" /><path d="M258 58h22v112h-22z" fill="#EBCFC2" /><path d="M144 98h52v72h-52z" fill="#FBE6DB" />
    <template v-for="r in 6" :key="r"><rect v-for="c in 3" :key="c" :x="188 + c * 17" :y="53 + r * 15" width="10" height="8" fill="#1E6F7D" :opacity="(r + c) % 3 ? .75 : .35" /></template>
    <template v-for="r in 4" :key="'l' + r"><rect v-for="c in 2" :key="c" :x="134 + c * 19" :y="94 + r * 14" width="11" height="7" fill="#1E6F7D" opacity=".55" /></template>
    <path d="M112 170h200v7H112z" fill="#C2452B" /><path d="M124 170c-2-22 0-34 5-46" stroke="#5E3B2A" stroke-width="4" fill="none" />
    <path d="M129 124c-16-9-27-3-31 7 11-6 20-6 31-7zm0 0c14-11 26-6 31 4-11-5-20-5-31-4zm0 0c-4-14-16-17-24-14 11 3 17 7 24 14zm0 0c3-14 13-19 22-16-10 4-16 9-22 16z" fill="#1F5C4A" />
  </svg>
</template>
<script>
let n = 0;
export default { data: () => ({ id: `guest-sky-${++n}` }) };
</script>
