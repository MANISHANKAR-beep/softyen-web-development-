// A cake in three passes: sponge, scalloped icing, then the finishing cherry.
(() => {
  const ornament = document.querySelector('.icing-crown');
  if (!ornament || !window.Vivus) return;
  const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  drawing.setAttribute('viewBox', '0 0 216 62');
  drawing.setAttribute('aria-hidden', 'true');
  drawing.setAttribute('class', 'cake-flourish');
  drawing.innerHTML = `
    <g fill="none" stroke="#713820" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 51 Q27 46 45 50 T78 49 M138 49 Q150 53 171 50 T212 51" stroke="#a55e19"/>
      <path d="M77 49 Q108 55 139 49 M83 44 V26 Q108 19 133 26 V44 Q109 52 83 44Z" fill="#ffdc96"/>
      <path d="M84 36 Q108 43 132 36" stroke="#ab4857" stroke-width="3"/>
      <path d="M83 26 Q108 34 133 26 V30 Q130 39 126 31 Q122 28 120 35 Q117 43 113 34 Q111 30 108 34 Q104 39 101 32 Q98 29 96 33 Q92 38 89 31 Q84 33 83 28Z" fill="#fff2cf"/>
      <path d="M105 24 C98 21 100 13 106 14 Q109 16 111 14 C119 12 117 23 111 25 Q108 26 105 24Z" fill="#d95353"/>
      <path d="M109 15 Q109 7 118 5"/>
      <path d="M66 25 L69 21 M70 31 L74 30 M145 20 L148 24 M144 30 L148 32" stroke="#a55e19"/>
    </g>`;
  ornament.replaceWith(drawing);
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  if (!preference.matches) {
    const animation = new Vivus(drawing, {type: 'oneByOne', duration: 95, start: 'autostart', forceRender: false});
    preference.addEventListener('change', () => {
      if (preference.matches) animation.stop().setFrameProgress(1);
    });
  }
})();
