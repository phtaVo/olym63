// Tranh minh hoạ cho từng phần thi (tự vẽ bằng SVG, đổi màu theo chủ đề, có chuyển động nhẹ)
const ART = (function () {
  const W = 'fill="#fff"', Y = 'fill="var(--sun)"', C = 'fill="var(--c2)"', D = 'fill="var(--c0)"';
  const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c || '#fff'}" stroke-width="${w || 5}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const star = (x, y, r, cls) => `<path class="${cls || 'a-tw'}" transform="translate(${x} ${y}) scale(${r / 10})" ${Y} d="M0-10 2.900-3.100 9.500-3.100 4.100 1.300 5.900 8.100 0 4 -5.900 8.100-4.100 1.300-9.500-3.100-2.900-3.100z"/>`;
  const glow = '<circle cx="160" cy="105" r="92" fill="#fff" opacity=".08"/><circle class="a-pulse" cx="160" cy="105" r="66" fill="#fff" opacity=".08"/>';
  const bubble = (x, y, t, cls) => `<g transform="translate(${x} ${y})"><g class="${cls}"><circle r="22" ${W}/><path d="M-6 18 -14 31 6 21z" ${W}/><text y="9" text-anchor="middle" font-size="27" font-weight="900" ${D}>${t}</text></g></g>`;

  const SCENES = {
    // đồng hồ bấm giờ + tia chớp
    khoi_dong: glow + `
      <rect x="146" y="14" width="28" height="18" rx="5" ${Y}/><path d="M222 46l14-14" stroke="var(--sun)" stroke-width="9" stroke-linecap="round"/>
      <circle cx="160" cy="110" r="78" ${W}/><circle cx="160" cy="110" r="64" fill="none" stroke="var(--c2)" stroke-width="5" stroke-dasharray="3 30.500"/>
      <circle class="a-sweep" cx="160" cy="110" r="52" fill="none" stroke="var(--c2)" stroke-width="12" stroke-dasharray="245 327" transform="rotate(-90 160 110)" opacity=".25"/>
      <path class="a-bolt" d="M174 58 128 118h26l-10 46 48-64h-28z" fill="var(--sun)" stroke="var(--c0)" stroke-width="5" stroke-linejoin="round"/>
      ${bubble(48, 66, '?', 'a-float')}${bubble(276, 130, '!', 'a-float2')}${star(62, 160, 13)}${star(258, 44, 10)}`,
    // mảnh ghép lật dần bức tranh + ô chữ từ khoá
    vcnv: glow + `
      <g transform="translate(62 16)">
        <rect width="196" height="132" rx="14" ${W}/>
        <circle class="a-pulse" cx="146" cy="40" r="17" ${Y}/>
        <path d="M8 124 68 52l36 44 24-26 60 54z" ${C}/><path d="M68 52 52 72l12-3 8 8 10-4z" ${W}/>
        <g stroke="#fff" stroke-width="3">
          <rect class="a-tile" x="8" y="8" width="90" height="58" rx="8" ${D}/><rect class="a-tile t2" x="98" y="66" width="90" height="58" rx="8" ${D}/>
          <rect class="a-tile t3" x="8" y="66" width="90" height="58" rx="8" ${D}/>
        </g>
        <g ${W} font-size="30" font-weight="900" text-anchor="middle"><text class="a-tile" x="53" y="48">1</text><text class="a-tile t2" x="143" y="106">4</text><text class="a-tile t3" x="53" y="106">3</text></g>
      </g>
      <g>${[0, 1, 2, 3, 4, 5].map(i => `<rect class="a-hop" style="animation-delay:${i * .14}s" x="${65 + i * 32}" y="164" width="26" height="30" rx="6" ${i === 2 ? Y : W}/>`).join('')}</g>
      ${star(36, 50, 11)}${star(288, 120, 13)}`,
    // tên lửa lao đi
    tang_toc: glow + `
      <g class="a-speed">${line('M22 62h54', '#fff', 6)}${line('M10 108h70', 'var(--sun)', 6)}${line('M36 154h48', '#fff', 6)}</g>
      <g class="a-fly"><g transform="translate(168 104) rotate(68)">
        <path class="a-flame" d="M-18 52Q0 108 18 52z" ${Y}/>
        <path d="M-24 22-52 62l28-6zM24 22 52 62l-28-6z" fill="var(--sun)"/>
        <path d="M0-82C34-52 34 4 22 54h-44C-34 4-34-52 0-82z" ${W}/>
        <circle cy="-20" r="16" ${C} stroke="var(--c0)" stroke-width="6"/>
      </g></g>
      ${bubble(274, 46, '»', 'a-float')}${star(70, 28, 11)}${star(266, 168, 14)}${star(120, 184, 8)}`,
    // bục vinh quang + cờ đích
    ve_dich: glow + `
      <g ${W}><rect x="76" y="128" width="56" height="60" rx="6" opacity=".85"/><rect x="132" y="102" width="58" height="86" rx="6"/><rect x="190" y="146" width="54" height="42" rx="6" opacity=".7"/></g>
      <g ${D} font-size="26" font-weight="900" text-anchor="middle"><text x="104" y="166">2</text><text x="161" y="146">1</text><text x="217" y="177">3</text></g>
      <g class="a-float"><path d="M142 36h38v17c0 14-8 23-19 23s-19-9-19-23zM155 75h12v13h11v9h-34v-9h11z" ${Y}/>${line('M142 43h-11c0 12 5 18 14 19M180 43h11c0 12-5 18-14 19', 'var(--sun)', 5)}</g>
      <g class="a-wave">${line('M60 40v88')}<path d="M62 42h50v34H62z" ${W}/><path d="M62 42h12.500v11.300H62zm25 0h12.500v11.300H87zm-12.500 11.300H87v11.400H74.500zm25 0H112v11.400H99.500zM62 64.700h12.500V76H62zm25 0h12.500V76H87z" ${D}/></g>
      ${star(232, 52, 15)}${star(268, 108, 10)}${star(40, 160, 9)}`,
    // đường chạy xuất phát
    xuat_phat: glow + `
      <g opacity=".9">${line('M20 190 118 80M110 190l34-110M210 190l-34-110M300 190 202 80')}</g>
      ${line('M62 142h196', 'var(--sun)', 8)}
      <g class="a-wave">${line('M160 22v76')}<path d="M163 24h54l-12 18 12 18h-54z" ${Y}/></g>
      ${bubble(62, 60, '1', 'a-float')}${star(262, 58, 13)}${star(250, 112, 8)}`,
    // vương miện
    vinh_quang: glow + `
      <g class="a-float"><path d="M94 140 80 58l44 34 36-58 36 58 44-34-14 82z" ${Y}/><rect x="94" y="148" width="132" height="20" rx="8" ${W}/></g>
      ${star(60, 44, 11)}${star(268, 150, 13)}${star(250, 36, 9)}`
  };
  return mode => `<svg class="art-svg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${SCENES[mode] || glow}</svg>`;
})();
