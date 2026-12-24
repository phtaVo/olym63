// ============================================================
// OLYMPIA WEB — bản JS/HTML thuần (không cần Google Apps Script)
// Toàn bộ logic server cũ (Code.gs) đã được chuyển vào file này,
// chạy trực tiếp trên trình duyệt.
// ============================================================

// ============================================================
// AUDIO MANAGER
// ============================================================
const AUDIO = {
  introKD: null, introVD: null, bgKD: null, correct: null,
  fail: null, cauhoiVD: null, cauhoi15sVD: null, starHopeEl: null,
  mocauhoiVD: null, mocauhoiTT: null, nhapcauhoiTT: null,

  init(urls) {
    this.introKD     = document.getElementById('audio-intro-kd');
    this.introVD     = document.getElementById('audio-intro-vd');
    this.bgKD        = document.getElementById('audio-60s-kd');
    this.correct     = document.getElementById('audio-correct');
    this.fail        = document.getElementById('audio-fail');
    this.cauhoiVD    = document.getElementById('audio-cauhoi-vd');
    this.cauhoi15sVD = document.getElementById('audio-cauhoi-15s-vd');
    this.starHopeEl  = document.getElementById('audio-star-hope');
    this.mocauhoiVD   = document.getElementById('audio-mocauhoi-vd');
    this.mocauhoiTT   = document.getElementById('audio-mocauhoi-tt');
    this.nhapcauhoiTT = document.getElementById('audio-nhapcauhoi-tt');
    if (!urls) return;
    if (urls.introKD     && this.introKD)     this.introKD.src     = urls.introKD;
    if (urls.introVD     && this.introVD)     this.introVD.src     = urls.introVD;
    if (urls.bgKD        && this.bgKD)        this.bgKD.src        = urls.bgKD;
    if (urls.correct     && this.correct)     this.correct.src     = urls.correct;
    if (urls.fail        && this.fail)        this.fail.src        = urls.fail;
    if (urls.cauhoiVD    && this.cauhoiVD)    this.cauhoiVD.src    = urls.cauhoiVD;
    if (urls.cauhoi15sVD && this.cauhoi15sVD) this.cauhoi15sVD.src = urls.cauhoi15sVD;
    if (urls.starHope    && this.starHopeEl)  this.starHopeEl.src  = urls.starHope;
    if (urls.mocauhoiVD   && this.mocauhoiVD)   this.mocauhoiVD.src   = urls.mocauhoiVD;
    if (urls.mocauhoiTT   && this.mocauhoiTT)   this.mocauhoiTT.src   = urls.mocauhoiTT;
    if (urls.nhapcauhoiTT && this.nhapcauhoiTT) this.nhapcauhoiTT.src = urls.nhapcauhoiTT;
  },

  play(el) {
    if (!el || !el.src || el.src === window.location.href) return;
    el.currentTime = 0;
    el.play().catch(e => console.log('Audio:', e));
  },

  stopAll() {
    [this.introKD, this.introVD, this.bgKD, this.correct, this.fail,
     this.cauhoiVD, this.cauhoi15sVD, this.starHopeEl,
     this.mocauhoiVD, this.mocauhoiTT, this.nhapcauhoiTT]
      .forEach(a => { if (a) { a.onended = null; a.pause(); a.currentTime = 0; } });
  },

  playSFX(ok)     { this.play(ok ? this.correct : this.fail); },
  stopSFX()       { [this.correct, this.fail].forEach(a => { if (a) { a.onended = null; a.pause(); a.currentTime = 0; } }); },
  playCauHoiVD()  { this.stopAll(); this.play(this.cauhoiVD); },
  playCauHoi15s() { this.stopAll(); this.play(this.cauhoi15sVD); },
  playBgKD()      { this.play(this.bgKD); },
  playStarHope()  { this.play(this.starHopeEl); },
  stopStarHope()  { if (this.starHopeEl) { this.starHopeEl.pause(); this.starHopeEl.currentTime = 0; } }
};

// Unlock autoplay
let _audioUnlocked = false;
document.addEventListener('click', function u() {
  if (_audioUnlocked) return; _audioUnlocked = true;
  new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=').play().catch(()=>{});
  document.removeEventListener('click', u);
}, { capture: true });

// ============================================================
// THEME
// ============================================================
// ============================================================
// INTRO ON/OFF SETTING
// ============================================================
let introEnabled = true;
try {
  const saved = localStorage.getItem('olympia_intro_enabled');
  if (saved !== null) introEnabled = saved === '1';
} catch (e) {}

function toggleIntroSetting() {
  introEnabled = !introEnabled;
  try { localStorage.setItem('olympia_intro_enabled', introEnabled ? '1' : '0'); } catch (e) {}
  updateIntroToggleUI();
  showToast(introEnabled ? 'Đã bật màn giới thiệu' : 'Đã tắt màn giới thiệu – vào thẳng câu hỏi');
}

function updateIntroToggleUI() {
  const btn = document.getElementById('intro-toggle-switch');
  if (btn) btn.classList.toggle('on', introEnabled);
}

// ============================================================
// STATE
// ============================================================
const STATE = {
  mode: null, source: null, questions: [], currentIndex: 0, score: 0,
  timerInterval: null, phaseTimer: null, answers: [], timeLeft: 70,
  starHope: false, starHopeUsed: false,
  vedich: { phase: 'reading', phaseTimeLeft: 0, readTime: 0, answerTime: 0, savedAnswer: null },
  vcnv: { locked: false },
  tt: { phase: 'idle', savedAnswer: null, savedAt: null, t0: 0 },
  vdPool: null, vdPick: [null, null, null],
  runId: 0, timeouts: []
};

// setTimeout có theo dõi: bị huỷ khi về trang chủ / bắt đầu lượt mới
function later(fn, ms) {
  const run = STATE.runId;
  const id = setTimeout(() => { if (run === STATE.runId) fn(); }, ms);
  STATE.timeouts.push(id);
  return id;
}

// Phát audio, gọi onDone ĐÚNG 1 LẦN khi phát xong (hoặc sau fallbackMs nếu không phát được)
function playUntilEnd(el, onDone, fallbackMs) {
  const run = STATE.runId;
  let fired = false;
  const fire = () => {
    if (fired) return; fired = true;
    if (el) { el.onended = null; el.onerror = null; }
    if (run !== STATE.runId) return;
    onDone();
  };
  if (!el || !el.src || el.src === window.location.href) { later(fire, fallbackMs || 1500); return; }
  el.onended = fire; el.onerror = () => later(fire, fallbackMs || 1500);
  el.currentTime = 0;
  const pr = el.play();
  if (pr && pr.catch) pr.catch(() => later(fire, fallbackMs || 1500));
}

// ============================================================
// SCREENS
// ============================================================
function showScreen(id) {
  try { if (typeof AUTH !== 'undefined' && AUTH.lockedScreen && AUTH.lockedScreen(id)) { (window.showToast || alert)('Web đang ở chế độ chỉ luyện tập, tính năng này tạm khóa.'); id = 'home-screen'; } } catch (e) {}
  try { if (typeof AUTH !== 'undefined' && AUTH.applyLock) AUTH.applyLock(); } catch (e) {}
  if (typeof AUTH !== 'undefined' && AUTH.closeIslandModal) AUTH.closeIslandModal();
  document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
  const el = document.getElementById(id); if (!el) return;
  el.classList.remove('hidden');
  if (id === 'home-screen') { try { PORTAL.renderPractice(); } catch (e) {} }
  try { PORTAL.onScreen(id); } catch (e) {}
  try { VOICE.onScreen(id); } catch (e) {}
}
function goHome() {
  STATE.runId++; clearAllTimers(); AUDIO.stopAll(); stopCountdownSound(); clearMedia();
  if (_introProgressTimer) { clearInterval(_introProgressTimer); _introProgressTimer = null; }
  showScreen('home-screen');
}
function showComingSoon(name) { document.getElementById('modal-section-name').textContent = name; document.getElementById('coming-soon-modal').classList.add('show'); }
function closeModal() { document.getElementById('coming-soon-modal').classList.remove('show'); }

// ============================================================
// TOAST
// ============================================================
let toastTimeout;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => t.classList.remove('show'), 2500);
}

// ============================================================
// INTRO SCREEN
// ============================================================
let _introProgressTimer = null;
const INTRO_CONFIG = {
  khoi_dong: { title: 'Khởi Động', subtitle: 'Phần Thi Khởi Động' },
  xuat_phat: { title: 'Xuất Phát', subtitle: 'ĐĐVQ · Phần Thi Xuất Phát' },
  ve_dich:   { title: 'Về Đích',   subtitle: 'Phần Thi Về Đích'   },
  vcnv:      { title: 'Vượt Chướng Ngại Vật', subtitle: 'Phần Thi Vượt Chướng Ngại Vật' },
  tang_toc:  { title: 'Tăng Tốc',  subtitle: 'Phần Thi Tăng Tốc'  }
};
const MODE_LABELS = { khoi_dong: 'Khởi Động', xuat_phat: 'Xuất Phát', vcnv: 'Vượt Chướng Ngại Vật', tang_toc: 'Tăng Tốc', ve_dich: 'Về Đích' };
function modeLabel(m) { return MODE_LABELS[m] || m; }

const INTRO_FACTS = [
  'Văn Miếu được lập năm 1070 dưới triều Lý Thánh Tông.',
  'Tháp Eiffel được hoàn thành năm 1889 tại Paris, dựng cho Triển lãm Thế giới.',
  'Big Ben thật ra là tên của chiếc chuông lớn, tháp đồng hồ có tên là Tháp Elizabeth.',
  'Đấu trường Colosseum ở Rome được khánh thành năm 80 sau Công nguyên.',
  'Cột cờ Hà Nội được xây năm 1812 dưới triều Gia Long.',
  'Nước nở ra khi đóng băng, vì vậy băng nổi trên mặt nước.',
  'Ánh sáng từ Mặt Trời mất khoảng 8 phút 20 giây để đến Trái Đất.',
  'Fansipan là đỉnh núi cao nhất Việt Nam.',
  'Sao Kim là hành tinh nóng nhất trong Hệ Mặt Trời.',
  'Bạch tuộc có ba trái tim.'
];

// Mỗi chữ cái một thẻ để chạy hiệu ứng lần lượt (giữ nguyên từng từ khi xuống dòng)
function splitTitle(el, text) {
  let i = 0; el.textContent = '';
  el.setAttribute('aria-label', text);
  text.split(' ').forEach((word, w) => {
    if (w) el.appendChild(document.createTextNode(' '));
    const wd = document.createElement('span'); wd.className = 'wd';
    for (const ch of word) { const c = document.createElement('span'); c.className = 'ch'; c.style.setProperty('--i', i++); c.textContent = ch; wd.appendChild(c); }
    el.appendChild(wd);
  });
}

function prepareIntro(mode) {
  const cfg = INTRO_CONFIG[mode] || { title: mode, subtitle: '' };
  splitTitle(document.getElementById('intro-title'), cfg.title);
  document.getElementById('intro-subtitle').textContent = cfg.subtitle;
  document.getElementById('intro-pill').textContent = cfg.title;
}

function showIntroScreen(mode, audioEl, onDone) {
  const run = STATE.runId;
  let finished = false;
  const done = () => { if (finished || run !== STATE.runId) return; finished = true; onDone(); };
  document.getElementById('intro-fact-text').textContent = INTRO_FACTS[Math.floor(Math.random() * INTRO_FACTS.length)];
  prepareIntro(mode);
  document.getElementById('intro-screen').classList.remove('counting');
  const fill = document.getElementById('intro-progress-fill');
  fill.style.transition = 'none'; fill.style.width = '0%';
  showScreen('intro-screen');
  if (_introProgressTimer) { clearInterval(_introProgressTimer); _introProgressTimer = null; }

  const fallback = () => {
    void fill.offsetWidth;
    fill.style.transition = 'width 3s linear'; fill.style.width = '100%';
    setTimeout(done, 3100);
  };
  if (!audioEl || !audioEl.src || audioEl.src === window.location.href) { fallback(); return; }

  audioEl.currentTime = 0;
  audioEl.onended = () => {
    audioEl.onended = null;
    if (_introProgressTimer) { clearInterval(_introProgressTimer); _introProgressTimer = null; }
    fill.style.transition = 'width 0.3s ease'; fill.style.width = '100%';
    setTimeout(done, 300);
  };
  audioEl.play().catch(() => { audioEl.onended = null; fallback(); });

  _introProgressTimer = setInterval(() => {
    if (!audioEl.duration || audioEl.paused) return;
    fill.style.transition = 'width 0.12s linear';
    fill.style.width = Math.min((audioEl.currentTime / audioEl.duration) * 100, 100) + '%';
  }, 100);
}

// Đếm ngược 3 giây trước khi vào phần thi
function showCountdown(mode, onDone) {
  const run = STATE.runId;
  const scr = document.getElementById('intro-screen');
  const num = document.getElementById('intro-count-num');
  prepareIntro(mode);
  scr.classList.remove('counting'); void scr.offsetWidth; scr.classList.add('counting');
  showScreen('intro-screen');
  const snd = document.getElementById('audio-countdown');
  if (snd) { snd.currentTime = 0; snd.play().catch(() => {}); }
  let n = 3;
  const tick = () => {
    if (run !== STATE.runId) return;
    if (n === 0) { onDone(); return; }
    num.textContent = n--;
    num.classList.remove('tick'); void num.offsetWidth; num.classList.add('tick');
    setTimeout(tick, 1000);
  };
  tick();
}

function stopCountdownSound() {
  const snd = document.getElementById('audio-countdown');
  if (snd) { snd.pause(); snd.currentTime = 0; }
}

function toggleSound() {
  const off = !document.documentElement.classList.contains('muted');
  document.documentElement.classList.toggle('muted', off);
  document.querySelectorAll('audio, video').forEach(a => { a.muted = off; });
}

