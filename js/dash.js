// ============================================================
// DASH — trang chủ, thống kê và điểm danh giữ chuỗi (streak)
// Dữ liệu lưu trên thiết bị (localStorage), tách theo từng tài khoản.
// ============================================================
const DASH = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const user = () => { try { return AUTH.getCurrentUser(); } catch (e) { return null; } };
  const uid = () => { const u = user(); return u ? String(u.id != null ? u.id : u.username) : 'guest'; };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k + uid())) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k + uid(), JSON.stringify(v)); } catch (e) {} };
  const DAYS = 'olym63_checkin_', LOG = 'olym63_log_';

  const key = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const shift = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  const prev = k => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() - 1); return key(d); };

  // ---------- điểm danh ----------
  function streak() {
    const set = new Set(read(DAYS, []));
    const today = key(shift(0)), done = set.has(today);
    let cur = 0, k = done ? today : prev(today);
    while (set.has(k)) { cur++; k = prev(k); }
    let best = 0, run = 0, last = null;
    [...set].sort().forEach(d => { run = last === prev(d) ? run + 1 : 1; last = d; best = Math.max(best, run); });
    return { set, done, cur, best, total: set.size };
  }
  function checkIn() {
    const days = read(DAYS, []), today = key(shift(0));
    if (days.includes(today)) return;
    days.push(today); write(DAYS, days);
    try { showToast('Đã điểm danh! Chuỗi hiện tại: ' + streak().cur + ' ngày'); } catch (e) {}
    refresh();
    try { PORTAL.renderNavRight(); } catch (e) {}
  }

  // ---------- nhật ký ván chơi (app.js gọi sau mỗi ván) ----------
  function record(mode, answers, score) {
    const log = read(LOG, []);
    log.push({ d: key(shift(0)), m: mode, s: score, n: answers.length, c: answers.filter(a => a.correct === true).length });
    write(LOG, log.slice(-600));
  }

  // ---------- thẻ ----------
  const flame = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 7 6.5 7 12a7 7 0 0 1-14 0c0-3 1.500-4.500 2.500-6 .5 2 1.500 3 2.500 3C9 7 10.500 4.500 12 2z"/></svg>';
  function streakCard() {
    const s = streak(), now = shift(0), mon = -((now.getDay() + 6) % 7);
    const week = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((name, i) => {
      const d = shift(mon + i), k = key(d), on = s.set.has(k);
      return `<div class="day ${on ? 'done' : ''} ${k === key(now) ? 'today' : ''}" aria-label="${name} ${d.getDate()}: ${on ? 'đã điểm danh' : 'chưa điểm danh'}"><i>${on ? '✓' : d.getDate()}</i>${name}</div>`;
    }).join('');
    const rounds = read(LOG, []).filter(x => x.d === key(now));
    const missions = [
      ['Hoàn thành 1 ván luyện tập', rounds.length, 1],
      ['Trả lời đúng 10 câu', rounds.reduce((a, x) => a + x.c, 0), 10],
      ['Luyện 2 phần thi khác nhau', new Set(rounds.map(x => x.m)).size, 2]
    ];
    return `<h2>${IC('target')} Điểm danh<span class="flame" title="Chuỗi ngày liên tiếp">${flame}${s.cur}</span></h2>
      <div class="week">${week}</div>
      <button class="btn ${s.done ? '' : 'btn-sun'} checkin" ${s.done ? 'disabled' : ''} onclick="DASH.checkIn()">${s.done ? 'Hôm nay đã điểm danh' : 'Điểm danh hôm nay'}</button>
      <p class="nb-note" style="margin-top:8px">Kỷ lục ${s.best} ngày · tổng ${s.total} ngày. Lưu trên thiết bị này.</p>
      <ul class="missions">${missions.map(([t, v, max]) => { const n = Math.min(v, max); return `<li><div class="mission"><span>${t}</span><span>${n}/${max}</span></div><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${n}"><i style="width:${n / max * 100}%"></i></div></li>`; }).join('')}</ul>`;
  }

  const MODES = { khoi_dong: 'Khởi Động', vcnv: 'Vượt Chướng Ngại Vật', tang_toc: 'Tăng Tốc', ve_dich: 'Về Đích', xuat_phat: 'Xuất Phát' };
  function statsCard() {
    const log = read(LOG, []);
    const q = log.reduce((a, x) => a + x.n, 0), c = log.reduce((a, x) => a + x.c, 0);
    const week = [-6, -5, -4, -3, -2, -1, 0].map(i => { const d = shift(i), k = key(d); return { l: d.getDate() + '/' + (d.getMonth() + 1), n: log.filter(x => x.d === k).reduce((a, x) => a + x.n, 0) }; });
    const max = Math.max(1, ...week.map(x => x.n));
    const by = Object.keys(MODES).map(m => { const L = log.filter(x => x.m === m); const n = L.reduce((a, x) => a + x.n, 0); return { m, games: L.length, pct: n ? Math.round(L.reduce((a, x) => a + x.c, 0) * 100 / n) : 0, best: L.length ? Math.max(...L.map(x => x.s)) : 0 }; }).filter(x => x.games);
    return `<h2>${IC('chart')} Thống kê của bạn</h2>
      <div class="stat-tiles">${[[log.length, 'Ván đã chơi'], [q, 'Câu đã trả lời'], [q ? Math.round(c * 100 / q) + '%' : '–', 'Tỉ lệ đúng'], [streak().cur, 'Ngày liên tiếp']].map(t => `<div class="st-tile"><b>${t[0]}</b><span>${t[1]}</span></div>`).join('')}</div>
      <div class="stat-cols"><div><h3>Số câu trong 7 ngày qua</h3><div class="chart">${week.map(x => `<div>${x.n}<i style="height:${x.n / max * 75}%"></i>${x.l}</div>`).join('')}</div></div>
        <div><h3>Tỉ lệ đúng theo phần thi</h3>${by.length ? by.map(x => `<div class="mbar"><span>${MODES[x.m]} · ${x.games} ván · cao nhất ${x.best}</span><span>${x.pct}%</span><div class="bar"><i style="width:${x.pct}%"></i></div></div>`).join('') : '<p class="nb-note">Chưa có dữ liệu. Chơi một ván để bắt đầu thống kê.</p>'}</div></div>`;
  }

  // ---------- băng chuyền ----------
  let slide = 0, timer = null;
  function go(i) {
    const all = document.querySelectorAll('#portal-screen .slide'); if (!all.length) return;
    slide = (i + all.length) % all.length;
    all.forEach((s, n) => s.classList.toggle('on', n === slide));
    document.querySelectorAll('#portal-screen .car-dots button').forEach((b, n) => b.classList.toggle('on', n === slide));
  }
  const next = d => go(slide + d);
  function carousel(u) {
    const S = [
      ['Chào ' + esc(u ? (u.full_name || u.username) : 'bạn') + '!', 'Luyện các phần thi Đường lên đỉnh Olympia, mỗi ngày một chút.', 'Bắt đầu luyện tập', "PORTAL.go('home-screen')"],
      ['Sổ nghiên cứu', 'Tải tài liệu, hỏi AI, tạo sơ đồ, flashcard và đề ôn.', 'Mở sổ', "PORTAL.go('nb-screen')"],
      ['Cửa hàng bộ câu hỏi', 'Chia sẻ miễn phí tài liệu và bộ câu hỏi, có nhãn bản quyền.', 'Xem cửa hàng', "PORTAL.go('store-screen')"]
    ];
    return `<section class="carousel" aria-label="Nổi bật">${S.map((s, i) => `<div class="slide ${i ? '' : 'on'}"><h2>${s[0]}</h2><p>${s[1]}</p><button class="btn btn-sun" onclick="${s[3]}">${s[2]}</button></div>`).join('')}
      <button class="car-nav l" onclick="DASH.next(-1)" aria-label="Trước">‹</button><button class="car-nav r" onclick="DASH.next(1)" aria-label="Sau">›</button>
      <div class="car-dots">${S.map((s, i) => `<button class="${i ? '' : 'on'}" onclick="DASH.go(${i})" aria-label="Trang ${i + 1}"></button>`).join('')}</div></section>`;
  }

  function practiceCard() {
    const G = CONFIG.GAME;
    const M = [
      ['puzzle', 'Vượt Chướng Ngại Vật', 'Hình ảnh và từ khóa', "startGame('vcnv')"],
      ['bolt', 'Tăng Tốc', 'Trả lời càng nhanh càng cao', "startGame('tang_toc')"],
      ['trophy', 'Về Đích', 'Chọn gói điểm, ngôi sao hy vọng', "openSourcePicker('ve_dich')"],
      ['flag', 'Xuất Phát', 'Đường đến Vinh quang', "startGame('xuat_phat')"]
    ];
    return `<h2>Luyện tập</h2>
      <button class="mode-hero" onclick="openSourcePicker('khoi_dong')"><span><span class="tag">Phần thi mở màn</span><b>${IC('play')} Khởi Động</b><em>▶ ${G.KHOI_DONG_TIME} giây · ${G.KHOI_DONG_COUNT} câu · +10 điểm mỗi câu</em></span>${IC('arrow')}</button>
      <div class="modes">${M.map(m => `<button class="mode" onclick="${m[3]}">${IC(m[0])}<span><b>${m[1]}</b><small>${m[2]}</small></span></button>`).join('')}</div>`;
  }

  function arenaCard() {
    return `<h2>Đấu trường</h2><blockquote>“Học, học nữa, học mãi.” — V. I. Lênin</blockquote>
      <div class="tiles"><div class="tile">${IC('trophy')}<b id="arena-top">…</b><small>Top 1 Khởi Động</small></div><div class="tile">${IC('crown')}<b id="arena-me">…</b><small>Hạng của bạn</small></div></div>
      <button class="btn btn-sun" onclick="AUTH.openLeaderboard()">${IC('trophy')} Xem bảng xếp hạng</button>`;
  }
  async function loadArena() {
    let rows = [];
    try { rows = (await AUTH.apiFetch('/leaderboard?mode=khoi_dong')).leaderboard || []; } catch (e) {}
    const u = user(), top = $('arena-top'), me = $('arena-me'); if (!top || !me) return;
    const i = u ? rows.findIndex(r => r.id === u.id) : -1;
    top.textContent = rows[0] ? (rows[0].full_name || rows[0].username) : 'Chưa có';
    me.textContent = i >= 0 ? '#' + (i + 1) : 'Chưa xếp hạng';
  }

  function refresh() {
    const a = $('dash-streak'); if (a) a.innerHTML = streakCard();
    const b = $('dash-stats'); if (b) b.innerHTML = statsCard();
  }
  function home(u) {
    slide = 0; clearInterval(timer);
    timer = setInterval(() => { const p = $('portal-screen'); if (p && !p.classList.contains('hidden') && !p.matches(':hover')) next(1); }, 6000);
    setTimeout(loadArena, 0);
    return `<div class="dash">
        ${carousel(u)}
        <section class="card" id="dash-streak">${streakCard()}</section>
        <button class="banner wide" onclick="PORTAL.go('nb-screen')"><span class="b-ic">${IC('notebook')}</span><span class="b-t"><small>Nghiên cứu sâu</small><b>Biến tài liệu của bạn thành bài ôn</b><span>Hỏi đáp, sơ đồ tư duy, flashcard và đề luyện với AI</span></span><span class="b-go">Mở ›</span></button>
        <section class="card">${practiceCard()}</section>
        <section class="card arena">${arenaCard()}</section>
        <section class="card wide" id="dash-stats">${statsCard()}</section>
      </div>`;
  }
  return { home, checkIn, record, streak, streakCard, statsCard, go, next };
})();
