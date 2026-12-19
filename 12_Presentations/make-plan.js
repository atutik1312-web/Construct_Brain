// make-plan.js — генератор листа П-1 (план этажа) ИЗ ДАННЫХ проекта
//
// Ф1 дорожной карты (03_Design/03_04): рендер плана собирается из
// project-data*.js — вручную SVG не правится, правятся только данные.
// Это прообраз генератора чертежей Ф4 (см. make-drawings.js, бэклог «Э5»).
//
// Запуск:  node 12_Presentations/make-plan.js [slug]   (дефолт — uyutnyi)
// Выход:  12_Presentations/drawing_<сумма м²>.svg  (по номиналу: 70 → drawing_70.svg,
//         52.04 → drawing_52.svg; М 1:100)
// Проверка: node 12_Presentations/validate-plan.js  (валидатор Ф1 «Уютный»)
//           node 12_Presentations/validate-plan-dachniy.js  (валидатор Ф1 «Дачный»)

const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const SLUG = process.argv[2] || 'uyutnyi';
const DATA = path.join(DIR, '..', '3D_Model', 'data', `project-data_${SLUG}.js`);

const K = 60; // 1 м = 60 px
const sx = x => +(x * K).toFixed(1);          // x_svg = x * 60
const sz = z => +(z * K).toFixed(1);          // y_svg = z * 60  (север = вверх)

function load() {
  const src = fs.readFileSync(DATA, 'utf8');
  return new Function(src.replace(/export\s+default/, 'return'))();
}

const D = load();
const hw = D.outer.w / 2, hd = D.outer.d / 2;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- генератор секций ----------

function grid() {
  const L = [];
  for (let x = -Math.floor(hw); x <= Math.floor(hw); x++) L.push(`    <line x1="${sx(x)}" y1="${sz(-hd)}" x2="${sx(x)}" y2="${sz(hd)}"/>`);
  for (let z = -Math.floor(hd); z <= Math.floor(hd); z++) L.push(`    <line x1="${sx(-hw)}" y1="${sz(z)}" x2="${sx(hw)}" y2="${sz(z)}"/>`);
  return `  <!-- сетка 1 м -->\n  <g stroke="#e6e2da" stroke-width="0.5">\n${L.join('\n')}\n  </g>`;
}

function outerWalls() {
  return `  <!-- наружные стены (0.3 м = 18 px) -->\n` +
    `  <g fill="none" stroke="#22252a" stroke-width="18">\n` +
    `    <rect x="${sx(-hw)}" y="${sz(-hd)}" width="${sx(D.outer.w)}" height="${sz(D.outer.d)}"/>\n  </g>`;
}

function partitions() {
  const L = D.partitions.map((p, i) =>
    `    <!-- ${i + 1}. (${p.x1},${p.z1})→(${p.x2},${p.z2}) -->\n` +
    `    <line x1="${sx(p.x1)}" y1="${sz(p.z1)}" x2="${sx(p.x2)}" y2="${sz(p.z2)}"/>`);
  return `  <!-- перегородки (${D.partitions.length} линий из project-data) -->\n` +
    `  <g stroke="#6b7280" stroke-width="11" stroke-linecap="butt">\n${L.join('\n')}\n  </g>`;
}