// ============================================================
// TẢI CÂU HỎI TỪ GOOGLE SHEET (thay cho SpreadsheetApp phía server)
// Yêu cầu: Sheet phải để chế độ chia sẻ "Anyone with the link -> Viewer"
// ============================================================
function sheetCsvUrl(sheetName, headerRows, spreadsheetId) {
  // headerRows = 1: ép Google coi hàng 1 là tiêu đề (luôn được xuất ra ở dòng đầu CSV) → dữ liệu chắc chắn bắt đầu từ hàng 2
  const h = headerRows ? `&headers=${headerRows}` : '';
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId || CONFIG.SPREADSHEET_ID}/gviz/tq?tqx=out:csv${h}&sheet=${encodeURIComponent(sheetName)}`;
}

function fetchSheetRows(sheetName, headerRows, spreadsheetId) {
  return new Promise((resolve, reject) => {
    const url = sheetCsvUrl(sheetName, headerRows, spreadsheetId);
    fetch(url)
      .then(r => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(csvText => {
        const parsed = Papa.parse(csvText.trim(), { skipEmptyLines: true, delimiter: ',' });   // cố định dấu phẩy, không để Papa tự đoán
        resolve(parsed.data);
      })
      .catch(reject);
  });
}

function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------- Tiện ích đọc dữ liệu sheet ----------
const HEADER_RE = /^(câu hỏi|cau hoi|question|đáp án|dap an|answer|điểm|diem|points?|từ khóa|tu khoa|keywords?|link|ảnh|hình ảnh|số ký tự|số kí tự|video|đề)$/i;
// Bỏ hàng trống; nếu hàng đầu là tiêu đề thì bỏ, nếu là câu hỏi thật thì giữ (DB mới KHÔNG có hàng tiêu đề)
function dataRows(rows) {
  let r = rows.filter(row => row.some(c => String(c == null ? '' : c).trim() !== ''));
  if (r.length && r[0].slice(0, 4).some(c => HEADER_RE.test(String(c == null ? '' : c).trim()))) r = r.slice(1);
  return r;
}
const cell = (r, i) => String(r[i] == null ? '' : r[i]).trim();
const isUrl = s => /^https?:\/\//i.test(String(s || '').trim());
// Tách link ra khỏi đoạn chữ (link video có thể nằm ngay trong ô câu hỏi)
function splitTextAndUrl(t) {
  const str = String(t || '');
  const urls = str.match(/https?:\/\/[^\s"'<>]+/g) || [];
  const text = urls.reduce((acc, u) => acc.replace(u, ' '), str).replace(/\s+/g, ' ').trim();
  return { text, url: urls[0] || null, urls };
}

function driveId(url) {
  const u = String(url || '');
  let m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) || u.match(/[?&]id=([\w-]+)/) || u.match(/drive\.google\.com\/.*\/d\/([\w-]+)/);
  return (m && /drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com/.test(u)) ? m[1] : null;
}
function normalizeImageUrl(url) {
  const id = driveId(url);
  if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w1600`;
  const gh = String(url).match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
  if (gh) return `https://raw.githubusercontent.com/${gh[1]}/${gh[2]}/${gh[3]}`;
  return url;
}
// Các địa chỉ có thể phát trực tiếp một video Drive, thử lần lượt cho đến khi được
function driveVideoCandidates(id) {
  const list = [];
  if (CONFIG.DRIVE_API_KEY) list.push(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${encodeURIComponent(CONFIG.DRIVE_API_KEY)}`);
  list.push(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`);
  list.push(`https://drive.google.com/uc?export=download&id=${id}`);
  return list;
}
function guessMediaType(url, hints) {
  const h = (hints || []).join(' ').toLowerCase();
  if (/video|clip/.test(h)) return 'video';
  if (/ảnh|hình|image|img|photo/.test(h)) return 'image';
  if (/\.(png|jpe?g|gif|webp|bmp|svg)(\?|#|$)/i.test(url)) return 'image';
  if (/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(url)) return 'video';
  if (driveId(url)) return 'video';   // link Google Drive = video (theo quy ước của đề)
  return 'image';
}
// Tìm link media trong 1 hàng (bỏ qua các cột trong skipCols)
function findMediaInRow(r, fromIdx) {
  for (let i = fromIdx; i < r.length; i++) {
    if (isUrl(cell(r, i))) {
      const hints = r.map((c, j) => (j !== i && !isUrl(cell(r, j)) && j >= 2) ? cell(r, j) : '').filter(Boolean);
      return { url: cell(r, i), type: guessMediaType(cell(r, i), hints), idx: i };
    }
  }
  return null;
}

// ---------- Chọn phạm vi (Tổng hợp/Tuần/Tháng/Quý) + môn cho Khởi Động / Về Đích ----------
// opts = { scope: 'ALL'|'W'|'M'|'Q', subject: 'ALL'|<tên môn> }
const DEFAULT_SOURCE = { scope: 'ALL', subject: 'ALL' };
const normKey = s => String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

function scopeSheetNames(mode, scope) {
  const map = CONFIG.SCOPE_SHEETS[mode];
  return (!scope || scope === 'ALL') ? Object.values(map) : [map[scope]].filter(Boolean);
}
// Cột B có thể ghi đầy đủ "Art/Sports" hoặc chỉ một nửa ("Art"); so khớp không phân biệt hoa/thường
function subjectMatches(cellValue, subject) {
  if (!subject || subject === 'ALL') return true;
  const c = normKey(cellValue), want = normKey(subject);
  if (!c) return false;
  return c === want || want.split('/').some(part => part.trim() === c);
}
function sourceLabel(src) {
  src = src || DEFAULT_SOURCE;
  const sc = (CONFIG.SCOPES.find(x => x.id === src.scope) || CONFIG.SCOPES[0]).label;
  const base = src.subject && src.subject !== 'ALL' ? `${sc} · ${src.subject}` : sc;
  return src.weak ? base + ' · môn yếu' : base;
}
// Đọc các sheet của phạm vi đã chọn, bỏ hàng tiêu đề (hàng 1), lọc theo môn ở cột B
async function fetchScopedRows(mode, src) {
  src = src || DEFAULT_SOURCE;
  const names = scopeSheetNames(mode, src.scope);
  const settled = await Promise.allSettled(names.map(n => fetchSheetRows(n, 1)));
  const rows = [];
  let okCount = 0;
  settled.forEach(r => {
    if (r.status !== 'fulfilled') { console.warn('Không tải được sheet:', r.reason); return; }
    okCount++;
    r.value.slice(1).forEach(row => { if (subjectMatches(cell(row, 1), src.subject)) rows.push(row); });
  });
  if (!okCount) throw new Error('Không tải được sheet ' + names.join(', ') + '. Kiểm tra tên sheet và quyền chia sẻ.');
  return { rows, names };
}

// Lọc "chơi lại câu đã luyện" — lỗi hay thiếu replay.js thì bỏ qua, không làm hỏng việc tải câu hỏi
async function rpf(mode, qs) { try { return (typeof REPLAY !== 'undefined') ? await REPLAY.filter(mode, qs) : qs; } catch (e) { return qs; } }

async function loadKhoiDong(src, all) {   // all = true: trả cả bộ câu hỏi (dùng cho thống kê)
  try {
    const { rows: raw, names } = await fetchScopedRows('khoi_dong', src);
    const questions = raw
      .filter(r => cell(r, 2) && cell(r, 3))                         // C = câu hỏi, D = đáp án
      .map(r => ({ question: cell(r, 2), answer: cell(r, 3), subject: cell(r, 1) }));
    if (!questions.length) return { success: false, error: `Chưa có câu hỏi Khởi Động cho "${sourceLabel(src)}" (sheet ${names.join(', ')})` };
    if (all) return { success: true, questions: shuffleArray(questions) };
    const rpq = await rpf('khoi_dong', questions);
    if (!rpq.length) return { success: false, error: 'Bạn chưa luyện câu nào ở phần này (hoặc các câu đã luyện không còn trong phạm vi đã chọn). Hãy tắt nút "Chơi lại câu đã luyện".' };
    if (rpq !== questions) questions.splice(0, questions.length, ...rpq);
    // Nhóm "thích ứng" (đã đồng ý nghiên cứu): chọn câu theo mức nắm môn; còn lại: ngẫu nhiên như cũ
    let picked = null;
    try { picked = await ADAPT.pick(questions, CONFIG.GAME.KHOI_DONG_COUNT, { force: !!(src && src.weak) }); } catch (e) {}
    return { success: true, questions: picked || shuffleArray(questions).slice(0, CONFIG.GAME.KHOI_DONG_COUNT) };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

// ĐĐVQ · Xuất Phát: sheet XP của file ĐĐVQ, A = câu hỏi, B = đáp án (không có hàng tiêu đề)
async function loadXuatPhat(all) {
  try {
    const rows = dataRows(await fetchSheetRows(CONFIG.SHEET_NAMES.xuat_phat, 0, CONFIG.DDVQ_SPREADSHEET_ID));
    const questions = rows
      .filter(r => cell(r, 0) && cell(r, 1))
      .map(r => ({ question: cell(r, 0), answer: cell(r, 1) }));
    if (!questions.length) return { success: false, error: 'Sheet XP (ĐĐVQ) chưa có câu hỏi' };
    if (!all) { const rpq = await rpf('xuat_phat', questions); if (!rpq.length) return { success: false, error: 'Bạn chưa luyện câu nào ở phần này (hoặc các câu đã luyện không còn trong phạm vi đã chọn). Hãy tắt nút "Chơi lại câu đã luyện".' }; if (rpq !== questions) questions.splice(0, questions.length, ...rpq); }
    return { success: true, questions: shuffleArray(questions).slice(0, all ? undefined : CONFIG.GAME.XUAT_PHAT_COUNT) };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

async function loadVeDich(src) {
  try {
    const { rows: raw, names } = await fetchScopedRows('ve_dich', src);
    const all = raw
      .filter(r => cell(r, 2) && cell(r, 3))                         // C = câu hỏi, D = đáp án
      .map(r => {
        // Link video có thể nằm trong ô câu hỏi (cột C) hoặc ở các cột sau điểm (F trở đi)
        const sp = splitTextAndUrl(cell(r, 2));
        let url = sp.url, type = null;
        if (url) type = guessMediaType(url, []);
        else { const m = findMediaInRow(r, 5); if (m) { url = m.url; type = m.type; } }
        const text = sp.text || (type === 'video' ? 'Xem video và trả lời câu hỏi' : (type === 'image' ? 'Quan sát hình ảnh và trả lời' : cell(r, 2)));
        return { question: text, answer: cell(r, 3), points: parseInt(cell(r, 4)) || 10,   // E = điểm
                 media: url, mediaType: type, subject: cell(r, 1) };
      });
    { const rpq = await rpf('ve_dich', all); if (!rpq.length) return { success: false, error: 'Bạn chưa luyện câu nào ở phần này (hoặc các câu đã luyện không còn trong phạm vi đã chọn). Hãy tắt nút "Chơi lại câu đã luyện".' }; if (rpq !== all) all.splice(0, all.length, ...rpq); }
    const pools = {
      20: shuffleArray(all.filter(q => q.points === 20)),
      30: shuffleArray(all.filter(q => q.points === 30))
    };
    if (!pools[20].length && !pools[30].length) return { success: false, error: `Chưa có câu Về Đích 20 hoặc 30 điểm cho "${sourceLabel(src)}" (sheet ${names.join(', ')})` };
    if (src && src.weak) {   // luyện môn yếu: sắp lại thứ tự câu theo mức nắm môn
      try { pools[20] = (await ADAPT.order(pools[20], { force: true })) || pools[20]; } catch (e) {}
      try { pools[30] = (await ADAPT.order(pools[30], { force: true })) || pools[30]; } catch (e) {}
    }
    return { success: true, questions: [...pools[20], ...pools[30]], pools };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

// VCNV: A = số ký tự, B = các từ khóa, C = link ảnh, D = đáp án
async function loadVcnv(all) {
  try {
    const rows = dataRows(await fetchSheetRows(CONFIG.SHEET_NAMES.vcnv));
    const qs = rows
      .filter(r => cell(r, 3))
      .map(r => ({ chars: cell(r, 0), keywords: cell(r, 1), image: cell(r, 2), answer: cell(r, 3) }))
      .map(q => Object.assign(q, {
        question: `Chướng ngại vật gồm có ${q.chars} kí tự — Các từ khóa: ${q.keywords}`
      }));
    if (!qs.length) return { success: false, error: 'Sheet VCNV chưa có câu hỏi' };
    if (!all) { const rpq = await rpf('vcnv', qs); if (!rpq.length) return { success: false, error: 'Bạn chưa luyện câu nào ở phần này (hoặc các câu đã luyện không còn trong phạm vi đã chọn). Hãy tắt nút "Chơi lại câu đã luyện".' }; if (rpq !== qs) qs.splice(0, qs.length, ...rpq); }
    return { success: true, questions: shuffleArray(qs).slice(0, all ? undefined : CONFIG.GAME.VCNV_COUNT) };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

// Tăng Tốc: A = câu hỏi (link ảnh/video hoặc chữ), B = đáp án
async function loadTangToc(all) {
  try {
    const rows = dataRows(await fetchSheetRows(CONFIG.SHEET_NAMES.tang_toc));
    console.log('[TangToc] đọc được', rows.length, 'hàng:', rows.map(r => [cell(r, 0).slice(0, 50), cell(r, 1)]));
    const qs = [];
    const mk = (text, media, type, answer) => {
      const label = text || (type === 'video' ? 'Câu hỏi video' : (type === 'image' ? 'Câu hỏi hình ảnh' : 'Câu hỏi'));
      if (text || media) qs.push({ question: label, text, media, mediaType: type, answer });
    };
    rows.filter(r => cell(r, 1)).forEach(r => {
      const sp = splitTextAndUrl(cell(r, 0));
      const hints = r.map((c, j) => (j >= 2 && !isUrl(cell(r, j))) ? cell(r, j) : '').filter(Boolean);
      // Một ô chứa NHIỀU link (mỗi dòng 1 câu) và ô đáp án cũng nhiều dòng tương ứng → tách thành nhiều câu
      const answers = String(r[1] == null ? '' : r[1]).split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      if (sp.urls.length > 1 && answers.length === sp.urls.length) {
        sp.urls.forEach((u, i) => mk('', u, guessMediaType(u, []), answers[i]));
        return;
      }
      if (sp.urls.length > 1) console.warn('[TangToc] Ô câu hỏi có', sp.urls.length, 'link nhưng ô đáp án có', answers.length, 'dòng → chỉ dùng link đầu tiên. Nên để mỗi câu 1 hàng.');
      if (sp.url) mk(sp.text, sp.url, guessMediaType(sp.url, hints), cell(r, 1));
      else { const m = findMediaInRow(r, 2); mk(sp.text, m ? m.url : null, m ? m.type : null, cell(r, 1)); }
    });
    console.log('[TangToc] số câu hợp lệ:', qs.length);
    if (!qs.length) return { success: false, error: 'Sheet TangToc chưa có câu hỏi' };
    if (!all) { const rpq = await rpf('tang_toc', qs); if (!rpq.length) return { success: false, error: 'Bạn chưa luyện câu nào ở phần này (hoặc các câu đã luyện không còn trong phạm vi đã chọn). Hãy tắt nút "Chơi lại câu đã luyện".' }; if (rpq !== qs) qs.splice(0, qs.length, ...rpq); }
    return { success: true, questions: shuffleArray(qs).slice(0, all ? undefined : CONFIG.GAME.TANG_TOC_COUNT) };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

// ---------- Hiển thị hình ảnh / video trong màn hình câu hỏi ----------
function clearMedia() {
  const area = document.getElementById('media-area');
  if (!area) return;
  area.querySelectorAll('video').forEach(v => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} });
  area.innerHTML = ''; area.classList.add('hidden');
}

function mountImage(url) {
  const area = document.getElementById('media-area');
  area.innerHTML = ''; area.classList.remove('hidden');
  const img = document.createElement('img');
  img.className = 'q-img'; img.alt = 'Hình ảnh câu hỏi'; img.referrerPolicy = 'no-referrer';
  img.onerror = () => { area.innerHTML = '<div class="media-error">Không tải được hình ảnh (kiểm tra link / quyền chia sẻ)</div>'; };
  img.src = normalizeImageUrl(url);
  area.appendChild(img);
}

// Video chỉ phát 1 lần: không có thanh điều khiển, không tua, không phát lại.
// opts: { muted, onEnded }  →  trả về { play() }
function mountVideo(url, opts) {
  opts = opts || {};
  const run = STATE.runId;
  const area = document.getElementById('media-area');
  area.innerHTML = ''; area.classList.remove('hidden');
  const id = driveId(url);
  let finished = false;
  const finish = () => { if (finished) return; finished = true; if (run === STATE.runId && opts.onEnded) opts.onEnded(); };

  const v = document.createElement('video');
  v.className = 'q-video'; v.playsInline = true; v.preload = 'auto'; v.muted = !!opts.muted;
  v.disablePictureInPicture = true; v.controls = false;
  v.setAttribute('controlsList', 'nodownload noplaybackrate noremoteplayback');
  v.addEventListener('contextmenu', e => e.preventDefault());
  v.addEventListener('ended', finish);
  const sources = id ? driveVideoCandidates(id) : [url];
  let srcIdx = 0;
  v.addEventListener('error', () => {
    if (finished) return;
    console.warn('[VIDEO] Lỗi tải nguồn', srcIdx + 1, '/', sources.length, v.error && v.error.code, sources[srcIdx].replace(/key=[^&]+/, 'key=***'));
    if (srcIdx + 1 < sources.length) { srcIdx++; v.src = sources[srcIdx]; v.load(); return; }   // thử nguồn kế tiếp
    if (opts.onFail) {
      stopPoll(); area.innerHTML = '';
      if (id) {   // vẫn cho xem video bằng trình phát của Drive (người chơi tự bấm phát); giờ tính cố định
        const f = document.createElement('iframe');
        f.className = 'q-video q-iframe'; f.allow = 'autoplay'; f.src = `https://drive.google.com/file/d/${id}/preview`;
        area.appendChild(f);
      } else area.innerHTML = '<div class="media-error">Không tải được video — chuyển sang chế độ tính giờ cố định</div>';
      if (run === STATE.runId) opts.onFail();
      return;
    }
    // Dự phòng: nhúng trình phát của Google Drive, người chơi bấm nút khi xem xong
    area.innerHTML = '';
    if (id) {
      const f = document.createElement('iframe');
      f.className = 'q-video q-iframe'; f.allow = 'autoplay'; f.allowFullscreen = false;
      f.src = `https://drive.google.com/file/d/${id}/preview`;
      const btn = document.createElement('button');
      btn.className = 'btn btn-primary btn-sm media-done-btn'; btn.textContent = 'Đã xem xong — bắt đầu trả lời';
      btn.onclick = finish;
      area.appendChild(f); area.appendChild(btn);
    } else {
      area.innerHTML = '<div class="media-error">Không phát được video — tiếp tục câu hỏi…</div>';
      later(finish, 1500);
    }
  });
  v.src = sources[0];
  area.appendChild(v);

  // Chờ video tải XONG (đã đệm hết) rồi mới gọi onReady
  let pollId = null, readyFired = false;
  const stopPoll = () => { if (pollId) { clearInterval(pollId); pollId = null; } };
  const fireReady = () => {
    if (readyFired) return; readyFired = true; stopPoll();
    const lb = area.querySelector('.media-loading'); if (lb) lb.remove();
    if (run === STATE.runId && opts.onReady) opts.onReady();
  };
  if (opts.onReady) {
    const lb = document.createElement('div'); lb.className = 'media-loading'; lb.textContent = 'Đang tải video...';
    area.appendChild(lb);
    v.load();
    const startedAt = performance.now();
    pollId = setInterval(() => {
      if (run !== STATE.runId || !v.isConnected) { stopPoll(); return; }
      const dur = v.duration;
      let bufferedAll = false;
      if (isFinite(dur) && dur > 0 && v.buffered.length) bufferedAll = v.buffered.end(v.buffered.length - 1) >= dur - 0.25;
      if (bufferedAll) { fireReady(); return; }
      if (isFinite(dur) && dur > 0 && v.buffered.length) {
        const pct = Math.min(99, Math.floor(v.buffered.end(v.buffered.length - 1) / dur * 100));
        lb.textContent = `Đang tải video... ${pct}%`;
      }
      if (performance.now() - startedAt > 60000 && v.readyState >= 3) fireReady();   // quá 60s mà đã phát được thì cho chạy
    }, 250);
  }

  return {
    el: v,
    play() {
      const showBtn = () => {
        if (finished || !v.parentNode) return;
        const b = document.createElement('button');
        b.className = 'btn btn-primary media-play-btn'; b.textContent = 'Bấm để phát video';
        b.onclick = () => { b.remove(); v.play().catch(() => {}); };
        area.appendChild(b);
      };
      const pr = v.play();
      if (pr && pr.catch) pr.catch(() => {
        // Trình duyệt chặn tự phát có tiếng → thử lại không tiếng; vẫn bị chặn mới hiện nút
        if (!v.muted) { v.muted = true; const p2 = v.play(); if (p2 && p2.catch) p2.catch(showBtn); }
        else showBtn();
      });
    }
  };
}

// ============================================================
// CHẤM ĐIỂM (thay cho verifyAnswer / checkWithGeminiAdvanced phía server)
// ============================================================
function exactMatch(u, c) { return u.trim().toLowerCase() === c.trim().toLowerCase(); }

function normalizeStr(s) {
  if (!s) return '';
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w\s]/g,'').replace(/\s+/g,' ').trim();
}

function simpleCompare(u, c) {
  const nu = normalizeStr(u), nc = normalizeStr(c);
  // Nếu sau khi chuẩn hóa (bỏ ký tự đặc biệt/emoji) mà rỗng -> không có nội dung
  // để so sánh, luôn coi là SAI. Đây là lỗi gốc khiến gõ bậy (vd "=))", "!!!", "...")
  // bị chấm đúng, vì "abc".includes("") luôn trả về true trong JavaScript.
  if (!nu || !nc) return false;
  if (nu === nc) return true;
  // Chỉ áp dụng kiểu so khớp "chứa nhau" khi cả hai chuỗi đủ dài (>= 3 ký tự),
  // tránh trường hợp đáp án ngắn (vd "1", "có") bị khớp bậy chỉ vì tình cờ
  // xuất hiện đâu đó trong một câu trả lời dài không liên quan.
  if (nu.length >= 3 && nc.length >= 3 && (nu.includes(nc) || nc.includes(nu))) return true;
  const words = nc.split(' ').filter(w => w.length > 2);
  return words.length > 0 && words.filter(w => nu.includes(w)).length / words.length >= 0.7;
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function callGemini(prompt, maxTokens, temperature, model) {
  const url = CONFIG.buildGeminiUrl(model);
  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: temperature ?? 0, maxOutputTokens: maxTokens ?? 150 }
  };
  const maxRetries = 3;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (data.error) {
      const msg = data.error.message || 'Gemini error';
      const isQuota = response.status === 429 || /quota|rate.?limit/i.test(msg);
      if (isQuota && attempt < maxRetries) {
        // Google thường trả kèm gợi ý "Please retry in X.Xs" -> đọc đúng số giây đó
        const waitMatch = msg.match(/retry in ([\d.]+)\s*s/i);
        const waitSec = waitMatch ? parseFloat(waitMatch[1]) : (attempt + 1) * 4;
        await sleep(Math.min(waitSec, 25) * 1000 + 1500);
        continue;
      }
      throw new Error(msg);
    }
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }
}

async function checkWithGeminiAdvanced(questionText, userAnswer, correctAnswer) {
  try {
    const prompt = 'Bạn là giám khảo Olympia. Chấm câu trả lời theo 3 mức: "Đúng", "Chưa hoàn toàn chính xác", "Sai".\n\nCHỈ TRẢ VỀ ĐÚNG ĐỊNH DẠNG SAU:\n\nKết luận: [Đúng/Chưa hoàn toàn chính xác/Sai]\nGiải thích: [một câu ngắn gọn]\n\nCâu hỏi: ' + questionText + '\nĐáp án đúng: ' + correctAnswer + '\nCâu trả lời của thí sinh: ' + userAnswer;
    const text = await callGemini(prompt, 150, 0, CONFIG.GEMINI_GRADING_MODEL);
    let verdict = 'Sai', explanation = 'Không xác định';
    const vm = text.match(/Kết luận:\s*(Đúng|Chưa hoàn toàn chính xác|Sai)/);
    if (vm) verdict = vm[1];
    const em = text.match(/Giải thích:\s*(.+?)(?=\n|$)/);
    if (em) explanation = em[1].trim();
    return { correct: verdict === 'Đúng', verdict, explanation, method: 'gemini' };
  } catch (e) {
    return fallbackGrading(questionText, userAnswer, correctAnswer);
  }
}

function fallbackGrading(questionText, userAnswer, correctAnswer) {
  if (simpleCompare(userAnswer, correctAnswer)) return { correct: true, verdict: 'Đúng', explanation: 'Câu trả lời đúng (hệ thống)', method: 'fallback' };
  const kw = correctAnswer.toLowerCase().split(/[\s,;]+/).filter(w => w.length > 2);
  const r = kw.length > 0 ? kw.filter(k => userAnswer.toLowerCase().includes(k)).length / kw.length : 0;
  if (r >= 0.7) return { correct: true,  verdict: 'Đúng', explanation: 'Đúng ' + Math.round(r*100) + '% từ khóa.', method: 'fallback' };
  if (r >= 0.4) return { correct: false, verdict: 'Chưa hoàn toàn chính xác', explanation: 'Chỉ đúng ' + Math.round(r*100) + '% nội dung.', method: 'fallback' };
  return { correct: false, verdict: 'Sai', explanation: 'Câu trả lời không đúng với đáp án.', method: 'fallback' };
}

async function verifyAnswer({ question, userAnswer, correctAnswer }) {
  if (!userAnswer || userAnswer.trim() === '') return { correct: false, verdict: 'Sai', explanation: 'Thí sinh không đưa ra câu trả lời.', method: 'empty' };
  if (exactMatch(userAnswer, correctAnswer)) return { correct: true, verdict: 'Đúng', explanation: 'Câu trả lời chính xác tuyệt đối.', method: 'exact' };
  if (simpleCompare(userAnswer, correctAnswer)) return { correct: true, verdict: 'Đúng', explanation: 'Câu trả lời đúng về mặt nội dung.', method: 'simple' };
  try { return await checkWithGeminiAdvanced(question, userAnswer, correctAnswer); }
  catch (e) { return { correct: false, verdict: 'Sai', explanation: 'Lỗi hệ thống chấm điểm.', method: 'fallback' }; }
}

// Chấm lại chỉ bằng so khớp cục bộ (không gọi AI) — dùng khi người chơi bấm "Bỏ qua chấm lại"
function regradeLocal(answers, questions) {
  return answers.map((a, i) => {
    if (!a.userAnswer || a.userAnswer.trim() === '') return Object.assign({}, a, { verdict: 'Sai', explanation: 'Không có câu trả lời', correct: false });
    if (exactMatch(a.userAnswer, a.correctAnswer)) return Object.assign({}, a, { verdict: 'Đúng', explanation: 'Câu trả lời chính xác tuyệt đối.', correct: true });
    if (simpleCompare(a.userAnswer, a.correctAnswer)) return Object.assign({}, a, { verdict: 'Đúng', explanation: 'Câu trả lời đúng về mặt nội dung.', correct: true });
    const r = fallbackGrading((questions[i] || {}).question, a.userAnswer, a.correctAnswer);
    return Object.assign({}, a, { verdict: r.verdict, explanation: r.explanation, correct: r.correct });
  });
}
async function regradeAnswers(answers, questions) {
  const out = [];
  for (let i = 0; i < answers.length; i++) {
    const a = answers[i];
    if (!a.userAnswer || a.userAnswer.trim() === '') { out.push(Object.assign({}, a, { verdict: 'Sai', explanation: 'Không có câu trả lời', correct: false })); continue; }
    if (exactMatch(a.userAnswer, a.correctAnswer)) { out.push(Object.assign({}, a, { verdict: 'Đúng', explanation: 'Câu trả lời chính xác tuyệt đối.', correct: true })); continue; }
    if (simpleCompare(a.userAnswer, a.correctAnswer)) { out.push(Object.assign({}, a, { verdict: 'Đúng', explanation: 'Câu trả lời đúng về mặt nội dung.', correct: true })); continue; }
    // Chỉ những câu chưa khớp cục bộ mới thực sự gọi Gemini -> giãn cách nhẹ
    // giữa các lần gọi để tránh dồn dập nhiều request trong cùng 1 giây.
    if (out.length > 0) await sleep(350);
    try {
      const r = await checkWithGeminiAdvanced(questions[i].question, a.userAnswer, a.correctAnswer);
      out.push(Object.assign({}, a, { verdict: r.verdict, explanation: r.explanation, correct: r.correct }));
    } catch (e) {
      const r = fallbackGrading(questions[i].question, a.userAnswer, a.correctAnswer);
      out.push(Object.assign({}, a, { verdict: r.verdict, explanation: r.explanation, correct: r.correct }));
    }
  }
  return out;
}

async function geminiRegradeOnly(question, userAnswer) {
  try {
    if (!userAnswer || userAnswer.trim() === '') {
      return { success: true, data: { correct: false, verdict: 'Sai', explanation: 'Không có câu trả lời để đánh giá.' } };
    }
    const prompt = `Bạn là giám khảo của chương trình "Đường Lên Đỉnh Olympia".
Hãy đánh giá câu trả lời sau dựa trên câu hỏi. Không cần biết đáp án chính thức, hãy dùng kiến thức của bạn để kết luận.

Câu hỏi: ${question}
Câu trả lời của thí sinh: ${userAnswer}

CHỈ TRẢ VỀ JSON thuần, không markdown, không giải thích thêm:
{
  "correct": true/false,
  "verdict": "Đúng / Sai / Chưa hoàn toàn chính xác",
  "explanation": "lý do ngắn gọn, tối đa 2 câu"
}`;
    let text = await callGemini(prompt, 200, 0, CONFIG.GEMINI_GRADING_MODEL);
    text = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    let result;
    try { result = JSON.parse(text); }
    catch (e) {
      const match = text.match(/\{[\s\S]*\}/);
      if (match) result = JSON.parse(match[0]);
      else throw new Error('Không parse được JSON từ Gemini: ' + text);
    }
    if (typeof result.correct !== 'boolean') result.correct = (result.verdict === 'Đúng');
    return { success: true, data: result };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}


// ============================================================
// CHỌN NGUỒN CÂU HỎI (Khởi Động / Về Đích): Tổng hợp · Tuần · Tháng · Quý  +  môn
// ============================================================
const _srcPick = { mode: null, scope: 'ALL', subject: 'ALL', weak: false };

function openSourcePicker(mode) {
  _srcPick.mode = mode;
  _srcPick.scope = (STATE.source && STATE.source.scope) || 'ALL';
  _srcPick.subject = (STATE.source && STATE.source.subject) || 'ALL';
  _srcPick.weak = !!(STATE.source && STATE.source.weak);
  renderSourcePicker();
  showScreen('src-pick-screen');
}

const SUBJECT_ICONS = {
  'Art/Sports': 'AS', 'Biology': 'Bi', 'Chemistry': 'Ch', 'English': 'En', 'General/Social': 'GS',
  'Geography': 'Ge', 'History': 'Hi', 'Literature': 'Li', 'Logic/IQ': 'IQ', 'Math': 'Ma', 'Physics': 'Ph'
};
const SCOPE_HINTS = { ALL: 'Tuần + Tháng + Quý', W: 'Đề theo tuần', M: 'Đề theo tháng', Q: 'Đề theo quý' };

function renderSourcePicker() {
  const m = _srcPick.mode;
  const sheets = scopeSheetNames(m, _srcPick.scope);
  const scopeBtn = sc => `
    <button type="button" class="srcp-scope ${_srcPick.scope === sc.id ? 'active' : ''}" onclick="srcPickScope('${sc.id}')">
      <span class="srcp-scope-name">${escapeHTML(sc.label)}</span>
      <span class="srcp-scope-hint">${escapeHTML(SCOPE_HINTS[sc.id] || '')}</span>
    </button>`;
  const subjBtn = (id, label, icon) => `
    <button type="button" class="srcp-subj ${_srcPick.subject === id ? 'active' : ''}" onclick="srcPickSubject('${id.replace(/'/g, "\\'")}')">
      <span class="srcp-subj-ico">${icon}</span><span class="srcp-subj-name">${escapeHTML(label)}</span>
    </button>`;
  document.getElementById('src-pick-screen').innerHTML = `
    <div class="srcp-card">
      <div class="srcp-head">
        <div class="srcp-eyebrow">${escapeHTML(modeLabel(m))}</div>
        <div class="srcp-title">Chọn bộ câu hỏi</div>
      </div>

      <div class="srcp-section">
        <div class="srcp-label"><span class="srcp-step">1</span>Phạm vi</div>
        <div class="srcp-scopes">${CONFIG.SCOPES.map(scopeBtn).join('')}</div>
      </div>

      <div class="srcp-section">
        <div class="srcp-label"><span class="srcp-step">2</span>Môn học</div>
        <div class="srcp-subjects">
          ${subjBtn('ALL', 'Tất cả các môn', 'All')}
          ${CONFIG.SUBJECTS.map(sb => subjBtn(sb, sb, SUBJECT_ICONS[sb] || sb.slice(0,2))).join('')}
        </div>
      </div>

      ${(typeof ADAPT !== 'undefined' && (_srcPick.mode === 'khoi_dong' || _srcPick.mode === 've_dich')) ? ADAPT.toggleHtml(_srcPick.weak, _srcPick.subject) : ''}

      <div class="srcp-footer">
        <div class="srcp-selected">
          <div class="srcp-selected-label">Đã chọn</div>
          <div class="srcp-selected-value">${escapeHTML(sourceLabel({ scope: _srcPick.scope, subject: _srcPick.subject, weak: _srcPick.weak && (typeof ADAPT !== 'undefined') && ADAPT.access().free }))}</div>
          <div class="srcp-sheets">Nguồn: ${sheets.map(escapeHTML).join(' · ')}</div>
        </div>
        <div class="srcp-actions">
          <button type="button" class="btn btn-outline" onclick="goHome()">← Trang chủ</button>
          <button type="button" class="btn btn-primary" onclick="confirmSourcePick()">Bắt đầu →</button>
        </div>
      </div>
    </div>`;
}
function srcPickScope(id) { _srcPick.scope = id; renderSourcePicker(); }
function srcPickSubject(id) { _srcPick.subject = id; renderSourcePicker(); }
function srcPickWeak() { _srcPick.weak = !_srcPick.weak; renderSourcePicker(); }
// Nút "Luyện môn yếu" trong hồ sơ: vào thẳng Khởi Động, tất cả môn, ưu tiên môn yếu
function startWeakPractice() {
  try { AUTH.closeIslandModal(); } catch (e) {}
  startGame('khoi_dong', { scope: 'ALL', subject: 'ALL', weak: true });
}
function confirmSourcePick() {
  startGame(_srcPick.mode, { scope: _srcPick.scope, subject: _srcPick.subject, weak: !!_srcPick.weak });
}

// ============================================================
// START GAME
// ============================================================
function startGame(mode, source) {
  STATE.runId++; clearAllTimers(); clearMedia();
  // Khởi Động / Về Đích: nhớ phạm vi + môn đã chọn (để "Chơi lại" dùng lại đúng lựa chọn)
  // Đề do AI tạo trong "Sổ nghiên cứu": không đụng tới STATE.source, không ghi nhật ký/xếp hạng
  STATE.custom = (source && source.custom) ? source : null;
  if (!STATE.custom && (mode === 'khoi_dong' || mode === 've_dich')) STATE.source = source || STATE.source || { ...DEFAULT_SOURCE };
  STATE.mode = mode; STATE.score = 0; STATE.answers = []; STATE.vdPool = null;
  STATE.starHope = false; STATE.starHopeUsed = false; STATE.currentIndex = 0;
  AUDIO.stopAll(); showScreen('loading-overlay');

  AUDIO.init(CONFIG.AUDIO_URLS);

  const loaders = { xuat_phat: loadXuatPhat, khoi_dong: loadKhoiDong, ve_dich: loadVeDich, vcnv: loadVcnv, tang_toc: loadTangToc };
  (STATE.custom ? Promise.resolve(NB.buildPlay(mode, STATE.custom.custom)) : loaders[mode](STATE.source)).then(onQuestionsLoaded).catch(err => onLoadError(err));
}

function onQuestionsLoaded(result) {
  if (!result || !result.success || !result.questions || result.questions.length === 0) {
    showToast(result && result.error ? result.error : 'Không tải được câu hỏi. Kiểm tra lại Google Sheets!');
    showScreen('home-screen'); return;
  }
  STATE.questions = result.questions; STATE.currentIndex = 0; STATE.score = 0; STATE.answers = [];
  STATE.vdPool = result.pools || null;
  // Cảnh báo khi ngân hàng câu hỏi trong sheet ít hơn số câu cần random
  const want = { xuat_phat: CONFIG.GAME.XUAT_PHAT_COUNT, khoi_dong: CONFIG.GAME.KHOI_DONG_COUNT, vcnv: CONFIG.GAME.VCNV_COUNT, tang_toc: CONFIG.GAME.TANG_TOC_COUNT }[STATE.mode];
  if (want && !STATE.custom && result.questions.length < want && !(typeof REPLAY !== 'undefined' && REPLAY.isOn(STATE.mode))) {
    console.warn(`[${STATE.mode}] Sheet chỉ đọc được ${result.questions.length} câu hợp lệ, cần ${want}.`);
    showToast(`Sheet chỉ có ${result.questions.length} câu hợp lệ (cần ${want}). Kiểm tra lại sheet.`);
  }
  setupGameUI();

  if (!introEnabled) { beginMode(); return; }

  const introAudio = (STATE.mode === 'khoi_dong' || STATE.mode === 'xuat_phat') ? AUDIO.introKD : (STATE.mode === 've_dich' ? AUDIO.introVD : null);
  const mode = STATE.mode;
  // Về Đích đếm ngược sau khi chọn gói câu hỏi, các phần khác đếm ngay sau màn giới thiệu
  showIntroScreen(mode, introAudio, mode === 've_dich' ? beginMode : () => showCountdown(mode, beginMode));
}

// Sau màn giới thiệu: vào thẳng phần thi (Về Đích thì qua màn chọn gói câu hỏi trước)
function beginMode() {
  if (STATE.mode === 've_dich') { showVeDichPicker(); return; }
  showScreen('game-screen');
  if (STATE.mode === 'khoi_dong' || STATE.mode === 'xuat_phat') startKhoiDong();
  else if (STATE.mode === 'vcnv') startVcnv();
  else if (STATE.mode === 'tang_toc') startTangToc();
}

function onLoadError(err) { showToast('Lỗi kết nối: ' + err); showScreen('home-screen'); }

// ============================================================
// UI SETUP
// ============================================================
function setupGameUI() {
  const mode = STATE.mode;
  document.getElementById('mode-label').textContent = modeLabel(mode);
  clearMedia();
  const rp = document.getElementById('reveal-panel'); if (rp) { rp.className = 'reveal-panel hidden'; rp.innerHTML = ''; }
  document.getElementById('score-display').textContent = '0';
  document.getElementById('score-display').className = 'score-number';
  document.getElementById('feedback-bar').className = 'feedback-bar hidden';
  document.getElementById('question-meta').innerHTML = '';

  const starBtn = document.getElementById('star-hope-btn');
  if (mode === 've_dich') {
    starBtn.style.display = 'inline-flex'; starBtn.classList.remove('active', 'used');
    starBtn.innerHTML = '<span class="star-hope-icon">' + IC('star') + '</span>Ngôi sao hy vọng';
  } else { starBtn.style.display = 'none'; }

  const input = document.getElementById('answer-input');
  input.value = ''; input.disabled = false;
  const newInput = input.cloneNode(true);
  input.parentNode.replaceChild(newInput, input);
  newInput.addEventListener('keydown', onInputKeydown);
}

// ============================================================
// KHỞI ĐỘNG
// ============================================================
// Khởi Động (Olympia) và Xuất Phát (ĐĐVQ) dùng chung luồng chơi: chỉ khác số câu và tổng thời gian
function kdParams() {
  return STATE.mode === 'xuat_phat'
    ? { count: CONFIG.GAME.XUAT_PHAT_COUNT, time: CONFIG.GAME.XUAT_PHAT_TIME }
    : { count: CONFIG.GAME.KHOI_DONG_COUNT, time: CONFIG.GAME.KHOI_DONG_TIME };
}

function startKhoiDong() {
  const total = Math.min(STATE.questions.length, kdParams().count);
  const T = kdParams().time;
  STATE.kdDone = false; hideKdHint();
  STATE.timeLeft = T;
  updateTimerUI(T, T); updateQCounter(1, total);
  showQuestion(STATE.questions[0]);
  AUDIO.playBgKD();

  STATE.timerInterval = setInterval(() => {
    STATE.timeLeft--;
    updateTimerUI(STATE.timeLeft, T);
    if (STATE.timeLeft <= 0) endKhoiDong();
  }, 1000);

  document.getElementById('answer-input').disabled = false;
  document.getElementById('answer-input').focus();
}

function onInputKeydown(e) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (STATE.mode === 'khoi_dong' || STATE.mode === 'xuat_phat') handleKhoiDongAnswer();
  else if (STATE.mode === 've_dich') submitVeDichAnswerNow();
  else if (STATE.mode === 'vcnv') submitVcnv(false);
  else if (STATE.mode === 'tang_toc') submitTtAnswerNow();
}

function submitVeDichAnswerNow() {
  if (STATE.vedich.phase !== 'answering') return;
  const input = document.getElementById('answer-input');
  if (input.disabled) return;

  // Ghi nhận đáp án hiện tại nhưng KHÔNG khoá nhập liệu và KHÔNG chấm điểm ngay.
  // Người dùng vẫn có thể tiếp tục sửa và bấm Enter lại để ghi nhận đáp án khác.
  // Chỉ khi hết thời gian trả lời (timer về 0) hệ thống mới khoá nhập và chấm điểm.
  const val = input.value.trim();
  STATE.vedich.savedAnswer = val;

  const savedEl = document.getElementById('saved-answer-indicator');
  if (savedEl) {
    savedEl.className = 'saved-answer-indicator';
    savedEl.textContent = val === ''
      ? 'Đã ghi nhận: (để trống) — vẫn có thể nhập lại'
      : `Đã ghi nhận đáp án: "${val}" — vẫn có thể nhập lại`;
  }

  input.classList.remove('flash-saved');
  void input.offsetWidth;
  input.classList.add('flash-saved');
  setTimeout(() => input.classList.remove('flash-saved'), 300);
}

// Dòng chữ nhỏ phía trên ô trả lời: đáp án của câu vừa trả lời, hiện 3 giây
let _kdHintToken = 0;
function kdHintEl() {
  let el = document.getElementById('kd-answer-hint');
  if (!el) {
    const wrap = document.querySelector('.input-wrapper');
    if (!wrap) return null;
    el = document.createElement('div');
    el.id = 'kd-answer-hint'; el.className = 'kd-answer-hint hidden';
    wrap.parentNode.insertBefore(el, wrap);
  }
  return el;
}
function hideKdHint() { _kdHintToken++; const el = document.getElementById('kd-answer-hint'); if (el) { el.className = 'kd-answer-hint hidden'; el.innerHTML = ''; } }

function handleKhoiDongAnswer() {
  if (STATE.kdDone) return;
  const input = document.getElementById('answer-input');
  const userAnswer = input.value.trim();
  const q = STATE.questions[STATE.currentIndex];
  const total = Math.min(STATE.questions.length, kdParams().count);

  const entry = { question: q.question, userAnswer, correctAnswer: q.answer, correct: null, points: 10 };
  STATE.answers.push(entry);
  input.value = ''; STATE.currentIndex++;

  let ok = false;
  if (userAnswer === '') {
    entry.correct = false;
    flashQuickFeedback(false, '');
  } else {
    ok = (userAnswer.toLowerCase() === q.answer.trim().toLowerCase());
    if (ok) STATE.score += 10;
    flashQuickFeedback(ok, userAnswer);

    gradeAnswerAsync(entry, (correct) => {
      entry.correct = correct;
      if (!ok && correct) { STATE.score += 10; updateScoreUI(true); }
      else if (ok && !correct) { STATE.score -= 10; updateScoreUI(false); }
    });
  }
  updateScoreUI(false);

  // Âm thanh đúng/sai + đáp án chữ nhỏ phía trên ô nhập (hiện 3 giây rồi ẩn); câu kế tiếp hiện ngay, không chờ
  AUDIO.playSFX(ok);
  const hint = kdHintEl();
  if (hint) {
    const token = ++_kdHintToken;
    hint.className = 'kd-answer-hint ' + (ok ? 'ok' : 'bad');
    hint.innerHTML = `Đáp án: <b>${escapeHTML(q.answer)}</b>`;
    setTimeout(() => { if (token === _kdHintToken) hideKdHint(); }, 3000);
  }

  if (STATE.currentIndex >= total) { endKhoiDong(); return; }
  updateQCounter(STATE.currentIndex + 1, total);
  showQuestion(STATE.questions[STATE.currentIndex]);
}

function endKhoiDong() {
  STATE.kdDone = true; hideKdHint();
  clearAllTimers(); AUDIO.stopAll();
  document.getElementById('answer-input').disabled = true;
  showFeedback('info', 'Đang chấm điểm...');
  setTimeout(() => showResults(), 1500);
}

// ============================================================
// VỀ ĐÍCH
// ============================================================
function startVeDich() { STATE.currentIndex = 0; showVeDichQuestion(); }

function getVeDichTimes(points) {
  if (points === 10) return { read: 15, answer: 15 };
  if (points === 20) return { read: 15, answer: 30 };
  return { read: 30, answer: 30 };
}

function showVeDichQuestion() {
  if (STATE.currentIndex >= STATE.questions.length) { endVeDich(); return; }
  const q = STATE.questions[STATE.currentIndex];
  const times = getVeDichTimes(q.points);
  STATE.vedich.phase = 'reading'; STATE.vedich.readTime = times.read;
  STATE.vedich.answerTime = times.answer; STATE.vedich.phaseTimeLeft = times.read;
  STATE.vedich.savedAnswer = null;
  clearMedia();

  const input = document.getElementById('answer-input');
  input.disabled = true; input.value = ''; input.placeholder = 'Chờ hết thời gian đọc...';
  document.getElementById('feedback-bar').className = 'feedback-bar hidden';
  const savedEl = document.getElementById('saved-answer-indicator');
  if (savedEl) { savedEl.className = 'saved-answer-indicator hidden'; savedEl.textContent = ''; }
  updateQCounter(STATE.currentIndex + 1, STATE.questions.length);

  if (STATE.starHopeUsed) { showQuestionContent(q, times); return; }
  showStarIntroBeforeQuestion(q, times);
}

function showStarIntroBeforeQuestion(q, times) {
  STATE.vedich.phase = 'star_intro'; STATE.starHope = false; updateStarBtn();
  const el = document.getElementById('question-text');
  el.classList.remove('entering', 'star-msg'); void el.offsetWidth;
  el.textContent = 'Ngôi sao hy vọng sẽ giúp nhân đôi số điểm nếu trả lời đúng!';
  el.classList.add('entering', 'star-msg');

  const pc = q.points === 10 ? 'p10' : (q.points === 20 ? 'p20' : 'p30');
  document.getElementById('question-meta').innerHTML = `
    <span class="points-badge ${pc}">+${q.points} điểm</span>
    <span class="phase-badge star">Chuẩn bị – Bấm để dùng ngôi sao!</span>`;

  updateTimerUI(7, 7); AUDIO.stopAll();
  let countdown = 7; clearPhaseTimer();
  STATE.phaseTimer = setInterval(() => {
    countdown--; updateTimerUI(countdown, 7);
    if (countdown <= 0) { clearPhaseTimer(); showQuestionContent(q, times); }
  }, 1000);
}

function showQuestionContent(q, times) {
  STATE.vedich.phase = 'reading'; STATE.vedich.phaseTimeLeft = times.read;
  document.getElementById('question-text').classList.remove('star-msg');
  showQuestion(q);

  const pc = q.points === 10 ? 'p10' : (q.points === 20 ? 'p20' : 'p30');
  document.getElementById('question-meta').innerHTML = `
    <span class="points-badge ${pc}">+${q.points} điểm</span>
    <span class="phase-badge reading" id="phase-badge">Đọc câu hỏi</span>`;

  // Câu có VIDEO: tự phát 1 lần; hết video mới tính giờ suy nghĩ + nhập đáp án
  if (q.media && q.mediaType === 'video') {
    STATE.vedich.phase = 'video';
    const badge = document.getElementById('phase-badge');
    if (badge) badge.textContent = 'Đang tải video';
    const d = document.getElementById('timer-display'); d.textContent = '…'; d.className = 'game-timer-display';
    document.getElementById('timeline-fill').style.width = '100%';
    const inp = document.getElementById('answer-input');
    inp.disabled = true; inp.placeholder = 'Xem hết video để bắt đầu trả lời...';   // ô trả lời khoá trong lúc xem video
    const ctrl = mountVideo(q.media, {
      muted: false,
      onReady: () => {                 // tải xong hết mới phát
        if (STATE.vedich.phase !== 'video') return;
        const b = document.getElementById('phase-badge'); if (b) b.textContent = 'Xem video';
        d.textContent = ''; ctrl.play();
      },
      onEnded: () => { if (STATE.vedich.phase === 'video') startVeDichAnswerPhase(); }   // xem xong mới tính giờ
    });
    return;
  }
  if (q.media && q.mediaType === 'image') mountImage(q.media);

  updateTimerUI(times.read, times.read); clearPhaseTimer();
  STATE.phaseTimer = setInterval(() => {
    STATE.vedich.phaseTimeLeft--; updateTimerUI(STATE.vedich.phaseTimeLeft, times.read);
    if (STATE.vedich.phaseTimeLeft <= 0) { clearPhaseTimer(); startVeDichAnswerPhase(); }
  }, 1000);
}

function startVeDichAnswerPhase() {
  const q = STATE.questions[STATE.currentIndex];
  const times = getVeDichTimes(q.points);
  STATE.vedich.phase = 'answering'; STATE.vedich.phaseTimeLeft = times.answer;
  STATE.vedich.savedAnswer = null;

  const badge = document.getElementById('phase-badge');
  if (badge) { badge.className = 'phase-badge answering'; badge.textContent = 'Trả lời'; }

  const input = document.getElementById('answer-input');
  input.disabled = false; input.placeholder = 'Nhập câu trả lời rồi bấm Enter để ghi nhận...'; input.focus();
  const savedEl = document.getElementById('saved-answer-indicator');
  if (savedEl) { savedEl.className = 'saved-answer-indicator hidden'; savedEl.textContent = ''; }
  updateTimerUI(times.answer, times.answer);

  if (q.points === 10) AUDIO.playCauHoi15s(); else AUDIO.playCauHoiVD();

  STATE.phaseTimer = setInterval(() => {
    STATE.vedich.phaseTimeLeft--; updateTimerUI(STATE.vedich.phaseTimeLeft, times.answer);
    if (STATE.vedich.phaseTimeLeft <= 0) { clearPhaseTimer(); gradeVeDichCurrent(); }
  }, 1000);
}

function gradeVeDichCurrent() {
  const q = STATE.questions[STATE.currentIndex];
  const input = document.getElementById('answer-input');
  // Ưu tiên đáp án đã được ghi nhận (bấm Enter) gần nhất; nếu người dùng chưa
  // bấm Enter lần nào thì lấy nội dung đang gõ dở trong ô nhập tại thời điểm hết giờ.
  const userAnswer = (STATE.vedich.savedAnswer !== null) ? STATE.vedich.savedAnswer : input.value.trim();
  const usedStar = STATE.starHope;
  input.disabled = true; // hết thời gian -> khoá nhập, không cho sửa nữa
  const savedEl = document.getElementById('saved-answer-indicator');
  if (savedEl) { savedEl.className = 'saved-answer-indicator hidden'; savedEl.textContent = ''; }
  showFeedback('info', 'Đang chấm điểm...');

  const entry = { question: q.question, userAnswer, correctAnswer: q.answer, correct: null, points: q.points, usedStar };

  gradeAnswerAsync(entry, (correct) => {
    entry.correct = correct; STATE.answers.push(entry);
    AUDIO.playSFX(correct);

    if (correct) {
      let pts = q.points; if (usedStar) pts *= 2;
      STATE.score += pts; updateScoreUI(true);
      showFeedback('correct', `Đúng! +${pts} điểm${usedStar ? ' ×2' : ''}`);
    } else {
      let penalty = 0;
      // Điểm số có thể âm: không giới hạn ở 0 khi bị trừ điểm do dùng ngôi sao hy vọng mà trả lời sai.
      if (usedStar) { penalty = q.points; STATE.score -= penalty; updateScoreUI(false); }
      showFeedback('wrong', `Đáp án: ${q.answer}${usedStar ? ` (−${penalty}đ)` : ''}`);
    }

    if (usedStar) { STATE.starHope = false; STATE.starHopeUsed = true; updateStarBtn(); }

    setTimeout(() => {
      STATE.currentIndex++;
      if (STATE.currentIndex >= STATE.questions.length) endVeDich();
      else showVeDichQuestion();
    }, 2500);
  });
}

function endVeDich() { clearAllTimers(); AUDIO.stopAll(); setTimeout(() => showResults(), 500); }

// ============================================================
// VỀ ĐÍCH — CHỌN GÓI CÂU HỎI (20 / 30) + XÁC NHẬN
// ============================================================
function showVeDichPicker() {
  STATE.vdPick = [null, null, null];
  const pool = STATE.vdPool || { 20: [], 30: [] };
  const cellBtn = (pts, slot) =>
    `<td><button class="vdp-cell" id="vdp-${pts}-${slot}" onclick="vdPick(${slot},${pts})" aria-label="Câu ${slot + 1} gói ${pts}"></button></td>`;
  document.getElementById('vd-pick-screen').innerHTML = `
    <div class="vdp-card">
      <div class="vdp-eyebrow">Về Đích</div>
      <div class="vdp-title">Chọn gói câu hỏi</div>
      <table class="vdp-table">
        <thead><tr><th></th><th>Câu 1</th><th>Câu 2</th><th>Câu 3</th></tr></thead>
        <tbody>
          <tr><th class="vdp-pts">20</th>${[0,1,2].map(i => cellBtn(20, i)).join('')}</tr>
          <tr><th class="vdp-pts">30</th>${[0,1,2].map(i => cellBtn(30, i)).join('')}</tr>
        </tbody>
      </table>
      <div class="vdp-summary" id="vdp-summary">Gói đã chọn: – · – · –</div>
      <div class="vdp-bank">Ngân hàng câu hỏi: 20đ × ${pool[20].length} · 30đ × ${pool[30].length}</div>
      <div class="vdp-actions">
        <button class="btn btn-outline" onclick="goHome()">← Trang chủ</button>
        <button class="btn btn-primary" id="vdp-confirm" onclick="confirmVeDichPick()" disabled>Xác nhận</button>
      </div>
    </div>`;
  showScreen('vd-pick-screen');
}

function vdPick(slot, pts) {
  STATE.vdPick[slot] = (STATE.vdPick[slot] === pts) ? null : pts;
  [20, 30].forEach(p => {
    const b = document.getElementById(`vdp-${p}-${slot}`);
    if (!b) return;
    const on = STATE.vdPick[slot] === p;
    b.classList.toggle('sel', on); b.textContent = on ? 'X' : '';
  });
  const done = STATE.vdPick.every(v => v);
  document.getElementById('vdp-summary').textContent = 'Gói đã chọn: ' + STATE.vdPick.map(v => v || '–').join(' · ');
  document.getElementById('vdp-confirm').disabled = !done;
}

function confirmVeDichPick() {
  if (!STATE.vdPick.every(v => v)) return;
  const pool = STATE.vdPool || { 20: [], 30: [] };
  const need = { 20: 0, 30: 0 };
  STATE.vdPick.forEach(p => need[p]++);
  for (const p of [20, 30]) {
    if (pool[p].length < need[p]) { showToast(`Không đủ câu ${p} điểm (cần ${need[p]}, hiện có ${pool[p].length})`); return; }
  }
  const used = { 20: 0, 30: 0 };
  STATE.questions = STATE.vdPick.map(p => pool[p][used[p]++]);
  STATE.currentIndex = 0; STATE.score = 0; STATE.answers = [];
  STATE.starHope = false; STATE.starHopeUsed = false;

  AUDIO.stopAll();
  if (introEnabled) showCountdown('ve_dich', openVeDichStage);
  else openVeDichStage();
}

function openVeDichStage() {
  // Vừa phát âm thanh mở câu hỏi, vừa chuyển sang màn hình thi; hết âm thanh thì bắt đầu
  setupGameUI();
  showScreen('game-screen');
  document.getElementById('question-meta').innerHTML = '';
  const el = document.getElementById('question-text');
  el.classList.remove('entering', 'star-msg'); void el.offsetWidth;
  el.textContent = 'Phần thi Về Đích sắp bắt đầu...'; el.classList.add('entering');
  const input = document.getElementById('answer-input');
  input.disabled = true; input.placeholder = 'Chờ bắt đầu...';
  updateQCounter(1, STATE.questions.length);
  const d = document.getElementById('timer-display'); d.textContent = '…'; d.className = 'game-timer-display';
  document.getElementById('timeline-fill').style.width = '100%';
  playUntilEnd(AUDIO.mocauhoiVD, () => startVeDich(), 2500);
}

// ============================================================
// VƯỢT CHƯỚNG NGẠI VẬT (chấm cục bộ, KHÔNG dùng AI)
// ============================================================
function strictNorm(s) {
  return String(s || '').toLowerCase().normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, '');
}
function vcnvIsCorrect(user, answer) {
  const u = strictNorm(user);
  if (!u) return false;
  return String(answer).split('/').some(a => strictNorm(a) === u);   // đáp án có thể ghi nhiều cách, ngăn cách bằng "/"
}

function startVcnv() { STATE.currentIndex = 0; showVcnvQuestion(); }

function showVcnvQuestion() {
  if (STATE.currentIndex >= STATE.questions.length) { endVcnv(); return; }
  const q = STATE.questions[STATE.currentIndex];
  const T = CONFIG.GAME.VCNV_TIME;
  clearAllTimers(); clearMedia();
  STATE.vcnv.locked = false;
  updateQCounter(STATE.currentIndex + 1, STATE.questions.length);
  document.getElementById('feedback-bar').className = 'feedback-bar hidden';
  document.getElementById('question-meta').innerHTML = '<span class="phase-badge answering">Vượt chướng ngại vật</span>';

  // 1) Hình ảnh (link ở cột C)
  if (q.image) mountImage(q.image);
  // 2) Số kí tự  3) Các từ khóa
  const el = document.getElementById('question-text');
  el.classList.remove('entering', 'star-msg'); void el.offsetWidth;
  el.innerHTML = `<div class="vcnv-line">CHƯỚNG NGẠI VẬT GỒM CÓ <b>${escapeHTML(q.chars)}</b> KÍ TỰ</div>
                  <div class="vcnv-line vcnv-keys">CÁC TỪ KHÓA: <b>${escapeHTML(q.keywords)}</b></div>`;
  el.classList.add('entering');

  const input = document.getElementById('answer-input');
  input.value = ''; input.disabled = false; input.placeholder = 'Nhập đáp án chướng ngại vật...'; input.focus();

  STATE.timeLeft = T; updateTimerUI(T, T);
  STATE.timerInterval = setInterval(() => {
    STATE.timeLeft--; updateTimerUI(STATE.timeLeft, T);
    if (STATE.timeLeft <= 0) submitVcnv(true);
  }, 1000);
}

function submitVcnv(timedOut) {
  if (STATE.vcnv.locked) return;
  STATE.vcnv.locked = true;
  clearAllTimers();
  const q = STATE.questions[STATE.currentIndex];
  const input = document.getElementById('answer-input');
  const userAnswer = input.value.trim();
  const correct = vcnvIsCorrect(userAnswer, q.answer);
  input.disabled = true;

  STATE.answers.push({ question: q.question, userAnswer, correctAnswer: q.answer, correct, points: CONFIG.GAME.VCNV_POINTS });
  AUDIO.playSFX(correct);
  if (correct) { STATE.score += CONFIG.GAME.VCNV_POINTS; updateScoreUI(true); showFeedback('correct', `Chính xác! +${CONFIG.GAME.VCNV_POINTS} điểm`); }
  else showFeedback('wrong', (timedOut && !userAnswer ? 'Hết giờ — ' : 'Chưa đúng — ') + `Đáp án: ${q.answer}`);

  later(() => { STATE.currentIndex++; showVcnvQuestion(); }, correct ? 1500 : 2800);
}

function endVcnv() { clearAllTimers(); AUDIO.stopAll(); clearMedia(); later(() => showResults(), 300); }

// ============================================================
// TĂNG TỐC
// ============================================================
function ttPoints(sec) {
  if (sec == null) return 10;
  if (sec < 5) return 40;
  if (sec < 10) return 30;
  if (sec < 15) return 20;
  return 10;
}

function startTangToc() { STATE.currentIndex = 0; showTtQuestion(); }

function showTtQuestion() {
  if (STATE.currentIndex >= STATE.questions.length) { endTangToc(); return; }
  const q = STATE.questions[STATE.currentIndex];
  clearAllTimers(); clearMedia(); AUDIO.stopAll();
  STATE.tt = { phase: 'opening', savedAnswer: null, savedAt: null, t0: 0, audioDone: false, videoDone: false };
  updateQCounter(STATE.currentIndex + 1, STATE.questions.length);

  const rp = document.getElementById('reveal-panel'); rp.className = 'reveal-panel hidden'; rp.innerHTML = '';
  document.getElementById('feedback-bar').className = 'feedback-bar hidden';
  const savedEl = document.getElementById('saved-answer-indicator'); savedEl.className = 'saved-answer-indicator hidden'; savedEl.textContent = '';
  document.getElementById('question-meta').innerHTML =
    '<span class="phase-badge reading" id="phase-badge">Chuẩn bị</span><span class="points-badge p20">Tối đa +40 điểm</span>';

  const el = document.getElementById('question-text');
  el.classList.remove('entering', 'star-msg'); void el.offsetWidth;
  el.textContent = q.text || ''; el.classList.add('entering');

  // Khoá ô trả lời cho đến khi hết âm thanh mở câu hỏi
  const input = document.getElementById('answer-input');
  input.value = ''; input.disabled = true; input.placeholder = 'Chờ hết âm thanh mở câu hỏi...';
  const d = document.getElementById('timer-display'); d.textContent = '…'; d.className = 'game-timer-display';
  document.getElementById('timeline-fill').style.width = '100%';

  const openingAudio = (afterAudio) => playUntilEnd(AUDIO.mocauhoiTT, afterAudio, 2500);

  if (q.media && q.mediaType === 'video') {
    // 1) Tải xong toàn bộ video  2) phát nhạc mở câu hỏi (video hiện sẵn, chưa chạy)
    // 3) hết nhạc: video tự phát + mở ô nhập; thời lượng video chính là thời gian trả lời
    STATE.tt.phase = 'loading';
    const badge0 = document.getElementById('phase-badge'); if (badge0) badge0.textContent = 'Đang tải video';
    d.textContent = '…';
    input.placeholder = 'Đang tải video...';
    const vctrl = mountVideo(q.media, {
      muted: true,
      onReady: () => {
        STATE.tt.phase = 'opening';
        const b = document.getElementById('phase-badge'); if (b) b.textContent = 'Chuẩn bị';
        d.textContent = '…'; input.placeholder = 'Chờ hết âm thanh mở câu hỏi...';
        openingAudio(() => ttStartVideoRound(q, vctrl));
      },
      onEnded: () => { if (STATE.tt.phase === 'answering' && STATE.tt.videoMode) ttFinish(q); },
      onFail: () => {            // không tải được video: quay về cách tính giờ bằng âm thanh nhập câu hỏi
        STATE.tt.phase = 'opening';
        const b = document.getElementById('phase-badge'); if (b) b.textContent = 'Chuẩn bị';
        d.textContent = '…'; input.placeholder = 'Chờ hết âm thanh mở câu hỏi...';
        openingAudio(() => ttStartInput(q));
      }
    });
    return;
  }
  if (q.media) mountImage(q.media);
  openingAudio(() => ttStartInput(q));       // hình ảnh: hết âm thanh là mở ô trả lời
}

// Câu video: video tự phát, người chơi nhập trong lúc video chạy, hết video = hết giờ
function ttStartVideoRound(q, vctrl) {
  if (STATE.tt.phase !== 'opening') return;
  STATE.tt.phase = 'answering'; STATE.tt.videoMode = true;
  const input = document.getElementById('answer-input');
  input.disabled = false; input.placeholder = 'Nhập đáp án rồi bấm Enter (Enter cuối cùng được tính giờ)'; input.focus();
  const badge = document.getElementById('phase-badge');
  if (badge) { badge.className = 'phase-badge answering'; badge.textContent = 'Xem video & trả lời'; }
  STATE.tt.t0 = performance.now();
  vctrl.play();
  const v = vctrl.el;
  const tick = () => {
    const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : CONFIG.GAME.TANG_TOC_FALLBACK_SECONDS;
    updateTimerUI(Math.max(0, Math.ceil(dur - v.currentTime)), Math.ceil(dur));
  };
  tick(); clearPhaseTimer();
  STATE.phaseTimer = setInterval(tick, 200);
}

function ttStartInput(q) {
  if (STATE.tt.phase !== 'opening') return;
  STATE.tt.phase = 'answering';
  STATE.tt.t0 = performance.now();                 // mốc 0s để tính giờ Enter cuối cùng
  const input = document.getElementById('answer-input');
  input.disabled = false; input.placeholder = 'Nhập đáp án rồi bấm Enter (Enter cuối cùng được tính giờ)'; input.focus();
  const badge = document.getElementById('phase-badge');
  if (badge) { badge.className = 'phase-badge answering'; badge.textContent = 'Trả lời'; }

  const fallback = CONFIG.GAME.TANG_TOC_FALLBACK_SECONDS;
  const totalSec = () => (isFinite(AUDIO.nhapcauhoiTT && AUDIO.nhapcauhoiTT.duration) && AUDIO.nhapcauhoiTT.duration > 0)
    ? AUDIO.nhapcauhoiTT.duration : fallback;
  const tick = () => {
    const left = Math.max(0, Math.ceil(totalSec() - (performance.now() - STATE.tt.t0) / 1000));
    updateTimerUI(left, Math.ceil(totalSec()));
  };
  tick(); clearPhaseTimer();
  STATE.phaseTimer = setInterval(tick, 200);

  // Âm thanh nhập câu hỏi chính là khung thời gian trả lời; hết âm thanh = hết giờ
  playUntilEnd(AUDIO.nhapcauhoiTT, () => ttFinish(q), fallback * 1000);
}

function submitTtAnswerNow() {
  if (STATE.tt.phase !== 'answering') return;
  const input = document.getElementById('answer-input');
  if (input.disabled) return;
  const val = input.value.trim();
  const at = (performance.now() - STATE.tt.t0) / 1000;
  STATE.tt.savedAnswer = val; STATE.tt.savedAt = at;   // Enter lần cuối sẽ ghi đè lần trước
  const savedEl = document.getElementById('saved-answer-indicator');
  savedEl.className = 'saved-answer-indicator';
  savedEl.textContent = val === ''
    ? 'Đã ghi nhận: (để trống) — vẫn có thể nhập lại'
    : `Đã ghi nhận: "${val}" lúc ${at.toFixed(2)}s — vẫn có thể nhập lại`;
  input.classList.remove('flash-saved'); void input.offsetWidth; input.classList.add('flash-saved');
  setTimeout(() => input.classList.remove('flash-saved'), 300);
}

function ttFinish(q) {
  if (STATE.tt.phase !== 'answering') return;
  STATE.tt.phase = 'reveal';
  clearPhaseTimer(); AUDIO.stopAll();
  const input = document.getElementById('answer-input');
  input.disabled = true;
  const savedEl = document.getElementById('saved-answer-indicator'); savedEl.className = 'saved-answer-indicator hidden';

  const elapsed = (performance.now() - STATE.tt.t0) / 1000;
  let userAnswer, time;
  if (STATE.tt.savedAnswer !== null) { userAnswer = STATE.tt.savedAnswer; time = STATE.tt.savedAt; }
  else { userAnswer = input.value.trim(); time = elapsed; }       // chưa bấm Enter lần nào: tính tới lúc hết giờ

  const rp = document.getElementById('reveal-panel');
  rp.className = 'reveal-panel';
  rp.innerHTML = '<div class="reveal-wait">Đang chấm điểm...</div>';
  const badge = document.getElementById('phase-badge'); if (badge) { badge.className = 'phase-badge star'; badge.textContent = 'Kết quả'; }

  const entry = { question: q.question, userAnswer, correctAnswer: q.answer, correct: null, time };
  gradeAnswerAsync(entry, (correct) => {
    entry.correct = correct;
    const pts = correct ? ttPoints(time) : 0;
    STATE.answers.push(entry);
    AUDIO.playSFX(correct);
    if (correct) { STATE.score += pts; updateScoreUI(true); }
    rp.innerHTML = `
      <div class="reveal-row"><span>Đáp án của bạn</span><b>${userAnswer ? escapeHTML(userAnswer) : '(bỏ trống)'}</b></div>
      <div class="reveal-row"><span>Thời gian trả lời (Enter cuối cùng)</span><b>${userAnswer ? time.toFixed(2) + ' giây' : '—'}</b></div>
      <div class="reveal-row"><span>Đáp án chương trình</span><b>${escapeHTML(q.answer)}</b></div>
      <div class="reveal-result ${correct ? 'correct' : 'wrong'}">${correct ? `Chính xác! +${pts} điểm` : 'Chưa đúng — +0 điểm'}</div>`;
    later(() => { STATE.currentIndex++; showTtQuestion(); }, 5000);
  });
}

function endTangToc() { clearAllTimers(); AUDIO.stopAll(); clearMedia(); later(() => showResults(), 300); }

// ============================================================
// GRADING (wrapper async -> callback, để không đổi phần gọi cũ)
// ============================================================
function gradeAnswerAsync(entry, callback) {
  if (!entry.userAnswer || entry.userAnswer === '') { entry.correct = false; callback(false); return; }
  verifyAnswer({ question: entry.question, userAnswer: entry.userAnswer, correctAnswer: entry.correctAnswer })
    .then(r => { entry.correct = r.correct; callback(r.correct); })
    .catch(() => { entry.correct = false; callback(false); });
}

// ============================================================
// UI HELPERS
// ============================================================
function showQuestion(q) {
  const el = document.getElementById('question-text');
  el.classList.remove('entering', 'star-msg'); void el.offsetWidth;
  el.textContent = q.question; el.classList.add('entering');
}

function updateTimerUI(current, total) {
  const display = document.getElementById('timer-display');
  const fill    = document.getElementById('timeline-fill');
  display.textContent = current;
  fill.style.width = `${Math.max(0, (current / total) * 100)}%`;
  display.parentNode.style.setProperty('--p', Math.max(0, Math.min(1, current / total)));
  display.className = 'game-timer-display';
  if (current <= 10) display.classList.add('danger');
  else if (current <= 20) display.classList.add('warning');
}

function updateScoreUI(isCorrect) {
  const el = document.getElementById('score-display');
  el.textContent = STATE.score;
  el.className = 'score-number ' + (isCorrect ? 'bump' : 'wrong');
  setTimeout(() => { el.textContent = STATE.score; el.className = 'score-number'; }, 400);
}

function updateQCounter(current, total) {
  document.getElementById('q-counter').textContent = `Câu ${current}/${total}`;
}

function showFeedback(type, msg) {
  const el = document.getElementById('feedback-bar');
  el.className = 'feedback-bar ' + type; el.textContent = msg;
}

let _quickFeedbackTimeout;
function flashQuickFeedback(isCorrect, userAnswer) {
  if (userAnswer === '') { showFeedback('wrong', '⏭ Bỏ qua'); }
  else showFeedback(isCorrect ? 'correct' : 'wrong', isCorrect ? 'Chính xác!' : 'Chưa đúng');

  const input = document.getElementById('answer-input');
  if (input) {
    input.classList.remove('flash-correct', 'flash-wrong');
    void input.offsetWidth;
    input.classList.add(isCorrect ? 'flash-correct' : 'flash-wrong');
    setTimeout(() => input.classList.remove('flash-correct', 'flash-wrong'), 350);
  }

  clearTimeout(_quickFeedbackTimeout);
  _quickFeedbackTimeout = setTimeout(() => {
    document.getElementById('feedback-bar').className = 'feedback-bar hidden';
  }, 900);
}

// ============================================================
// STAR HOPE
// ============================================================
function toggleStarHope() {
  if (STATE.starHopeUsed) { showToast('Ngôi sao hy vọng chỉ dùng được 1 lần mỗi trận!'); return; }
  // Ngôi sao hy vọng chỉ được BẬT, một khi đã bật thì không thể tắt lại.
  if (STATE.starHope) { showToast('Ngôi sao hy vọng đã bật rồi, không thể tắt!'); return; }
  if (STATE.vedich.phase !== 'star_intro') { showToast('Chỉ bật được trong lúc hiện thông báo ngôi sao!'); return; }
  STATE.starHope = true;
  AUDIO.playStarHope(); showToast('Ngôi sao hy vọng đã bật! Không thể tắt lại.');
  updateStarBtn();
}

function updateStarBtn() {
  const btn = document.getElementById('star-hope-btn'); if (!btn) return;
  if (STATE.starHopeUsed) {
    btn.classList.remove('active'); btn.classList.add('used');
    btn.innerHTML = '<span class="star-hope-icon">' + IC('star') + '</span>Đã sử dụng'; return;
  }
  if (STATE.starHope) {
    btn.classList.add('active'); btn.classList.remove('used');
    btn.innerHTML = '<span class="star-hope-icon">' + IC('star') + '</span>Ngôi sao <strong>BẬT</strong>';
  } else {
    btn.classList.remove('active', 'used');
    btn.innerHTML = '<span class="star-hope-icon">' + IC('star') + '</span>Ngôi sao hy vọng';
  }
}

// ============================================================
// GEMINI REGRADE (modal cờ ⚑ trong bảng kết quả)
// ============================================================
function requestGeminiRegrade(question, userAnswer) {
  const modal = document.getElementById('gemini-modal');
  const emojiEl = document.getElementById('gemini-modal-emoji');
  const titleEl = document.getElementById('gemini-modal-title');
  const verdictEl = document.getElementById('gemini-modal-verdict');
  const explEl = document.getElementById('gemini-modal-explanation');

  emojiEl.textContent = '…';
  titleEl.textContent = 'Đang gọi Gemini...';
  verdictEl.textContent = 'Vui lòng chờ giây lát';
  explEl.textContent = '';
  modal.classList.add('show');

  geminiRegradeOnly(question, userAnswer).then(result => {
    if (result && result.success) {
      const data = result.data;
      emojiEl.textContent = data.correct ? '✓' : '✕';
      titleEl.textContent = data.correct ? 'CHÍNH XÁC' : 'CHƯA CHÍNH XÁC';
      verdictEl.innerHTML = `<strong>Kết luận:</strong> ${data.verdict}`;
      explEl.innerHTML = `<strong>Giải thích:</strong><br>${escapeHTML(data.explanation)}`;
    } else {
      emojiEl.textContent = '!';
      titleEl.textContent = 'Lỗi';
      verdictEl.textContent = 'Không thể liên hệ Gemini';
      explEl.textContent = (result && result.error) || 'Vui lòng thử lại sau.';
    }
  }).catch(err => {
    emojiEl.textContent = '!';
    titleEl.textContent = 'Lỗi hệ thống';
    verdictEl.textContent = 'Gọi Gemini thất bại';
    explEl.textContent = String(err);
  });
}

function closeGeminiModal() {
  document.getElementById('gemini-modal').classList.remove('show');
}

// ============================================================
// RESULTS
// ============================================================
function showResults() {
  clearAllTimers(); AUDIO.stopAll();
  showFeedback('info', 'Đang chấm lại...');

  // VCNV đã chấm cục bộ (không dùng AI) nên không chấm lại bằng Gemini
  const baseRegrade = STATE.mode === 'vcnv' ? Promise.resolve(STATE.answers) : regradeAnswers(STATE.answers, STATE.questions);
  // Nút "Bỏ qua chấm lại": hiện kết quả ngay, chấm bằng so khớp cục bộ, không đợi AI
  let skipped = false;
  const skipP = new Promise(res => { window._skipRegrade = () => { skipped = true; res(regradeLocal(STATE.answers, STATE.questions)); }; });
  if (STATE.mode !== 'vcnv') {
    const fb = document.getElementById('feedback-bar');
    if (fb) { fb.className = 'feedback-bar info'; fb.innerHTML = 'Đang chấm lại... <button type="button" class="skip-regrade-btn" onclick="window._skipRegrade && window._skipRegrade()">Bỏ qua chấm lại</button>'; }
  }
  const regrade = Promise.race([baseRegrade, skipP]);
  regrade.then(regradedAnswers => {
    window._skipRegrade = null;
    STATE.answers = regradedAnswers;
    let newScore = 0;
    for (const a of STATE.answers) {
      if (a.correct) {
        if (STATE.mode === 'khoi_dong' || STATE.mode === 'xuat_phat') { newScore += 10; }
        else if (STATE.mode === 'vcnv') { newScore += CONFIG.GAME.VCNV_POINTS; }
        else if (STATE.mode === 'tang_toc') { newScore += ttPoints(a.time); }
        else { let pts = a.points || 10; if (a.usedStar) pts *= 2; newScore += pts; }
      } else if (STATE.mode === 've_dich' && a.usedStar) {
        // Dùng ngôi sao hy vọng mà trả lời sai -> bị trừ điểm; điểm cuối có thể âm.
        newScore -= (a.points || 10);
      }
    }
    STATE.score = newScore;
    // Thống kê hồ sơ: mỗi lượt chỉ ghi nhận 1 lần
    if (!STATE.custom && STATE._statsRun !== STATE.runId) { STATE._statsRun = STATE.runId; try { NB.saveRound(STATE.mode, STATE.answers, STATE.questions); } catch (e) {} try { STATS.recordRound(STATE.mode, STATE.answers); } catch (e) {} try { DASH.record(STATE.mode, STATE.answers, STATE.score); } catch (e) {} try { RESLOG.recordRound(STATE.mode, STATE.answers); } catch (e) {} try { REPLAY.record(STATE.mode, STATE.answers); } catch (e) {} if (STATE.mode === 'khoi_dong' || STATE.mode === 've_dich') { try { ADAPT.update(STATE.answers, STATE.questions); } catch (e) {} } }
    // Xuất Phát (ĐĐVQ) chưa có bảng xếp hạng trên Worker nên chưa gửi điểm
    if (!STATE.custom && STATE.mode !== 'xuat_phat' && typeof AUTH !== 'undefined' && typeof AUTH.submitScore === 'function') AUTH.submitScore(STATE.mode, STATE.score);
    displayResults();
  }).catch(() => displayResults());
}

function displayResults() {
  const correct = STATE.answers.filter(a => a.correct === true).length;
  const wrong   = STATE.answers.filter(a => a.correct === false && a.userAnswer && a.userAnswer !== '').length;

  const screen = document.getElementById('result-screen');
  screen.innerHTML = `<div class="result-wrap">
    <div class="result-top">
      <div class="score-hero">
        <div class="mode-name">${escapeHTML(modeLabel(STATE.mode))}</div>
        <div class="big">${STATE.score}<small>điểm</small></div>
        <div class="result-pills"><span class="y">${correct} câu đúng</span><span>${wrong} câu sai</span><span>${STATE.answers.length} câu</span></div>
      </div>
      <div class="card next-card">
        <b style="color:var(--accent)">Lượt tiếp theo</b>
        <p>Xem lại đáp án bên dưới. Bấm ⚑ nếu muốn AI chấm lại một câu.</p>
        <div class="result-actions">
          <button class="btn btn-primary" onclick="restartGame()">▶ Chơi lượt mới</button>
          <button class="btn" onclick="goHome()">Về luyện tập</button>
          <button class="btn btn-research" onclick="openResearch()">Nghiên cứu nhanh</button>
          ${STATE.custom ? `<button class="btn" onclick="NB.back('${STATE.custom.fromNb || ''}')">Về sổ nghiên cứu</button>` : `<button class="btn" onclick="NB.fromRound()">Mở trong Sổ nghiên cứu</button>`}
        </div>
      </div>
    </div>
    <div class="card review">
      <div class="review-head"><h2>Xem lại câu hỏi</h2><div class="legend"><span><i></i>Đúng</span><span><i class="no"></i>Sai</span></div></div>
      <table class="ans-table">
        <thead><tr><th>#</th><th>Câu hỏi</th><th>Bạn trả lời</th><th>Đáp án</th><th></th></tr></thead>
        <tbody id="ans-tbody"></tbody>
      </table>
    </div>
  </div>`;

  const tbody = document.getElementById('ans-tbody');
  STATE.answers.forEach((a, i) => {
    const isCorrect = a.correct === true;
    const isSkipped = !a.userAnswer || a.userAnswer.trim() === '';
    const chipClass = isSkipped ? 'skipped' : (isCorrect ? 'correct' : 'wrong-ans');
    const chipText  = isSkipped ? 'Bỏ qua' : escapeHTML(a.userAnswer);

    let ptsHtml = '';
    if (STATE.mode === 've_dich') {
      const pc = a.points === 10 ? 'p10' : (a.points === 20 ? 'p20' : 'p30');
      ptsHtml = `<span class="pts-chip ${pc}">${a.points}đ${a.usedStar ? ' ' : ''}</span>`;
    } else if (STATE.mode === 'tang_toc') {
      ptsHtml = `<span class="pts-chip p20">${a.correct ? '+' + ttPoints(a.time) + 'đ' : '0đ'}${a.time != null ? ' · ' + a.time.toFixed(2) + 's' : ''}</span>`;
    }
    let explanationHtml = '';
    if (!isCorrect && !isSkipped && a.explanation) {
      explanationHtml = `<div class="explain">${escapeHTML(a.explanation)}</div>`;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="td-num"><span class="q-num">${i+1}</span></td>
      <td class="td-question">${escapeHTML(a.question)}${ptsHtml}</td>
      <td class="td-player"><span class="player-chip ${chipClass}">${chipText}</span></td>
      <td class="td-answer">${escapeHTML(a.correctAnswer)}${explanationHtml}</td>
      <td class="td-actions">
        <button class="action-icon flag" data-q="${encodeURIComponent(a.question)}" data-a="${encodeURIComponent(a.userAnswer)}">⚑</button>
      </td>
    `;
    if (isCorrect) tr.className = 'ok';
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('.action-icon.flag').forEach(btn => {
    btn.addEventListener('click', () => {
      requestGeminiRegrade(decodeURIComponent(btn.dataset.q), decodeURIComponent(btn.dataset.a));
    });
  });

  showScreen('result-screen');
  screen.scrollTop = 0;
}

function restartGame() { startGame(STATE.mode, STATE.custom || STATE.source); }

// ============================================================
// TIMERS
// ============================================================
function clearAllTimers() {
  STATE.timeouts.forEach(id => clearTimeout(id)); STATE.timeouts = [];
  if (STATE.timerInterval) { clearInterval(STATE.timerInterval); STATE.timerInterval = null; }
  clearPhaseTimer();
}
function clearPhaseTimer() {
  if (STATE.phaseTimer) { clearInterval(STATE.phaseTimer); STATE.phaseTimer = null; }
}

// ============================================================
// UTIL
// ============================================================
function escapeHTML(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ============================================================
// NGHIÊN CỨU (biến bộ câu hỏi vừa làm thành kho kiến thức)
// ============================================================
// ============================================================
// NGHIÊN CỨU (Gemini viết ra một "cheat sheet" kiến thức dạng Markdown,
// trình duyệt render trực tiếp — tối giản, chữ to, tối ưu cho điện thoại)
// ============================================================
const RESEARCH = { raw: null, hash: null };

function hashQuizContent(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return 'q' + Math.abs(h).toString(36);
}
function getResearchCacheKey() {
  const content = STATE.mode + '|' + STATE.answers.map(a => (a.question || '') + '::' + (a.correctAnswer || '')).join('||');
  return 'olympia_research_md_' + hashQuizContent(content);
}

function openResearch() {
  if (!STATE.answers || STATE.answers.length === 0) { showToast('Chưa có dữ liệu để nghiên cứu'); return; }
  showScreen('research-screen');
  const key = getResearchCacheKey();
  RESEARCH.hash = key;
  let cached = null;
  try { cached = localStorage.getItem(key); } catch (e) {}
  if (cached) { RESEARCH.raw = cached; renderResearch(); }
  else fetchResearch();
}

function renderResearchLoading() {
  document.getElementById('research-screen').innerHTML = `
    <div class="research-loading">
      <div class="spinner"></div>
      <div class="research-loading-text">Gemini đang xây dựng kho kiến thức từ bộ câu hỏi...</div>
      <button class="btn btn-outline" onclick="showScreen('result-screen')">Hủy</button>
    </div>`;
}
function renderResearchError(msg) {
  document.getElementById('research-screen').innerHTML = `
    <div class="research-loading">
      <div style="font-size:40px;"></div>
      <div class="research-loading-text">Không thể tạo bản nghiên cứu.<br><span style="font-size:13px;color:var(--text-muted)">${escapeHTML(msg || '')}</span></div>
      <div style="display:flex;gap:10px;">
        <button class="btn btn-primary" onclick="fetchResearch()">Thử lại</button>
        <button class="btn btn-outline" onclick="showScreen('result-screen')">Quay lại kết quả</button>
      </div>
    </div>`;
}

function buildResearchPrompt(mode, answers) {
  const qaList = answers.map((a, i) =>
    `${i + 1}. Câu hỏi: ${a.question}\nĐáp án đúng: ${a.correctAnswer}\nThí sinh trả lời: ${a.userAnswer || '(bỏ qua)'}\nKết quả: ${a.correct ? 'Đúng' : 'Sai'}`
  ).join('\n\n');

  return `Bạn là một chuyên gia xây dựng kho kiến thức dành cho thí sinh Đường Lên Đỉnh Olympia.

NHIỆM VỤ
Phân tích TOÀN BỘ bộ câu hỏi + đáp án được cung cấp và biến chúng thành một hệ thống kiến thức ngắn gọn, có tính liên kết, ưu tiên từ khóa và khả năng ghi nhớ.

Mục tiêu không phải chỉ giải thích "vì sao đáp án đúng", mà là:

CÂU HỎI
→ ĐÁP ÁN / KIẾN THỨC TRUNG TÂM
→ KIẾN THỨC LIÊN QUAN TRỰC TIẾP
→ CÁC TỪ KHÓA XOAY QUANH
→ MỐI LIÊN HỆ GIỮA CÁC KIẾN THỨC

Hãy coi mỗi đáp án là một "hạt nhân kiến thức". Từ hạt nhân đó, tìm ra những thông tin quan trọng có liên quan trực tiếp và đáng ghi nhớ.

==================================================
1. NGUYÊN TẮC QUAN TRỌNG NHẤT
==================================================
KHÔNG phân tích từng câu một cách rời rạc.
KHÔNG chỉ lặp lại đáp án.
KHÔNG viết thành bài giải dài.
KHÔNG biến kết quả thành một bài văn.
Thay vào đó, hãy tổng hợp toàn bộ bộ câu hỏi thành các CỤM KIẾN THỨC.

==================================================
2. MỨC ĐỘ MỞ RỘNG
==================================================
Với mỗi kiến thức trung tâm, chỉ mở rộng những thông tin:
- Liên quan trực tiếp
- Có giá trị ghi nhớ
- Có khả năng trở thành câu hỏi Olympia khác
- Giúp hiểu rõ hơn kiến thức trung tâm
- Có thể kết nối với một câu hỏi khác trong cùng bộ đề
KHÔNG mở rộng quá xa sang những kiến thức không cần thiết.
Nếu một kiến thức không giúp ích đáng kể cho việc ghi nhớ hoặc trả lời câu hỏi khác → bỏ qua.

==================================================
3. ƯU TIÊN KEYWORD
==================================================
Ưu tiên tuyệt đối cách trình bày dạng: từ khóa, bullet point, mốc thời gian, tên riêng, con số, quan hệ "A → B", timeline, cụm kiến thức.
Hạn chế tối đa câu văn dài.

==================================================
4. CÁC LOẠI KIẾN THỨC CẦN PHÁT HIỆN
==================================================
Khi phân tích câu hỏi, hãy chủ động tìm: nhân vật (tên, vai trò, thời kỳ, sự kiện gắn liền); địa danh (quốc gia, thành phố, vùng, sông, núi, biển, đảo, thủ đô, địa điểm lịch sử); thời gian (năm, ngày/tháng, thế kỷ, giai đoạn, trình tự sự kiện); sự kiện (tên, thời gian, địa điểm, nhân vật, kết quả, ý nghĩa nếu thực sự cần thiết); văn học (tác giả, tác phẩm, nhân vật, thể loại, thời kỳ, câu thơ/câu văn nổi bật, thành ngữ, tục ngữ, điển tích/điển cố); địa lý (quốc gia, thủ đô, vị trí, địa hình, sông ngòi, biển đảo, khí hậu, đặc điểm nổi bật); KTPL/xã hội (khái niệm, thuật ngữ, quyền, nghĩa vụ, pháp luật, kinh tế, tổ chức); khoa học (khái niệm, công thức, định luật, hiện tượng, phát minh, nhà khoa học, đơn vị, số liệu); văn hóa - nghệ thuật (tác phẩm, nghệ sĩ, trường phái, quốc gia, giải thưởng, sự kiện).

==================================================
5. KIẾN THỨC LIÊN NGÀNH
==================================================
Nếu một đáp án có thể liên kết với kiến thức thuộc lĩnh vực khác, hãy chỉ ra mối liên hệ đó. Chỉ đưa những liên hệ thực sự hữu ích.

==================================================
6. GỘP KIẾN THỨC TRÙNG LẶP
==================================================
Nếu nhiều câu hỏi cùng đề cập đến một nhân vật, sự kiện, địa danh hoặc chủ đề: KHÔNG lặp lại nhiều lần. Hãy gộp chúng thành một "CỤM KIẾN THỨC" duy nhất.

==================================================
7. PHÂN LOẠI ĐỘ QUAN TRỌNG
==================================================
Có thể đánh dấu mỗi kiến thức: CỐT LÕI (trực tiếp từ đáp án hoặc khả năng xuất hiện lại cao), QUAN TRỌNG (liên quan trực tiếp và đáng nhớ), • BỔ SUNG (mở rộng nhưng không thiết yếu). Ưu tiên hiển thị trước.

==================================================
8. CÂU THƠ / CÂU VĂN
==================================================
Nếu câu hỏi liên quan đến văn học, thơ ca hoặc thành ngữ: ưu tiên cung cấp tác giả, tác phẩm, nhân vật, thể loại, và một câu thơ/câu văn đáng nhớ nếu chắc chắn có trong dữ liệu. KHÔNG tự bịa hoặc tự tái tạo câu thơ/câu văn.

==================================================
9. ĐỘ DÀI
==================================================
Ưu tiên NGẮN GỌN. Mỗi keyword: 1 dòng tiêu đề, khoảng 2-7 bullet, mỗi bullet càng ngắn càng tốt, ưu tiên từ khóa hơn câu hoàn chỉnh. Nếu có quá nhiều kiến thức, hãy ƯU TIÊN chất lượng hơn số lượng.

==================================================
10. ĐỘ TIN CẬY
==================================================
CHỈ sử dụng thông tin có trong câu hỏi, có trong đáp án, suy ra trực tiếp và chắc chắn từ chúng, hoặc kiến thức nền tảng chắc chắn để giải thích mối liên hệ trực tiếp. KHÔNG được bịa. Đặc biệt cẩn trọng với ngày tháng, số liệu, tên người, tên địa danh, câu thơ, câu văn, trích dẫn, thành tích, giải thưởng, thông tin lịch sử. Nếu không chắc chắn → bỏ qua thông tin đó, KHÔNG đoán.

==================================================
11. CẤU TRÚC OUTPUT — BẮT BUỘC TUÂN THỦ CHÍNH XÁC ĐỊNH DẠNG MARKDOWN SAU
==================================================
# KHO KIẾN THỨC

## TỪ KHÓA CỐT LÕI
- Keyword 1
- Keyword 2
- Keyword 3

## CỤM KIẾN THỨC

### [Keyword / Chủ đề]
- Thông tin 1
- Thông tin 2
- Thông tin 3

Liên quan:
A → B → C

---

### [Keyword / Chủ đề]
- Thông tin 1
- Thông tin 2

Liên quan:
A → B → C

## MỐC THỜI GIAN
- 1945 → ...
- 1954 → ...

## NHÂN VẬT
- Tên → vai trò → sự kiện/tác phẩm

## ĐỊA DANH
- Địa danh → quốc gia/vùng → đặc điểm

## VĂN HỌC
- Tác giả → tác phẩm → thể loại

## LIÊN KẾT KIẾN THỨC
A
→ B
→ C
→ D

## 10 ĐIỀU CẦN NHỚ NHẤT
- Điều 1
- Điều 2
- ...

Chỉ tạo những mục (##) thực sự có dữ liệu liên quan — bỏ qua hoàn toàn mục nào không có gì để viết, đừng để trống.

==================================================
12. NGUYÊN TẮC CUỐI CÙNG
==================================================
Hãy luôn tự hỏi: "Nếu người học chỉ có 5 phút để xem lại bộ câu hỏi này, đâu là những kiến thức quan trọng nhất họ nên nhớ?" Kết quả phải giống một "CHEAT SHEET KIẾN THỨC OLYMPIA" chứ không phải một bài giải. Ưu tiên: ít chữ + nhiều keyword + thông tin chính xác + liên kết thông minh + dễ quét mắt + dễ ghi nhớ + có thể dùng để trả lời câu hỏi khác.

BỘ CÂU HỎI (${answers.length} câu, chế độ ${modeLabel(mode)}):

${qaList}

Hãy trình bày kết quả CHÍNH XÁC theo cấu trúc Markdown ở mục 11 phía trên, bắt đầu bằng "# KHO KIẾN THỨC". Chỉ trả về đúng nội dung markdown đó, không thêm lời dẫn, không thêm giải thích, không bọc trong dấu backtick.`;
}

async function fetchResearch() {
  renderResearchLoading();
  try {
    const prompt = buildResearchPrompt(STATE.mode, STATE.answers);
    let text = await callGemini(prompt, 8192, 0.4);
    text = text.replace(/```markdown\s*/gi, '').replace(/```\s*/g, '').trim();
    if (!text) throw new Error('Gemini không trả về nội dung');
    RESEARCH.raw = text;
    try { localStorage.setItem(RESEARCH.hash, text); } catch (e) {}
    renderResearch();
  } catch (e) {
    renderResearchError(String((e && e.message) || e));
  }
}

// -------------------- Parse Markdown "cheat sheet" thành HTML --------------------
function slugifyHeading(s) {
  return String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'muc';
}
function stripHeadingMarks(raw) { return raw.replace(/^#+\s*/, '').trim(); }

function parseResearchMarkdown(md) {
  md = NOEMOJI(md);
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let navItems = [];
  let sectionOpen = false, cardOpen = false, listOpen = false, listMode = 'ul';

  function closeList() {
    if (!listOpen) return;
    html += listMode === 'chips' ? '</div>' : (listMode === 'ol' ? '</ol>' : '</ul>');
    listOpen = false;
  }
  function openList(mode) {
    if (listOpen && listMode === mode) return;
    closeList();
    html += mode === 'chips' ? '<div class="keyword-list">' : (mode === 'ol' ? '<ol class="rs-top10">' : '<ul class="research-bullets">');
    listOpen = true; listMode = mode;
  }
  function closeCard() { closeList(); if (cardOpen) { html += '</div>'; cardOpen = false; } }
  function closeSection() { closeCard(); if (sectionOpen) { html += '</section>'; sectionOpen = false; } }

  let currentListMode = 'ul';

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) continue;

    if (/^#\s+/.test(t)) continue; // tiêu đề tổng, đã có topbar riêng nên bỏ qua

    if (/^##\s+/.test(t)) {
      closeSection();
      const label = stripHeadingMarks(t);
      const id = 'rs-' + slugifyHeading(label);
      const lower = label.toLowerCase();
      currentListMode = /từ khóa/.test(lower) ? 'chips' : (/10 điều|cần nhớ nhất/.test(lower) ? 'ol' : 'ul');
      navItems.push({ id, label });
      html += `<section class="research-section" id="${id}"><div class="research-section-head"><h2>${escapeHTML(label)}</h2><button class="icon-btn" onclick="copyResearchSection('${id}','${escapeHTML(label)}')">⧉</button></div>`;
      sectionOpen = true;
      continue;
    }

    if (/^###\s+/.test(t)) {
      closeCard();
      const label = stripHeadingMarks(t);
      html += `<div class="research-card"><h3>${escapeHTML(label)}</h3>`;
      cardOpen = true;
      continue;
    }

    if (/^-{3,}$/.test(t)) { closeCard(); continue; }

    if (/^[-*]\s+/.test(t)) {
      const item = t.replace(/^[-*]\s+/, '').trim();
      openList(currentListMode);
      if (currentListMode === 'chips') {
        html += `<span class="keyword-chip" data-search="${escapeHTML(item.toLowerCase())}" data-keyword="${escapeHTML(item)}" onclick="researchDeepDive(this.dataset.keyword)">${escapeHTML(item)}</span>`;
      } else {
        html += `<li data-search="${escapeHTML(item.toLowerCase())}">${escapeHTML(item)}</li>`;
      }
      continue;
    }

    // chuỗi liên kết dạng "A → B → C" trên 1 dòng, hoặc dòng trơn + các dòng "→ B" kế tiếp
    const isInlineChain = t.includes('→');
    const nextIsArrow = i + 1 < lines.length && /^→/.test(lines[i + 1].trim());
    if (isInlineChain || nextIsArrow) {
      closeList();
      const segments = isInlineChain ? t.split('→').map(s => s.trim()).filter(Boolean) : [t];
      let j = i + 1;
      while (j < lines.length && /^→/.test(lines[j].trim())) {
        segments.push(lines[j].trim().replace(/^→\s*/, ''));
        j++;
      }
      html += `<div class="connection-chain" data-search="${escapeHTML(segments.join(' ').toLowerCase())}">${segments.map(s => escapeHTML(s)).join(' <span class="chain-arrow">→</span> ')}</div>`;
      i = j - 1;
      continue;
    }

    // đoạn văn thường (vd nhãn "Liên quan:")
    closeList();
    html += `<p class="rs-para" data-search="${escapeHTML(t.toLowerCase())}">${escapeHTML(t)}</p>`;
  }
  closeSection();
  return { html, navItems };
}

function renderResearch() {
  const { html, navItems } = parseResearchMarkdown(RESEARCH.raw || '');
  const screen = document.getElementById('research-screen');
  screen.innerHTML = `
    <div class="research-topbar">
      <button class="btn btn-outline btn-sm" onclick="showScreen('result-screen')">← Kết quả</button>
      <div class="research-title">Nghiên cứu</div>
      <button class="icon-btn research-search-toggle" onclick="toggleResearchSearch()" title="Tìm kiếm"></button>
    </div>
    <div class="research-search-bar hidden" id="research-search-bar">
      <input type="text" id="research-search" class="research-search" placeholder="Tìm từ khóa, nhân vật, mốc thời gian..." oninput="filterResearch()">
    </div>
    ${navItems.length ? `<div class="research-quicknav">${navItems.map(n => `<a href="#${n.id}" class="research-nav-pill">${escapeHTML(n.label)}</a>`).join('')}</div>` : ''}
    <div class="research-main" id="research-main">
      ${html || '<p class="rs-para">Không có dữ liệu để hiển thị.</p>'}
      <div class="research-footer-note">Nội dung do AI tạo ra dựa trên bộ câu hỏi vừa làm — nên đối chiếu lại với nguồn chính thức trước khi ghi nhớ tuyệt đối.</div>
    </div>`;
}

function toggleResearchSearch() {
  const bar = document.getElementById('research-search-bar');
  bar.classList.toggle('hidden');
  if (!bar.classList.contains('hidden')) document.getElementById('research-search').focus();
}

function filterResearch() {
  const q = (document.getElementById('research-search').value || '').trim().toLowerCase();
  document.querySelectorAll('#research-main [data-search]').forEach(el => {
    const text = el.getAttribute('data-search') || '';
    el.style.display = (!q || text.indexOf(q) !== -1) ? '' : 'none';
  });
}

function copyResearchSection(id, label) {
  const el = document.getElementById(id);
  if (!el) return;
  const text = el.innerText;
  const done = () => showToast((label || 'Nội dung') + ' đã được sao chép');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopyText(text, done));
  } else fallbackCopyText(text, done);
}
function fallbackCopyText(text, cb) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  if (cb) cb();
}

// -------------------- Nghiên cứu sâu một từ khóa --------------------
function markdownLiteToHtml(text) {
  const lines = String(text).split('\n');
  let html = '', inList = false;
  lines.forEach(line => {
    const t = line.trim();
    if (!t) return;
    if (t.startsWith('### ') || t.startsWith('## ') || t.startsWith('# ')) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<div class="rdm-heading">${escapeHTML(t.replace(/^#{1,3}\s*/, ''))}</div>`;
    } else if (t.startsWith('- ') || t.startsWith('* ')) {
      if (!inList) { html += '<ul class="rdm-list">'; inList = true; }
      html += `<li>${escapeHTML(t.slice(2))}</li>`;
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<div class="rdm-para">${escapeHTML(t)}</div>`;
    }
  });
  if (inList) html += '</ul>';
  return html;
}

function researchDeepDive(keyword) {
  const modal = document.getElementById('research-deep-modal');
  document.getElementById('rdm-title').textContent = '' + keyword;
  const body = document.getElementById('rdm-body');
  modal.classList.add('show');

  const cacheKey = RESEARCH.hash + '_deep_' + keyword;
  let cached = null;
  try { cached = localStorage.getItem(cacheKey); } catch (e) {}
  if (cached) { body.innerHTML = cached; return; }

  body.innerHTML = '<div class="spinner" style="margin:20px auto;"></div>';
  const context = STATE.answers.map(a => (a.question || '') + ' -> ' + (a.correctAnswer || '')).join('; ');
  const prompt = `Bạn là chuyên gia kiến thức Olympia. Hãy mở rộng kiến thức về từ khóa sau, liên hệ với bối cảnh bộ câu hỏi đã cho.
Trình bày dạng bullet cô đọng, chia theo các khía cạnh liên quan (vd: Lịch sử, Địa lý, Nhân vật, Thời gian, Bối cảnh...). Mỗi khía cạnh 2-5 bullet.
KHÔNG bịa thông tin, nếu không chắc chắn thêm "Chưa xác minh". Trả lời bằng heading nhỏ "### " cho mỗi khía cạnh và bullet "- " bên dưới, không thêm lời dẫn hay kết luận.

Từ khóa: ${keyword}

Bối cảnh bộ câu hỏi: ${context}`;

  callGemini(prompt, 800, 0.3).then(text => {
    const html = markdownLiteToHtml(text) || '<div class="rdm-para">Không có thêm dữ liệu.</div>';
    body.innerHTML = html;
    try { localStorage.setItem(cacheKey, html); } catch (e) {}
  }).catch(err => {
    body.innerHTML = `<div class="rdm-para" style="color:var(--text-muted)">Không thể tải: ${escapeHTML(String(err))}</div>`;
  });
}
function closeDeepModal() { document.getElementById('research-deep-modal').classList.remove('show'); }

updateIntroToggleUI();

// ============================================================
// KHỞI ĐỘNG: kiểm tra đăng nhập rồi mới vào trang chủ
// ============================================================
AUTH.boot();
