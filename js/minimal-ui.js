// ============================================================
// OLYM63 · NÚT GẠT GIAO DIỆN (mặc định / tối giản)
// Dùng chung cho toàn bộ trang: mặc định luôn là giao diện hiện tại
// (đẹp, đầy đủ hiệu ứng). Người dùng bấm nút để chuyển sang giao diện
// tối giản (nhẹ hơn, bớt chi tiết, chữ to rõ) — lựa chọn được nhớ lại
// (localStorage) và áp dụng ở mọi trang có nhúng file này.
// ============================================================
(function () {
  var KEY = 'olym63_ui_mode'; // 'minimal' | 'default'

  function getMode() {
    try { return localStorage.getItem(KEY) || 'default'; } catch (e) { return 'default'; }
  }
  function setMode(mode) {
    try { localStorage.setItem(KEY, mode); } catch (e) {}
  }
  function apply(mode) {
    if (mode === 'minimal') document.body.setAttribute('data-ui', 'minimal');
    else document.body.removeAttribute('data-ui');
    var btn = document.getElementById('ui-mode-toggle');
    if (btn) btn.querySelector('.label').textContent = mode === 'minimal' ? 'Giao diện đầy đủ' : 'Giao diện tối giản';
  }

  function injectButton() {
    if (document.getElementById('ui-mode-toggle')) return;
    var btn = document.createElement('button');
    btn.id = 'ui-mode-toggle';
    btn.type = 'button';
    btn.innerHTML = '<span class="dot"></span><span class="label">Giao diện tối giản</span>';
    btn.addEventListener('click', function () {
      var next = getMode() === 'minimal' ? 'default' : 'minimal';
      setMode(next);
      apply(next);
    });
    document.body.appendChild(btn);
  }

  function init() {
    apply(getMode());
    injectButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
