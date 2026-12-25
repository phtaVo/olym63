// So đáp án tại máy, không dùng AI. Phải đúng ĐỦ cả cụm: gõ một chữ trong "Hà Nội" không được tính.
// Đáp án có nhiều cách viết thì ngăn bằng " / " hoặc "hoặc" trong Google Sheet.
const MATCH = (function () {
  const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g;
  const NUM = { 'không':0,'một':1,'hai':2,'ba':3,'bốn':4,'năm':5,'sáu':6,'bảy':7,'tám':8,'chín':9,'mười':10,'mười một':11,'mười hai':12 };
  // chữ dẫn thí sinh hay thêm trước đáp án: "cây ca cao" cho đáp án "Ca cao"
  const EXTRA_USER = ['đó là','là','hiện tượng','loài cây','loài','cây','con','thành phố','tỉnh','tp','sông','núi','nước','ông','bà'];
  // chữ dẫn có sẵn trong đáp án mà thí sinh được phép bỏ: "Hiện tượng mao dẫn" → "mao dẫn"
  // (chỉ để chữ chắc chắn bỏ được; "cá", "hoa"... không để ở đây vì "Cá heo" khác "heo")
  const EXTRA_ANSWER = ['đó là','là','hiện tượng','định luật','loài cây','loài','cây','nguyên tố','kim loại','tỉnh','thành phố','tp','sông','núi','quần đảo','đảo'];
  // Các cách gọi cùng một thứ — thêm dòng mới vào đây khi gặp trường hợp khác
  const SAME_THING = [
    ['hồ tiêu','tiêu','hạt tiêu','cây tiêu'], ['ca cao','cacao'], ['ngô','bắp'], ['lợn','heo'], ['dứa','thơm','khóm'],
    ['sắn','khoai mì'], ['lạc','đậu phộng'], ['vừng','mè'], ['na','mãng cầu'], ['roi','mận'], ['mướp đắng','khổ qua']
  ];
  const UNITS = 'ngày|năm|tuổi|độ|người|lần|cạnh|đỉnh|mặt|chiếc|cái|con|tỉnh|nước|màu|chữ';

  function clean(s) {
    return String(s == null ? '' : s).normalize('NFC').toLowerCase()
      .replace(/(\d)[.\u00a0 ](?=\d{3}(?!\d))/g, '$1')      // 1.000 = 1000
      .replace(/(\d),(?=\d)/g, '$1.')                        // 3,14 = 3.14
      .replace(/(^|\s)[−–](?=\d)/g, '$1-')
      .replace(/[^\p{L}\p{M}\p{N}+=<>.\/\-\s]/gu, ' ')
      .replace(/\.(?!\d)/g, ' ')
      .replace(/(?<!\d)\/|\/(?!\d)/g, ' ')
      .replace(/-(?!\d)|(?<=\p{L})-/gu, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  // bỏ khác biệt vị trí dấu thanh (hoà = hòa) nhưng vẫn phân biệt dấu (ba ≠ bà)
  function tone(s) {
    return s.split(' ').map(w => {
      const d = w.normalize('NFD');
      return d.replace(TONES, '').normalize('NFC') + (d.match(TONES) || []).sort().join('');
    }).join(' ').replace(/(?<!\d) | (?!\d)/g, '');
  }
  const bare = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/ /g, '');
  const hasMarks = s => s !== s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  function same(u, c) {
    if (!u || !c) return false;
    if (tone(u) === tone(c)) return true;
    // gõ hoàn toàn không dấu (ha noi) thì so không dấu; đã gõ dấu thì dấu phải đúng
    if (!hasMarks(u) && bare(u) === bare(c)) return true;
    const nu = u in NUM ? NUM[u] : (/^-?\d+(\.\d+)?$/.test(u) ? Number(u) : null);
    const nc = c in NUM ? NUM[c] : (/^-?\d+(\.\d+)?$/.test(c) ? Number(c) : null);
    return nu !== null && nu === nc;
  }
  const strip = (s, list) => { for (const p of list) if (s.startsWith(p + ' ')) return s.slice(p.length + 1); return s; };

  function variants(answer) {
    const out = [];
    String(answer).split(/\s+\/\s+|\s*[;|]\s*|\s+hoặc\s+|(?<=\p{L}{3})\/(?=\p{L}{3})/iu).forEach(part => {
      const inner = (part.match(/\(([^)]*)\)/) || [])[1];
      out.push(part, part.replace(/\([^)]*\)/g, ' '));
      // trong ngoặc chỉ nhận khi là cách gọi khác: "(hoặc X)" hoặc ký hiệu viết tắt "(Fe)", "(WHO)"
      if (inner && (/^\s*(hoặc|hay)\s/i.test(inner) || /^\s*\p{Lu}[\p{L}\d]{0,5}\s*$/u.test(inner))) out.push(inner.replace(/^\s*(hoặc|hay)\s/i, ''));
    });
    return out.map(clean).filter(Boolean);
  }

  function check(user, answer) {
    const u = clean(user);
    if (!u) return false;
    const us = [u, strip(u, EXTRA_USER)];
    return variants(answer).some(c => {
      const cs = [c, strip(c, EXTRA_ANSWER)];
      SAME_THING.forEach(group => { if (cs.some(x => group.some(g => tone(g) === tone(x)))) cs.push(...group); });
      const num = c.match(new RegExp('^(?:năm |số )?(-?\\d+(?:\\.\\d+)?)(?: (?:' + UNITS + '))?$'));
      if (num) cs.push(num[1]);
      return us.some(a => cs.some(b => same(a, b)));
    });
  }
  return { check };
})();
if (typeof module !== 'undefined') module.exports = MATCH;
