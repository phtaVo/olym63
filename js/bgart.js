// Nền tranh trừu tượng chuyển động phía sau các màn hình (chỉ trang trí, không bấm được)
const BGART = (function () {
  const I = {
    book: 'M3 5c3-1.5 6-1.500 9 0 3-1.500 6-1.500 9 0v14c-3-1.500-6-1.500-9 0-3-1.500-6-1.500-9 0zM12 5v14',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.700c.6.500 1 1.300 1 2.300h6c0-1 .4-1.800 1-2.300A7 7 0 0 0 12 2z',
    star: 'M12 2l3 6.500 7 .8-5.200 4.800 1.400 7L12 17.500 5.800 21l1.400-7L2 9.300l7-.8z',
    atom: 'M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM2 12c0-2 4.500-4 10-4s10 2 10 4-4.500 4-10 4-10-2-10-4zM7 3.300c1.700-1 5.700 1.900 8.500 6.700s3.200 9.700 1.500 10.700-5.700-1.900-8.500-6.700S5.300 4.300 7 3.300zM17 3.300c-1.700-1-5.700 1.900-8.500 6.700S5.300 19.700 7 20.700s5.700-1.900 8.500-6.700 3.200-9.700 1.500-10.700z',
    pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
    note: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    ask: 'M8 9a4 4 0 1 1 6 3.500c-1.400.800-2 1.500-2 3M12 20v.500',
    tri: 'M12 3l10 17H2z',
    wave: 'M1 12q3-6 6 0t6 0 6 0 6 0'
  };
  // [hình, trái %, trên %, cỡ px, giây, trễ, kiểu chuyển động]
  const ITEMS = [
    ['book', 5, 16, 92, 15, 0, 'a'], ['globe', 90, 12, 110, 40, 0, 'spin'], ['bulb', 82, 40, 68, 11, -3, 'b'],
    ['star', 12, 48, 46, 9, -1, 'c'], ['atom', 3, 76, 120, 30, 0, 'spin'], ['pen', 93, 70, 70, 13, -6, 'a'],
    ['note', 74, 84, 62, 12, -2, 'b'], ['ask', 26, 86, 74, 14, -5, 'a'], ['tri', 62, 9, 40, 18, -4, 'spin'],
    ['wave', 40, 93, 150, 10, 0, 'c'], ['star', 70, 22, 30, 7, -4, 'c'], ['tri', 17, 30, 28, 22, 0, 'spin'],
    ['wave', 44, 7, 110, 12, -3, 'b'], ['book', 55, 74, 50, 16, -8, 'c']
  ];
  let box;
  function build() {
    box = document.createElement('div');
    box.id = 'bg-art'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i>' +
      '<i class="orbit o1"></i><i class="orbit o2"></i>' +
      ITEMS.map(([k, x, y, s, d, delay, m], n) =>
        `<span class="obj" style="left:${x}%;top:${y}%;--s:${s}px;--depth:${1 + n % 3}"><svg class="m-${m}" style="animation-duration:${d}s;animation-delay:${delay}s" viewBox="0 0 24 24"><path d="${I[k]}"/></svg></span>`).join('');
    document.body.prepend(box);
    // hình trôi nhẹ theo con trỏ
    let raf = 0;
    addEventListener('pointermove', e => {
      if (raf || e.pointerType === 'touch') return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        box.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3));
        box.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3));
      });
    }, { passive: true });
  }
  function on(id) {
    if (!box) build();
    const el = document.getElementById(id);
    box.dataset.tone = id === 'game-screen' ? 'stage'
      : ['home-screen', 'login-screen', 'src-pick-screen', 'vd-pick-screen'].includes(id) ? 'hero' : 'light';
    box.hidden = !el || id === 'intro-screen' || id === 'loading-overlay';
  }
  const first = document.querySelector('.screen:not(.hidden)');
  on(first ? first.id : 'login-screen');
  return { on };
})();
