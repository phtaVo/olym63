// Bộ màu chủ đề — lưu theo thiết bị, mặc định Xanh biển
(function () {
  var LIST = [
    // id, tên, màu đậm, màu nhấn, màu sáng
    ['ocean',  'Xanh biển',    '#08395f', '#0369a1', '#0284c7'],
    ['aolang', 'Xanh Ao Làng', '#004431', '#047857', '#00883a'],
    ['navy',   'Xanh Olympia', '#0c1f52', '#1e40af', '#2563eb'],
    ['pink',   'Hồng pastel',  '#8a3d61', '#b84a76', '#d9729c'],
    ['purple', 'Tím pastel',   '#4b3a85', '#6d55b5', '#8d76cf'],
    ['red',    'Đỏ',           '#6e1010', '#b91c1c', '#dc2626'],
    ['orange', 'Cam',          '#7a2e05', '#b84a07', '#ea580c'],
    ['rainbow','Cầu vồng',     '#3b1673', '#7c3aed', '#db2777']
  ];
  var KEY = 'olym63_theme', root = document.documentElement, current;
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }).join(' '); }
  function set(id, save) {
    var t = LIST.filter(function (x) { return x[0] === id; })[0] || LIST[0];
    current = t[0];
    root.setAttribute('data-accent', t[0]);
    root.style.setProperty('--c0', t[2]); root.style.setProperty('--c1', t[3]); root.style.setProperty('--c2', t[4]);
    root.style.setProperty('--brand-rgb', rgb(t[2])); root.style.setProperty('--accent-rgb', rgb(t[3]));
    if (save) { try { localStorage.setItem(KEY, t[0]); } catch (e) {} }
    document.querySelectorAll('.theme-dot').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === current); });
  }
  function close() { var p = document.getElementById('theme-pop'); if (p) p.remove(); }
  function open() {
    if (document.getElementById('theme-pop')) { close(); return; }
    var p = document.createElement('div');
    p.id = 'theme-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Chọn màu chủ đề');
    p.innerHTML = '<div class="theme-title">Màu chủ đề</div><div class="theme-grid">' + LIST.map(function (t) {
      var bg = t[0] === 'rainbow' ? 'conic-gradient(#e11d48,#f97316,#eab308,#16a34a,#0284c7,#7c3aed,#e11d48)' : 'linear-gradient(135deg,' + t[4] + ',' + t[2] + ')';
      return '<button type="button" class="theme-dot" data-id="' + t[0] + '" aria-pressed="' + (t[0] === current) + '" onclick="THEME.set(\'' + t[0] + '\',true)"><i style="background:' + bg + '"></i>' + t[1] + '</button>';
    }).join('') + '</div>';
    document.body.appendChild(p);
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#theme-pop,[data-theme-toggle]')) close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  var saved; try { saved = localStorage.getItem(KEY); } catch (e) {}
  set(saved || 'ocean');
  window.THEME = { set: set, open: open, close: close };
})();
