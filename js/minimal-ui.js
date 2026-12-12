// ============================================================
// OLYM63 · NÚT GẠT GIAO DIỆN (mặc định / tối giản)
// Dùng chung cho toàn bộ trang. Mặc định LUÔN là giao diện hiện tại
// (đẹp, đầy đủ hiệu ứng). Người dùng gạt công tắc để chuyển sang
// giao diện tối giản (nhẹ hơn, bớt chi tiết, chữ to rõ) — lựa chọn
// được nhớ lại (localStorage) và áp dụng ở mọi trang có nhúng file này.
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
    var on = mode === 'minimal';
    if (on) document.body.setAttribute('data-ui', 'minimal');
    else document.body.removeAttribute('data-ui');
    var sw = document.getElementById('ui-mode-switch');
    if (sw) {
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
      var label = sw.querySelector('.uims-label');
      if (label) label.textContent = on ? 'Giao diện tối giản' : 'Giao diện đầy đủ';
    }
  }

  function injectSwitch() {
    if (document.getElementById('ui-mode-switch')) return;
    var sw = document.createElement('button');
    sw.id = 'ui-mode-switch';
    sw.type = 'button';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', 'false');
    sw.setAttribute('aria-label', 'Chuyển giao diện đầy đủ / tối giản');
    sw.innerHTML =
      '<span class="uims-track"><span class="uims-knob"></span></span>' +
      '<span class="uims-label">Giao diện đầy đủ</span>';
    sw.addEventListener('click', function () {
      var next = getMode() === 'minimal' ? 'default' : 'minimal';
      setMode(next);
      apply(next);
    });
    document.body.appendChild(sw);
  }

  function init() {
    injectSwitch();
    apply(getMode());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
