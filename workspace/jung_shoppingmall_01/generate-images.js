const fs = require('fs');
const path = require('path');

// ============================================================
// Generate product SVG images locally (no API required)
// Minimal Japanese-style product illustrations
// ============================================================

const OUT_DIR = path.join(__dirname, 'images');

const PRODUCTS = [
  // Kitchen
  { file: 'bento-box.svg', label: '弁当箱', sublabel: '도시락 박스', color: '#8B6914', bg: '#FFF8E7',
    icon: `<rect x="120" y="140" width="160" height="50" rx="8" fill="#C4943A" stroke="#8B6914" stroke-width="2"/>
           <rect x="120" y="180" width="160" height="50" rx="8" fill="#D4A84A" stroke="#8B6914" stroke-width="2"/>
           <line x1="200" y1="180" x2="200" y2="230" stroke="#8B6914" stroke-width="1.5"/>
           <rect x="130" y="135" width="140" height="8" rx="4" fill="#A07828"/>` },
  { file: 'kitchen-scissors.svg', label: 'はさみ', sublabel: '주방 가위', color: '#666', bg: '#F5F5F5',
    icon: `<ellipse cx="175" cy="155" rx="25" ry="35" fill="none" stroke="#555" stroke-width="3"/>
           <ellipse cx="225" cy="155" rx="25" ry="35" fill="none" stroke="#555" stroke-width="3"/>
           <line x1="185" y1="185" x2="230" y2="260" stroke="#888" stroke-width="4" stroke-linecap="round"/>
           <line x1="215" y1="185" x2="170" y2="260" stroke="#888" stroke-width="4" stroke-linecap="round"/>` },
  { file: 'hinoki-paddle.svg', label: 'しゃもじ', sublabel: '히노키 주걱', color: '#A0794A', bg: '#FFF9F0',
    icon: `<ellipse cx="200" cy="160" rx="45" ry="55" fill="#DEC49A" stroke="#A0794A" stroke-width="2.5"/>
           <rect x="193" y="210" width="14" height="70" rx="5" fill="#C4A876" stroke="#A0794A" stroke-width="2"/>` },
  { file: 'hasami-cups.svg', label: '湯呑み', sublabel: '하사미야키 찻잔', color: '#5B7A8A', bg: '#F0F5F7',
    icon: `<path d="M155,170 Q155,230 175,235 L195,235 Q215,230 215,170 Z" fill="#8FAFBF" stroke="#5B7A8A" stroke-width="2"/>
           <path d="M235,170 Q235,230 255,235 L275,235 Q295,230 295,170 Z" fill="#7A9FAF" stroke="#5B7A8A" stroke-width="2"/>
           <ellipse cx="185" cy="170" rx="32" ry="8" fill="#A0C5D5" stroke="#5B7A8A" stroke-width="1.5"/>
           <ellipse cx="265" cy="170" rx="32" ry="8" fill="#90B5C5" stroke="#5B7A8A" stroke-width="1.5"/>` },
  { file: 'nanbu-tetsubin.svg', label: '急須', sublabel: '남부철기 찻주전자', color: '#333', bg: '#F0EDED',
    icon: `<ellipse cx="200" cy="200" rx="60" ry="50" fill="#4A4A4A" stroke="#333" stroke-width="2"/>
           <path d="M200,150 Q200,130 200,125" stroke="#555" stroke-width="6" stroke-linecap="round" fill="none"/>
           <path d="M180,125 L220,125" stroke="#555" stroke-width="5" stroke-linecap="round"/>
           <path d="M255,185 Q280,185 280,200 Q280,215 255,215" stroke="#4A4A4A" stroke-width="4" fill="none"/>
           <line x1="140" y1="185" x2="120" y2="175" stroke="#4A4A4A" stroke-width="4" stroke-linecap="round"/>
           <circle cx="180" cy="192" r="3" fill="#555"/><circle cx="200" cy="192" r="3" fill="#555"/><circle cx="220" cy="192" r="3" fill="#555"/>
           <circle cx="190" cy="208" r="3" fill="#555"/><circle cx="210" cy="208" r="3" fill="#555"/>` },
  // Bath
  { file: 'imabari-towel.svg', label: 'タオル', sublabel: '이마바리 타올', color: '#6A8FAA', bg: '#F5F8FA',
    icon: `<rect x="145" y="145" width="110" height="100" rx="6" fill="#B8D4E8" stroke="#6A8FAA" stroke-width="2"/>
           <rect x="145" y="145" width="110" height="25" rx="6" fill="#A0C4D8" stroke="#6A8FAA" stroke-width="2"/>
           <line x1="155" y1="185" x2="245" y2="185" stroke="#9ABCD0" stroke-width="1"/>
           <line x1="155" y1="200" x2="245" y2="200" stroke="#9ABCD0" stroke-width="1"/>
           <line x1="155" y1="215" x2="245" y2="215" stroke="#9ABCD0" stroke-width="1"/>
           <line x1="155" y1="230" x2="245" y2="230" stroke="#9ABCD0" stroke-width="1"/>` },
  { file: 'diatomite-soap.svg', label: '石鹸置き', sublabel: '규조토 비누받침', color: '#999', bg: '#F5F5F2',
    icon: `<rect x="140" y="185" width="120" height="12" rx="6" fill="#C8C8C0" stroke="#999" stroke-width="1.5"/>
           <rect x="135" y="175" width="130" height="15" rx="4" fill="#D8D8D0" stroke="#999" stroke-width="1.5"/>
           <ellipse cx="200" cy="165" rx="35" ry="18" fill="#E8DDD0" stroke="#B8A890" stroke-width="1.5"/>` },
  { file: 'laundry-net.svg', label: '洗濯ネット', sublabel: '세탁망 세트', color: '#7A9A7A', bg: '#F2F7F2',
    icon: `<circle cx="170" cy="190" r="40" fill="none" stroke="#7A9A7A" stroke-width="2" stroke-dasharray="4,3"/>
           <circle cx="230" cy="175" r="28" fill="none" stroke="#8AAA8A" stroke-width="2" stroke-dasharray="3,2"/>
           <circle cx="245" cy="215" r="20" fill="none" stroke="#9ABA9A" stroke-width="2" stroke-dasharray="2,2"/>
           <path d="M170,150 L175,143" stroke="#7A9A7A" stroke-width="2"/>
           <path d="M230,147 L233,141" stroke="#8AAA8A" stroke-width="2"/>` },
  { file: 'clothespins.svg', label: '洗濯ばさみ', sublabel: '빨래집게', color: '#888', bg: '#F5F5F5',
    icon: `<g transform="translate(155,150)"><rect x="0" y="0" width="6" height="50" rx="2" fill="#C0C0C0"/><rect x="8" y="0" width="6" height="50" rx="2" fill="#C0C0C0"/><circle cx="7" cy="12" r="4" fill="#A0A0A0"/></g>
           <g transform="translate(185,155)"><rect x="0" y="0" width="6" height="50" rx="2" fill="#C0C0C0"/><rect x="8" y="0" width="6" height="50" rx="2" fill="#C0C0C0"/><circle cx="7" cy="12" r="4" fill="#A0A0A0"/></g>
           <g transform="translate(215,150)"><rect x="0" y="0" width="6" height="50" rx="2" fill="#C0C0C0"/><rect x="8" y="0" width="6" height="50" rx="2" fill="#C0C0C0"/><circle cx="7" cy="12" r="4" fill="#A0A0A0"/></g>` },
  { file: 'hinoki-bath-stool.svg', label: '風呂椅子', sublabel: '히노키 욕조 의자', color: '#A0794A', bg: '#FFF9F0',
    icon: `<rect x="150" y="170" width="100" height="12" rx="4" fill="#DEC49A" stroke="#A0794A" stroke-width="2"/>
           <rect x="155" y="182" width="8" height="55" rx="2" fill="#C4A876" stroke="#A0794A" stroke-width="1.5"/>
           <rect x="237" y="182" width="8" height="55" rx="2" fill="#C4A876" stroke="#A0794A" stroke-width="1.5"/>
           <rect x="155" y="232" width="90" height="8" rx="3" fill="#C4A876" stroke="#A0794A" stroke-width="1.5"/>` },
  // Stationery
  { file: 'kakuno-pen.svg', label: '万年筆', sublabel: '카쿠노 만년필', color: '#4A6A8A', bg: '#F0F3F7',
    icon: `<rect x="190" y="130" width="20" height="120" rx="8" fill="#6A8AAA" stroke="#4A6A8A" stroke-width="2"/>
           <polygon points="195,250 205,250 200,275" fill="#C0C0C0" stroke="#888" stroke-width="1"/>
           <rect x="188" y="128" width="24" height="8" rx="3" fill="#5A7A9A" stroke="#4A6A8A" stroke-width="1.5"/>
           <rect x="192" y="165" width="16" height="3" rx="1" fill="#4A6A8A"/>` },
  { file: 'tsubame-notebook.svg', label: 'ノート', sublabel: '츠바메 노트', color: '#5A5A4A', bg: '#FAFAF5',
    icon: `<rect x="150" y="140" width="100" height="130" rx="3" fill="#F5F0E0" stroke="#5A5A4A" stroke-width="2"/>
           <line x1="165" y1="170" x2="235" y2="170" stroke="#D0CFC0" stroke-width="1"/>
           <line x1="165" y1="185" x2="235" y2="185" stroke="#D0CFC0" stroke-width="1"/>
           <line x1="165" y1="200" x2="235" y2="200" stroke="#D0CFC0" stroke-width="1"/>
           <line x1="165" y1="215" x2="235" y2="215" stroke="#D0CFC0" stroke-width="1"/>
           <line x1="165" y1="230" x2="235" y2="230" stroke="#D0CFC0" stroke-width="1"/>
           <line x1="165" y1="245" x2="235" y2="245" stroke="#D0CFC0" stroke-width="1"/>
           <rect x="155" y="143" width="90" height="18" fill="#D8CBA8"/>` },
  { file: 'mt-tape.svg', label: 'テープ', sublabel: '마스킹테이프', color: '#C06050', bg: '#FFF5F3',
    icon: `<circle cx="165" cy="190" r="22" fill="#E88878" stroke="#C06050" stroke-width="2"/><circle cx="165" cy="190" r="10" fill="#FFF5F3"/>
           <circle cx="200" cy="180" r="22" fill="#78B8A8" stroke="#58988A" stroke-width="2"/><circle cx="200" cy="180" r="10" fill="#FFF5F3"/>
           <circle cx="235" cy="190" r="22" fill="#E8C878" stroke="#C0A050" stroke-width="2"/><circle cx="235" cy="190" r="10" fill="#FFF5F3"/>
           <circle cx="180" cy="215" r="22" fill="#88A8D8" stroke="#6888B0" stroke-width="2"/><circle cx="180" cy="215" r="10" fill="#FFF5F3"/>
           <circle cx="220" cy="215" r="22" fill="#D8A8D8" stroke="#B888B8" stroke-width="2"/><circle cx="220" cy="215" r="10" fill="#FFF5F3"/>` },
  { file: 'kitaboshi-pencils.svg', label: '鉛筆', sublabel: '기타보시 연필', color: '#6A8A3A', bg: '#F5F8F0',
    icon: `<g transform="translate(140,140)">
             <rect x="0" y="0" width="8" height="80" fill="#E8C848" stroke="#C0A030" stroke-width="0.5"/><polygon points="2,80 6,80 4,92" fill="#F5D080"/>
             <rect x="14" y="5" width="8" height="80" fill="#48A848" stroke="#308830" stroke-width="0.5"/><polygon points="16,85 20,85 18,97" fill="#80D080"/>
             <rect x="28" y="2" width="8" height="80" fill="#E86848" stroke="#C04830" stroke-width="0.5"/><polygon points="30,82 34,82 32,94" fill="#F8A898"/>
             <rect x="42" y="7" width="8" height="80" fill="#4888C8" stroke="#306898" stroke-width="0.5"/><polygon points="44,87 48,87 46,99" fill="#88B8E8"/>
             <rect x="56" y="3" width="8" height="80" fill="#E8A838" stroke="#C08828" stroke-width="0.5"/><polygon points="58,83 62,83 60,95" fill="#F8D098"/>
             <rect x="70" y="6" width="8" height="80" fill="#8868A8" stroke="#685898" stroke-width="0.5"/><polygon points="72,86 76,86 74,98" fill="#B8A8D8"/>
           </g>` },
  { file: 'midori-diary.svg', label: 'ダイアリー', sublabel: '미도리 다이어리', color: '#8A7A5A', bg: '#FAF8F3',
    icon: `<rect x="150" y="135" width="100" height="140" rx="4" fill="#E8DCC8" stroke="#8A7A5A" stroke-width="2.5"/>
           <rect x="155" y="140" width="90" height="130" rx="2" fill="#F5F0E5"/>
           <text x="200" y="195" text-anchor="middle" font-family="serif" font-size="14" fill="#8A7A5A">MD</text>
           <line x1="165" y1="210" x2="235" y2="210" stroke="#D8D0C0" stroke-width="0.8"/>
           <line x1="165" y1="222" x2="235" y2="222" stroke="#D8D0C0" stroke-width="0.8"/>
           <line x1="165" y1="234" x2="235" y2="234" stroke="#D8D0C0" stroke-width="0.8"/>` },
  // Interior
  { file: 'soy-candle.svg', label: 'キャンドル', sublabel: '아로마 캔들', color: '#B8944A', bg: '#FFF8EE',
    icon: `<rect x="170" y="175" width="60" height="65" rx="4" fill="rgba(255,250,230,0.7)" stroke="#C8B488" stroke-width="2"/>
           <ellipse cx="200" cy="175" rx="32" ry="8" fill="#F5E8D0" stroke="#C8B488" stroke-width="1.5"/>
           <rect x="175" y="185" width="50" height="45" fill="#F5DCA8" opacity="0.5"/>
           <line x1="200" y1="168" x2="200" y2="155" stroke="#C8A040" stroke-width="1.5"/>
           <ellipse cx="200" cy="152" rx="4" ry="7" fill="#F8C848" opacity="0.8"/>` },
  { file: 'linen-cushion.svg', label: 'クッション', sublabel: '린넨 쿠션커버', color: '#A09078', bg: '#FAF7F2',
    icon: `<rect x="145" y="155" width="110" height="100" rx="12" fill="#E8DCC8" stroke="#A09078" stroke-width="2.5"/>
           <line x1="155" y1="175" x2="245" y2="175" stroke="#C8B8A0" stroke-width="0.8" stroke-dasharray="8,4"/>
           <line x1="155" y1="195" x2="245" y2="195" stroke="#C8B8A0" stroke-width="0.8" stroke-dasharray="8,4"/>
           <line x1="155" y1="215" x2="245" y2="215" stroke="#C8B8A0" stroke-width="0.8" stroke-dasharray="8,4"/>
           <line x1="155" y1="235" x2="245" y2="235" stroke="#C8B8A0" stroke-width="0.8" stroke-dasharray="8,4"/>` },
  { file: 'shigaraki-vase.svg', label: '花瓶', sublabel: '시가라키야키 화병', color: '#7A6A5A', bg: '#F5F0EB',
    icon: `<path d="M185,160 Q175,200 170,240 L230,240 Q225,200 215,160 Z" fill="#B8A898" stroke="#7A6A5A" stroke-width="2.5"/>
           <ellipse cx="200" cy="160" rx="17" ry="8" fill="#C8B8A8" stroke="#7A6A5A" stroke-width="2"/>
           <path d="M195,145 Q190,130 185,120" stroke="#7A9A5A" stroke-width="2" fill="none"/>
           <path d="M205,145 Q210,125 215,118" stroke="#7A9A5A" stroke-width="2" fill="none"/>
           <circle cx="185" cy="118" r="4" fill="#D88888"/>
           <circle cx="215" cy="116" r="3" fill="#E8A8A8"/>` },
  { file: 'lemnos-clock.svg', label: '時計', sublabel: '레무노스 벽시계', color: '#555', bg: '#F5F5F5',
    icon: `<circle cx="200" cy="190" r="55" fill="white" stroke="#555" stroke-width="3"/>
           <circle cx="200" cy="190" r="50" fill="white" stroke="#888" stroke-width="1"/>
           <line x1="200" y1="190" x2="200" y2="155" stroke="#333" stroke-width="2.5" stroke-linecap="round"/>
           <line x1="200" y1="190" x2="225" y2="200" stroke="#333" stroke-width="2" stroke-linecap="round"/>
           <circle cx="200" cy="190" r="3" fill="#333"/>
           <text x="200" y="152" text-anchor="middle" font-size="7" fill="#888">12</text>
           <text x="238" y="194" text-anchor="middle" font-size="7" fill="#888">3</text>
           <text x="200" y="236" text-anchor="middle" font-size="7" fill="#888">6</text>
           <text x="162" y="194" text-anchor="middle" font-size="7" fill="#888">9</text>` },
  { file: 'kyoto-incense.svg', label: 'お香', sublabel: '교토 인센스', color: '#8A6A5A', bg: '#F8F3EE',
    icon: `<rect x="170" y="150" width="60" height="95" rx="3" fill="#C8A888" stroke="#8A6A5A" stroke-width="2"/>
           <rect x="175" y="155" width="50" height="85" rx="1" fill="#E8D8C8"/>
           <line x1="188" y1="170" x2="188" y2="230" stroke="#C8A888" stroke-width="1.5"/>
           <line x1="196" y1="165" x2="196" y2="230" stroke="#B89878" stroke-width="1.5"/>
           <line x1="204" y1="168" x2="204" y2="230" stroke="#C8A888" stroke-width="1.5"/>
           <line x1="212" y1="172" x2="212" y2="230" stroke="#B89878" stroke-width="1.5"/>
           <path d="M196,150 Q193,140 196,130 Q199,120 196,110" stroke="#C8B8A8" stroke-width="1" fill="none" opacity="0.6"/>` },
];

function createSVG(product) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <rect width="400" height="400" fill="${product.bg}"/>
  <g>${product.icon}</g>
  <text x="200" y="310" text-anchor="middle" font-family="'Noto Serif JP', serif, 'Hiragino Mincho ProN'" font-size="24" fill="${product.color}" font-weight="400">${product.label}</text>
  <text x="200" y="335" text-anchor="middle" font-family="'Noto Sans KR', sans-serif" font-size="12" fill="${product.color}" opacity="0.6">${product.sublabel}</text>
</svg>`;
}

function main() {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log(`Generating ${PRODUCTS.length} product SVG images...\n`);

  PRODUCTS.forEach((p, i) => {
    const svg = createSVG(p);
    const filePath = path.join(OUT_DIR, p.file);
    fs.writeFileSync(filePath, svg);
    console.log(`[${i + 1}/${PRODUCTS.length}] ${p.file} (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB)`);
  });

  console.log(`\nDone! All ${PRODUCTS.length} images generated in ${OUT_DIR}`);
}

main();