function doors() {
  const L = [];
  // входная дверь (внешняя стена)
  const e = D.entrance;
  const horiz = e.wall === 'north' || e.wall === 'south';
  const wallPos = e.wall === 'north' ? -hd : e.wall === 'south' ? hd :
                  e.wall === 'west' ? -hw : hw;
  const c = e.offset, half = e.w / 2;
  if (horiz)
    L.push(`    <!-- вход: ${e.wall}, offset ${e.offset} -->\n    <line x1="${sx(c - half)}" y1="${sz(wallPos)}" x2="${sx(c + half)}" y2="${sz(wallPos)}"/>`);
  else
    L.push(`    <!-- вход: ${e.wall}, offset ${e.offset} -->\n    <line x1="${sx(wallPos)}" y1="${sz(c - half)}" x2="${sx(wallPos)}" y2="${sz(c + half)}"/>`);
  // дверь выхода на террасу (terrace.exit; у «Дачного» с 1.29 выхода нет —
  // дверь на террасу входная, отдельный проём не рисуется)
  const ex = D.terrace && D.terrace.present && D.terrace.exit;
  if (ex)
    L.push(`    <!-- выход на террасу ${ex.w} -->\n    <line x1="${sx(ex.x - ex.w / 2)}" y1="${sz(hd)}" x2="${sx(ex.x + ex.w / 2)}" y2="${sz(hd)}"/>`);
  // двери в перегородках
  D.partitions.forEach((p, i) => {
    const vert = p.x1 === p.x2;
    const len = vert ? Math.abs(p.z2 - p.z1) : Math.abs(p.x2 - p.x1);
    (p.doors || []).forEach(d => {
      const a = d.offset, b = d.offset + d.w;
      const [x1, z1, x2, z2] = vert
        ? [p.x1, p.z1 + Math.sign(p.z2 - p.z1) * a, p.x1, p.z1 + Math.sign(p.z2 - p.z1) * b]
        : [p.x1 + Math.sign(p.x2 - p.x1) * a, p.z1, p.x1 + Math.sign(p.x2 - p.x1) * b, p.z1];
      if (a < 0 || b > len + 1e-9) throw new Error(`дверь вне стены P${i + 1}: offset ${a}+${d.w} > ${len}`);
      L.push(`    <!-- P${i + 1} дверь ${d.w} -->\n    <line x1="${sx(x1)}" y1="${sz(z1)}" x2="${sx(x2)}" y2="${sz(z2)}"/>`);
    });
  });
  return `  <!-- двери (проёмы вырезаны белым) -->\n  <g stroke="#fff" stroke-width="14" stroke-linecap="butt">\n${L.join('\n')}\n  </g>`;
}

function windows() {
  const L = [];
  const push = (side, w) => {
    const horiz = side === 'north' || side === 'south';
    const wallPos = side === 'north' ? -hd : side === 'south' ? hd :
                    side === 'west' ? -hw : hw;
    const a = w.x - w.w / 2, b = w.x + w.w / 2;
    L.push(`    <!-- ${side} ${Math.round(w.w * 1000)} -->\n    ` + (horiz
      ? `<line x1="${sx(a)}" y1="${sz(wallPos)}" x2="${sx(b)}" y2="${sz(wallPos)}"/>`
      : `<line x1="${sx(wallPos)}" y1="${sz(a)}" x2="${sx(wallPos)}" y2="${sz(b)}"/>`));
  };
  for (const side of ['south', 'north', 'west', 'east'])
    (D.windows[side] || []).forEach(w => push(side, w));
  const n = Object.values(D.windows).reduce((s, a) => s + a.length, 0);
  return `  <!-- окна (${n} по данным) -->\n  <g stroke="#7fb8d8" stroke-width="14" stroke-linecap="butt">\n${L.join('\n')}\n  </g>`;
}

function labels() {
  const L = D.rooms.map(r =>
    `    <text x="${sx(r.x)}" y="${sz(r.z) + 4}">${esc(r.name)} · ${r.area} м²</text>`);
  return `  <!-- подписи комнат (площади из project-data) -->\n` +
    `  <g fill="#22252a" text-anchor="middle" font-weight="600">\n${L.join('\n')}\n  </g>`;
}

