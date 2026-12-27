// ==================== CẤU HÌNH ====================
// ĐIỀN THÔNG TIN CỦA BẠN VÀO ĐÂY

const CONFIG = {
  // ID của Google Sheet chứa câu hỏi (lấy từ URL sheet, đoạn giữa /d/ và /edit)
  SPREADSHEET_ID: '16X-QIXWX-zmt2gVNh94qvYlWDWYRMcwSui5rbybpqjM',

  // ID Google Sheet của ĐĐVQ (tab XP = Xuất Phát). Sheet phải để "Anyone with the link → Viewer"
  DDVQ_SPREADSHEET_ID: '1OZ3F_tk8DsroicGPx8mWuutI6y7N0RqlXdhkpUK99fI',

  // Tên 2 sheet (tab) trong file Google Sheet
  SHEET_NAMES: {
    khoi_dong: 'KhoiDong',   // (không còn dùng cho Khởi Động / Về Đích — xem SCOPE_SHEETS bên dưới)
    vcnv: 'VCNV',
    tang_toc: 'TangToc',
    ve_dich: 'VeDich',
    xuat_phat: 'XP'          // ĐĐVQ · Xuất Phát: A = câu hỏi, B = đáp án, dữ liệu từ hàng 1
  },

  // ==================== KHỞI ĐỘNG / VỀ ĐÍCH: CHỌN THEO PHẠM VI + MÔN ====================
  // Quy ước tên sheet: [W|M|Q] + [KD|VD]   (W = Tuần, M = Tháng, Q = Quý)
  //   Khởi Động: WKD, MKD, QKD      Về Đích: WVD, MVD, QVD
  // "Tổng hợp" = gộp tất cả các sheet của phần thi đó (W + M + Q).
  // Bố cục cột (hàng 1 là tiêu đề, dữ liệu bắt đầu từ hàng 2):
  //   Khởi Động: B = môn (subject) · C = câu hỏi · D = đáp án
  //   Về Đích:   B = môn (subject) · C = câu hỏi · D = đáp án · E = điểm (10/20/30)
  // Khi lọc theo môn: lấy các hàng có cột B trùng với môn được chọn (đọc từ B2 trở xuống).
  SCOPE_SHEETS: {
    khoi_dong: { W: 'WKD', M: 'MKD', Q: 'QKD' },
    ve_dich:   { W: 'WVD', M: 'MVD', Q: 'QVD' }
  },
  SCOPES: [
    { id: 'ALL', label: 'Tổng hợp' },
    { id: 'W',   label: 'Tuần' },
    { id: 'M',   label: 'Tháng' },
    { id: 'Q',   label: 'Quý' }
  ],
  SUBJECTS: ['Art/Sports', 'Biology', 'Chemistry', 'English', 'General/Social',
             'Geography', 'History', 'Literature', 'Logic/IQ', 'Math', 'Physics'],


  // ==================== THÔNG SỐ CÁC PHẦN THI (sửa nhanh tại đây) ====================
  // Khoá API Google (Drive API) để phát video Drive ổn định — xem hướng dẫn gửi kèm.
  // Để trống thì web thử link tải trực tiếp (hay bị Google chặn với file lớn).
  DRIVE_API_KEY: '',

  GAME: {
    KHOI_DONG_COUNT: 18,          // số câu random ở Khởi Động
    KHOI_DONG_TIME: 70,           // tổng thời gian (giây)
    XUAT_PHAT_COUNT: 10,          // ĐĐVQ · Xuất Phát: số câu random
    XUAT_PHAT_TIME: 60,           // ĐĐVQ · Xuất Phát: tổng thời gian (giây)
    VCNV_COUNT: 5,                // số chướng ngại vật random
    VCNV_TIME: 60,                // thời gian cho MỖI chướng ngại vật (giây)
    VCNV_POINTS: 10,              // điểm mỗi chướng ngại vật đúng
    TANG_TOC_COUNT: 4,            // số câu Tăng Tốc
    TANG_TOC_FALLBACK_SECONDS: 20 // dự phòng nếu không đọc được độ dài file nhapcauhoi_tt
  },

  // ==================== TÀI KHOẢN / BẢNG XẾP HẠNG (qua Worker riêng) ====================
  // URL của Worker "olympia-accounts-api" — xem hướng dẫn deploy tại
  // worker-accounts/README.md. Sau khi deploy xong, dán URL vào đây.
  // Nghiên cứu: giữ false cho tới khi có mẫu đồng ý + được nhà trường cho phép
  RESEARCH_ENABLED: true,
  ACCOUNTS_API_URL: 'https://olympia-accounts-api.voducphat-learncode-tk01.workers.dev',

  // ==================== GEMINI (qua Worker proxy) ====================
  // API key KHÔNG còn nằm trong file này nữa — key được giấu trong một
  // Cloudflare Worker đứng giữa trình duyệt và Gemini, nên "View Page
  // Source" trên trang web sẽ không thấy key ở đâu cả.
  // => Xem hướng dẫn deploy Worker tại: worker/README.md
  //
  // Sau khi deploy Worker xong, dán URL của nó vào GEMINI_PROXY_URL bên dưới.
  //
  // Dùng 2 model khác nhau để tránh dồn hết request vào chung 1 hạn mức.
  // Lưu ý: model "xịn" đời mới (vd gemini-3.6-flash) thường có hạn mức MIỄN
  // PHÍ rất thấp vì còn là bản preview. Mình dùng flash-lite cho cả 2 việc
  // để có hạn mức rộng rãi và ổn định hơn — nếu muốn chất lượng "Nghiên cứu"
  // cao hơn và chấp nhận dễ bị giới hạn hơn, có thể đổi GEMINI_MODEL sang
  // 'gemini-3.6-flash' hoặc model mới hơn khi cần.
  GEMINI_MODEL: 'gemini-3.5-flash-lite',
  GEMINI_GRADING_MODEL: 'gemini-3.5-flash-lite',
  GEMINI_PROXY_URL: 'https://olympia-gemini-proxy.voducphat-learncode-tk01.workers.dev/',

  buildGeminiUrl(model) {
    return `${this.GEMINI_PROXY_URL}?model=${encodeURIComponent(model || this.GEMINI_MODEL)}`;
  },

  // Nhạc nền / hiệu ứng âm thanh (đã để sẵn, có thể thay bằng link của bạn)
  AUDIO_URLS: {
    introKD:     'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/intro_kd.mp3',
    introVD:     'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/intro_vd.mp3',
    bgKD:        'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/60s_kd.mp3',
    correct:     'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/correctans.mp3',
    fail:        'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/failans.mp3',
    cauhoiVD:    'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/cauhoi_vd.mp3',
    cauhoi15sVD: 'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/15s_vd.mp3',
    starHope:    'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/starhope.mp3',
    buzzer:      'https://raw.githubusercontent.com/phtaVo/olympia-audio/main/chuong.mp3',
    // 3 file .mp4 này ĐƯỢC LƯU CỤC BỘ trong assets/audio/ (không lấy trực tiếp từ
    // raw.githubusercontent.com nữa) — vì GitHub trả các file .mp4 với
    // Content-Type: application/octet-stream kèm "X-Content-Type-Options: nosniff",
    // khiến trình duyệt từ chối phát qua <audio>/<video> và báo lỗi console
    // "NotSupportedError: no supported sources" dù file vẫn tải về được bình thường
    // (đây chính là nguyên nhân lỗi âm thanh "mở câu hỏi" ở Về Đích/Tăng Tốc).
    // Lưu cục bộ để server tự trả đúng "video/mp4" theo đuôi file.
    mocauhoiVD:  'assets/audio/mocauhoi_vd.mp4',
    mocauhoiTT:  'assets/audio/mocauhoi_tt.mp4',
    nhapcauhoiTT:'assets/audio/nhapcauhoi_tt.mp4'
  },

  // ==================== MODULE SOLO (thi đấu nhóm real-time) ====================
  // Để trống: Solo sẽ TỰ nhận diện máy chủ dựa trên địa chỉ đang mở trang web
  // (dùng cho chế độ chạy qua Wi-Fi nội bộ bằng local-server/ — xem
  // local-server/README.md). Chỉ điền giá trị vào đây nếu bạn tự deploy một
  // backend real-time riêng (vd Cloudflare Durable Objects) và muốn Solo luôn
  // trỏ tới đó thay vì tự nhận diện, ví dụ: 'wss://ten-worker.workers.dev'
  SOLO_WS_URL: ''
};
