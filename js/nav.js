// Nút Back/Forward của trình duyệt đi giữa các màn hình trong web, không thoát khỏi web.
(function () {
  var original = window.showScreen;
  if (!original || !window.history.pushState) return;
  var stack = [], applying = false, skip = false;
  var SKIP = ['loading-overlay'];
  var viewOf = function (id) { return (id === 'intro-screen' || id === 'game-screen' || id === 'vd-pick-screen') ? 'game' : id; };
  var state = function () { return { olym: 1, s: stack.slice() }; };
  var top = function () { return stack[stack.length - 1]; };
  var push = function () { history.pushState(state(), ''); };
  var replace = function () { history.replaceState(state(), ''); };

  function record(view) {
    var cur = top();
    if (view === cur) return;
    if (!stack.length) { stack = [view]; replace(); return; }
    // đăng nhập/đăng xuất: không cho Back quay lại màn trước đó
    if (view === 'login-screen' || cur === 'login-screen') { stack = [view]; replace(); return; }
    if (stack[stack.length - 2] === view) { stack.pop(); skip = true; history.back(); return; }
    var swap = cur === 'modal' || (view === 'result-screen' && cur === 'game') ||
      (view === 'game' && (cur === 'result-screen' || cur === 'src-pick-screen'));
    if (swap) { stack[stack.length - 1] = view; replace(); } else { stack.push(view); push(); }
  }

  window.showScreen = function (id) {
    original(id);
    if (applying || SKIP.indexOf(id) >= 0) return;
    var shown = document.querySelector('.screen:not(.hidden)');   // có thể bị đổi sang màn khác (chế độ khóa)
    record(viewOf(shown ? shown.id : id));
  };

  function show(view) { applying = true; try { original(view); } finally { applying = false; } }
  function closeModals() { document.querySelectorAll('.modal-overlay.show').forEach(function (m) { m.classList.remove('show'); }); }
  function stopRound() {
    STATE.runId++; clearAllTimers(); AUDIO.stopAll(); stopCountdownSound(); clearMedia();
    if (_introProgressTimer) { clearInterval(_introProgressTimer); _introProgressTimer = null; }
  }

  addEventListener('popstate', function (e) {
    if (skip) { skip = false; return; }
    if (!e.state || !e.state.olym) return;
    var cur = top(), target = e.state.s.slice();
    if (cur === 'login-screen') { push(); return; }
    if (cur === 'modal') { closeModals(); stack = target; return; }
    if (cur === 'game') {
      if (!confirm('Thoát ván đang chơi?')) { push(); goFullscreen(); return; }
      stopRound();
    }
    if (cur === 'solo-screen' && window.SOLO) {
      // đang ở phòng đấu thì hỏi trước khi rời; bấm Huỷ thì ở lại
      applying = true; SOLO.backToHome(); applying = false;
      if (!document.getElementById('solo-screen').classList.contains('hidden')) { push(); return; }
    }
    stack = target;
    // không dựng lại một ván đã thoát
    while (stack.length > 1 && (top() === 'game' || top() === 'modal')) stack.pop();
    replace();
    show(top() === 'game' ? 'home-screen' : top());
  });

  // Bảng xếp hạng, hồ sơ... đang mở thì Back chỉ đóng bảng
  var watch = new MutationObserver(function () {
    var open = !!document.querySelector('.modal-overlay.show');
    if (open && top() !== 'modal') { stack.push('modal'); push(); }
    else if (!open && top() === 'modal') { stack.pop(); skip = true; history.back(); }
  });
  document.querySelectorAll('.modal-overlay').forEach(function (m) { watch.observe(m, { attributes: true, attributeFilter: ['class'] }); });

  var first = document.querySelector('.screen:not(.hidden)');
  if (first && SKIP.indexOf(first.id) < 0) record(viewOf(first.id));
})();