function terrace() {
  if (!D.terrace.present) return '';
  const t = D.terrace;
  const x = sx(t.x - t.w / 2), y = sz(t.z), w = sx(t.w), h = sz(t.d);
  // угол навеса: свой (canopy.angle) или наследованный от кровли — как structure.js
  const rad = t.canopy.inheritRoofSlope || !t.canopy.angle
    ? Math.atan2(D.roofH, D.outer.d / 2) : t.canopy.angle;
  const ang = (rad * 180 / Math.PI).toFixed(1).replace('.', ',');
  const tArea = +(t.w * t.d).toFixed(1);   // 4.4×3 = 13.200000000000001 → 13.2
  // подпись «Вход» — у стены входа (north сверху, south снизу, west/east сбоку)
  const eW = D.entrance.wall;
  const eX = eW === 'west' ? sx(-hw) - 15 : eW === 'east' ? sx(hw) + 15 : sx(D.entrance.offset);
  const eY = eW === 'north' ? sz(-hd) - 16 : eW === 'south' ? sz(hd) + 20 : sz(D.entrance.offset);
  return `  <!-- терраса (x ${t.x - t.w / 2}…${t.x + t.w / 2}, z ${t.z}…${t.z + t.d}) с навесом -->\n  <g>\n` +
    `    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(185,154,107,.25)"\n` +
    `          stroke="#b99a6b" stroke-width="3" stroke-dasharray="8 6"/>\n` +
    `    <text x="${sx(t.x)}" y="${y + h / 2 - 4}" text-anchor="middle" font-weight="600" fill="#8a6a3e">Терраса · ${tArea} м²</text>\n` +
    `    <text x="${sx(t.x)}" y="${y + h / 2 + 12}" text-anchor="middle" fill="#8a6a3e" font-size="10">навес над террасой (уклон ${ang}°)</text>\n` +
    `    <text x="${eX}" y="${eY}" text-anchor="middle" font-size="10" font-weight="600" fill="#22252a">Вход</text>\n  </g>`;
}

function compass() {
  return `  <!-- компас / север -->\n  <g transform="translate(${sx(hw) + 30},${sz(-hd) - 30})">\n` +
    `    <text x="0" y="-10" text-anchor="middle" font-weight="700">С</text>\n` +
    `    <line x1="0" y1="-4" x2="0" y2="14" stroke="#22252a" stroke-width="2"/>\n` +
    `    <polygon points="0,-6 -4,2 4,2" fill="#22252a"/>\n  </g>`;
}

// ---------- сборка ----------

const nominal = D.rooms.reduce((s, r) => s + r.area, 0); // номинал проекта = сумма помещений
const OUT = path.join(DIR, `drawing_${Math.round(nominal)}.svg`); // имя листа — по номиналу
// низ листа покрывает террасу (для «Уютный» даёт прежние 700 — байт-в-байт)
const vbY = sz(-hd) - 60;
const tBot = D.terrace && D.terrace.present ? sz(D.terrace.z + D.terrace.d) : sz(hd);
const vb = { x: sx(-hw) - 60, y: vbY, w: sx(D.outer.w) + 120,
             h: Math.max(sz(D.outer.d) + 60 + 160, tBot - vbY + 40) };
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${vb.w}" height="${vb.h}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}"
     font-family="Segoe UI, Arial" font-size="11">
  <!-- Лист П-1: план этажа проекта «${D.name}» — СГЕНЕРИРОВАН из ${path.basename(DATA)} -->
  <!-- масштаб 1 м = 60 px ; x_svg = x*60 ; y_svg = z*60 ; север = вверх -->
  <text x="0" y="${sz(-hd) - 40}" text-anchor="middle" font-size="13" font-weight="700">План этажа. Проект «${esc(D.name)}» — ${Math.round(nominal)} м² (М 1:100)</text>

${grid()}

${outerWalls()}

${partitions()}

${doors()}

${windows()}

${labels()}

${terrace()}

${compass()}
</svg>
`;

fs.writeFileSync(OUT, svg, 'utf8');
console.log('OK: ' + path.basename(OUT) + ' сгенерирован из ' + path.basename(DATA));
console.log(`   комнат ${D.rooms.length} (${D.rooms.reduce((s, r) => s + r.area, 0)} м²), перегородок ${D.partitions.length}, ` +
            `дверей ${1 + (D.terrace && D.terrace.present && D.terrace.exit ? 1 : 0) + D.partitions.reduce((s, p) => s + (p.doors || []).length, 0)} ` +
            `${D.terrace && D.terrace.present && D.terrace.exit ? '(с входной и выходом)' : '(с входной)'}, ` +
            `окон ${Object.values(D.windows).reduce((s, a) => s + a.length, 0)}`);
