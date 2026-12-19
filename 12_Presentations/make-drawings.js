// make-drawings.js — генератор комплекта чертежей ИЗ ДАННЫХ (Ф4)
//
// Ф4 дорожной карты (03_Design/03_04): фасады Ф-1/Ф-2/Ф-3, разрез Р-1
// и лист фундамента ФН-1 собираются из project-data_<slug>.js +
// js/structure.js (производные: уровни, уклоны, оси ростверка, сваи).
// Вручную SVG не правится — правятся только данные (как make-plan.js для П-1).
// Проекты: «Уютный» — эталон Ф4 (бэклог «Э5»), «Дачный» — второй проект.
//
// Запуск:  node 12_Presentations/make-drawings.js [slug]   (дефолт — uyutnyi)
// Выход:  drawing_<номинал>_F-1.svg, …_F-2.svg, …_F-3.svg, …_A-A.svg (Р-1),
//         Foundation_Plan_<номинал>.svg (ФН-1); имя — по номиналу
//         (округлённая сумма м²: 70 → drawing_70_*, 52 → drawing_52_*)
// Проверка: node 12_Presentations/validate-drawings-uyutnyi.js  (41 проверка)
//           node 12_Presentations/validate-drawings-dachniy.js (41 проверка)

const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const SLUG = process.argv[2] || 'uyutnyi';
const DATA = path.join(DIR, '..', '3D_Model', 'data', `project-data_${SLUG}.js`);
const STRUCT = path.join(DIR, '..', '3D_Model', 'js', 'structure.js');

function loadData() {
  return new Function(fs.readFileSync(DATA, 'utf8').replace(/export\s+default/, 'return'))();
}
function loadEsm(p) {
  const src = fs.readFileSync(p, 'utf8')
    .replace(/export\s+default/, 'const __default =')
    .replace(/^export /gm, '');
  return new Function(src +
    '\nreturn { FLOOR_SLAB, roofAngle, canopyAngle, levels, grillageAxes, pileLayout };')();
}

const D = loadData();
const S = loadEsm(STRUCT);
const lv = S.levels(D);

// ---------- производные (structure.js, не хардкод) ----------
const hw = D.outer.w / 2, hd = D.outer.d / 2;
const yFloor = lv.yFloor;            // 0.65
const yEave  = lv.yEave;             // 3.45
const yRidge = lv.yRidge;            // 6.05
const ang    = lv.canopyAngle;       // 0.15 рад
const deg    = (ang * 180 / Math.PI).toFixed(1).replace('.', ','); // 8,6
const roofLen = D.outer.w + 1.2;     // свесы 0.6 с каждой стороны
const slabT  = 0.14;
const t = D.terrace;
const zC    = t.z + t.d / 2 + 0.1;                       // ось плиты навеса
const zEdge = zC + (t.d + 0.15 + 0.3) / 2;               // кромка ≈ 6.325
const yEdge = yEave - (zEdge - hd) * Math.tan(ang);      // ≈ 3.10
const yBot  = yEdge - slabT;                             // ≈ 2.96
const postTop = yEave - (t.z + t.d - hd) * Math.tan(ang)
              - slabT / Math.cos(ang) + 0.05;            // ≈ 3.06
const layout = S.pileLayout(D);                          // оси + сваи (Ф2)
const e  = D.entrance;
// дверь южного фасада (Ф-1): выход на террасу, а если его нет — вход
// (зеркало fallback model.js: exitX = entrance.offset, правка 1.29)
const ex = t.exit
  ? { x: t.exit.x, w: t.exit.w, h: t.exit.h, word: 'выход' }
  : (e.wall === 'south' ? { x: e.offset, w: e.w, h: e.h, word: 'вход' } : null);
// дверь северного фасада (Ф-2) — только если вход на севере
const nd = e.wall === 'north' ? e : null;
// номинал: сумма площадей комнат → имя файла (Math.round) и штамп (2 знака)
const areaSum = D.rooms.reduce((s, r) => s + r.area, 0);
const NOMINAL = Math.round(areaSum);

const r   = n => +Number(n).toFixed(3);
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const winL = w => 'окно ' + Math.round(w.w * 1000);

// ---------- хелперы SVG (координаты в метрах, y вверх = минус) ----------
const STYLE = `  <style>
    .wall{fill:${D.wallColor};stroke:#1a1a1a;stroke-width:.025}
    .roof{fill:${D.roofColor};stroke:#1a1a1a;stroke-width:.025}
    .rooffill,.rfill{fill:${D.roofColor};stroke:#1a1a1a;stroke-width:.025}
    .roofline{stroke:${D.roofColor};stroke-width:.1;fill:none}
    .ridge{fill:#3f3330;stroke:#1a1a1a;stroke-width:.02}
    .win{fill:#bcd8e8;stroke:#1a1a1a;stroke-width:.025}
    .door{fill:#4a3a2a;stroke:#1a1a1a;stroke-width:.025}
    .deck{fill:#b99a6b;stroke:#1a1a1a;stroke-width:.025}
    .step{fill:#c9a877;stroke:#1a1a1a;stroke-width:.025}
    .rail{stroke:#6b4f33;stroke-width:.04;fill:none}
    .bal{stroke:#6b4f33;stroke-width:.02;fill:none}
    .post{stroke:#6b4f33;stroke-width:.06;fill:none}
    .base{fill:#9a9a94;stroke:#1a1a1a;stroke-width:.025}
    .floor{fill:#d8c7a8;stroke:#1a1a1a;stroke-width:.025}
    .ground{fill:#ebe3d3}
    .ol{stroke:#1a1a1a;stroke-width:.025;fill:none}
    .dim{stroke:#888;stroke-width:.012;fill:none}
    .t{font-size:.16px;fill:#333}
    .ts{font-size:.12px;fill:#555}
    .ttl{font-size:.24px;font-weight:700;fill:#111}
  </style>`;

const rect = (cls, x, y, w, h) =>
  `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" class="${cls}"/>`;
const line = (cls, x1, y1, x2, y2, extra) =>
  `<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" class="${cls}"${extra ? ' ' + extra : ''}/>`;
const txt = (x, y, s, cls, extra) =>
  `<text x="${r(x)}" y="${r(y)}" text-anchor="middle" class="${cls}"${extra ? ' ' + extra : ''}>${s}</text>`;
const rot = (x, y, s, cls, extra) =>
  `<text x="${r(x)}" y="${r(y)}" text-anchor="middle" class="${cls}"${extra ? ' ' + extra : ''} transform="rotate(-90 ${r(x)} ${r(y)})">${s}</text>`;
const dimH = (x1, x2, y) => line('dim', x1, y, x2, y) +
  line('dim', x1, y - .07, x1, y + .07) + line('dim', x2, y - .07, x2, y + .07);
const dimV = (x, y1, y2) => line('dim', x, y1, x, y2) +
  line('dim', x - .07, y1, x + .07, y1) + line('dim', x - .07, y2, x + .07, y2);

// ---------- общая «коробка» фасада: земля, ростверк, пол, стена, кровля ----------
function facadeBox(vw, groundH) {
  const half = roofLen / 2;
  const L = [];
  L.push(rect('ground', -vw, 0, vw * 2, groundH));
  L.push(line('ol', -vw, 0, vw, 0));
  L.push(rect('base', -(hw + .15), -D.foundationH, D.outer.w + .3, D.foundationH));
  L.push(rect('floor', -hw, -yFloor, D.outer.w, yFloor - D.foundationH));
  L.push(rect('wall', -hw, -yEave, D.outer.w, yEave - yFloor));
  L.push(rect('roof', -half, -yRidge, roofLen, yRidge - yEave));
  L.push(rect('ridge', -half, -(yRidge + .15), roofLen, .15));
  L.push(line('ol', -half, -yEave, half, -yEave));
  return L.join('\n  ');
}

// размеры фасада вдоль земли + вертикальные (общие для Ф-1/Ф-2)
function facadeDims(withTerrace) {
  const half = roofLen / 2;
  const L = [];
  L.push(dimH(-half, half, .5));
  L.push(dimH(-hw, hw, .9));
  if (withTerrace) L.push(dimH(t.x - t.w / 2, t.x + t.w / 2, 1.2));
  L.push(dimV(-5.3, 0, -yEave));
  L.push(dimV(-5.5, 0, -yRidge));
  return L.join('\n  ');
}

// ============================================================
// Ф-1 — южный фасад (окна юга + дверь: выход на террасу либо вход + навес)
// ============================================================
function sheetF1() {
  const half = roofLen / 2;
  const dl = t.x - t.w / 2, dr = t.x + t.w / 2;   // края террасы
  const el = ex ? ex.x - ex.w / 2 : dl;           // дверь южного фасада (ex)
  const er = ex ? ex.x + ex.w / 2 : dr;
  const L = [];
  L.push(facadeBox(5.9, 1.5));

  // окна юга (низ проёма = yFloor + w.y)
  for (const w of D.windows.south) {
    const y0 = yFloor + w.y, y1 = y0 + w.h;
    L.push(rect('win', w.x - w.w / 2, -y1, w.w, w.h));
    L.push(line('ol', w.x, -y1, w.x, -y0));
  }
  // дверь южного фасада: выход на террасу либо вход (см. ex)
  if (ex) {
    L.push(rect('door', el, -(yFloor + ex.h), ex.w, ex.h));
    L.push(`<circle cx="${r(el + .225)}" cy="${r(-(yFloor + ex.h / 2))}" r=".04" fill="#d4a23a"/>`);
  }

  // настил террасы, перила с проёмом под дверь, балясины, столбы
  L.push(rect('deck', dl, -(D.foundationH + .2), t.w, .2));
  if (ex) {
    L.push(line('rail', dl, -1.44, el, -1.44));
    L.push(line('rail', er, -1.44, dr, -1.44));
  } else {
    L.push(line('rail', dl, -1.44, dr, -1.44));
  }
  const bal = [];
  for (let i = 0; ; i++) {
    const x = dl + .1 + i * .5;
    if (x > dr - .3 + 1e-9) break;
    if (ex && x >= el - 1e-9 && x <= er + 1e-9) continue;
    bal.push(`<line x1="${r(x)}" y1="-.6" x2="${r(x)}" y2="-1.5"/>`);
  }
  L.push(`<g class="bal">\n    ${bal.join('\n    ')}\n  </g>`);
  for (const x of (ex ? [dl, el, er, dr] : [dl, dr])) L.push(line('post', x, -.6, x, -1.5));

  // ступени под дверью (подъём 0.2, проступь — как у эталона)
  if (ex) {
    L.push(rect('step', el, -.4, ex.w, .2));
    L.push(rect('step', el, -.2, ex.w, .2));
    L.push(line('ol', el, -.2, er, -.2));
  }

  // стойки навеса (от ростверка, штрих до земли)
  for (const px of [dl + .1, dr - .1]) {
    L.push(line('post', px, -.4, px, -r(postTop)));
    L.push(line('post', px, -.4, px, 0, 'stroke-dasharray=".08 .06"'));
  }
  // плита навеса: верх у стены 3.45 → кромка 3.10/2.96 (производные)
  L.push(rect('roof', dl, -yEave, t.w, r(yEave - yBot)));
  L.push(line('ol', dl, -r(yEdge), dr, -r(yEdge)));

  L.push(facadeDims(true));

  L.push(txt(0, -6.5, 'Фасад 1-1. Южный (главный)', 'ttl'));
  // подпись окна — в стекло у верха проёма: низ южных окон (отм. 0.75/1.35)
  // перекрыт настилом и перилами, подписать снизу негде
  for (const w of D.windows.south)
    L.push(txt(w.x, -(yFloor + w.y + w.h) + .3, winL(w), 'ts'));
  if (ex) L.push(txt(ex.x, -.52, ex.word + ' ' + Math.round(ex.w * 1000), 'ts'));
  L.push(txt(-3.45, -3.15, 'навес ' + deg + '°', 'ts'));
  L.push(txt(0, .7, fmt(roofLen * 1000) + ' (со свесами)', 't'));
  L.push(txt(0, 1.1, fmt(D.outer.w * 1000), 't'));
  L.push(txt(t.x, 1.4, 'терраса ' + fmt(t.w * 1000), 't'));
  L.push(rot(-5.3, -1.7, fmt(yEave * 1000), 't'));
  L.push(rot(-5.5, -3, fmt(yRidge * 1000), 't'));

  return wrap(11.8, 8.6, L, -5.9, -7, 'Фасад 1-1. Южный — сгенерирован из ' + path.basename(DATA));
}

// ============================================================
// Ф-2 — северный фасад (вход, если он на севере; вид снаружи — зеркально)
// ============================================================
function sheetF2() {
  const half = roofLen / 2;
  const L = [];
  L.push(facadeBox(5.9, 1.3));

  // окна севера: вид снаружи → x инвертируется (как у эталона)
  for (const w of D.windows.north) {
    const y0 = yFloor + w.y, y1 = y0 + w.h;
    L.push(rect('win', -(w.x + w.w / 2), -y1, w.w, w.h));
    L.push(line('ol', -w.x, -y1, -w.x, -y0));
  }
  // входная дверь — только если вход на севере (у «Дачный» вход на юге,
  // северный фасад без двери); вид снаружи → x зеркально
  if (nd) {
    const eL = -(nd.offset + nd.w / 2);
    L.push(rect('door', eL, -(yFloor + nd.h), nd.w, nd.h));
    L.push(`<circle cx="${r(eL + nd.w - .225)}" cy="${r(-(yFloor + nd.h / 2))}" r=".04" fill="#d4a23a"/>`);
  }

  L.push(dimH(-half, half, .45));
  L.push(dimH(-hw, hw, .85));
  L.push(dimV(-5.3, 0, -yEave));
  L.push(dimV(-5.5, 0, -yRidge));

  L.push(txt(0, -6.5, 'Фасад 2-2. Северный (дворовый)', 'ttl'));
  for (const w of D.windows.north)
    L.push(txt(-w.x, -(yFloor + w.y) + .25, winL(w), 'ts'));
  if (nd) L.push(txt(-nd.offset, -.52, 'вход ' + Math.round(nd.w * 1000), 'ts'));
  L.push(txt(0, .65, fmt(roofLen * 1000), 't'));
  L.push(txt(0, 1.05, fmt(D.outer.w * 1000), 't'));
  L.push(rot(-5.3, -1.7, fmt(yEave * 1000), 't'));
  L.push(rot(-5.5, -3, fmt(yRidge * 1000), 't'));

  return wrap(11.8, 8.2, L, -5.9, -7, 'Фасад 2-2. Северный — сгенерирован из ' + path.basename(DATA));
}

// ============================================================
// Ф-3 — западный фасад (вид с запада: горизонталь = z, север слева)
// ============================================================
function sheetF3() {
  const L = [];
  L.push(rect('ground', -5, 0, 12.5, 1.3));
  L.push(line('ol', -5, 0, 7.5, 0));

  // сваи западной оси (из раскладки structure.js, штрих)
  const westPiles = layout.piles.filter(p => Math.abs(p.x + hw) < 1e-6)
    .map(p => p.z).sort((a, b) => a - b);
  L.push(`<g stroke="#888" stroke-width=".015" stroke-dasharray=".1 .06" fill="none">` +
    westPiles.map(z => `\n    <line x1="${r(z)}" y1="0" x2="${r(z)}" y2="1.8"/>`).join('') + `\n  </g>`);

  L.push(rect('base', -(hd + .15), -D.foundationH, D.outer.d + .3, D.foundationH));
  L.push(rect('floor', -hd, -yFloor, D.outer.d, yFloor - D.foundationH));
  L.push(rect('wall', -hd, -yEave, D.outer.d, yEave - yFloor));
  // фронтон
  L.push(`<polygon points="${-hd},${-r(yEave)} ${hd},${-r(yEave)} 0,${-r(yRidge)}" class="wall"/>`);
  // скаты с учётом свесов (0.4 по горизонтали — как у эталона)
  const yOver = -(yRidge - (hd + .4) * (yRidge - yEave) / hd);
  L.push(line('roofline', -(hd + .4), yOver, 0, -yRidge));
  L.push(line('roofline', 0, -yRidge, hd + .4, yOver));
  L.push(line('ol', -hd, -yEave, hd, -yEave));
  L.push(rect('ridge', -.2, -(yRidge + .2), .4, .2));

  // окна запада: горизонталь = z
  for (const w of D.windows.west) {
    const y0 = yFloor + w.y, y1 = y0 + w.h;
    L.push(rect('win', w.x - w.w / 2, -y1, w.w, w.h));
    L.push(line('ol', w.x, -y1, w.x, -y0));
  }

  // настил террасы (юг = справа) + стойка навеса + плита
  L.push(rect('deck', t.z, -(D.foundationH + .2), t.d, .2));
  L.push(line('post', t.z + t.d, -.4, t.z + t.d, -r(postTop)));
  L.push(line('post', t.z + t.d, -.4, t.z + t.d, 0, 'stroke-dasharray=".08 .06"'));
  L.push(`<polygon points="${hd},${-r(yEave)} ${r(zEdge)},${-r(yEdge)} ${r(zEdge)},${-r(yBot)} ${hd},${-r(yEave - slabT)}" class="rooffill"/>`);

  // размеры
  L.push(dimH(-hd, hd, .45));
  L.push(dimV(-4.6, 0, -yEave));
  L.push(dimV(-4.8, 0, -yRidge));
  L.push(dimH(t.z, r(zEdge), .7));

  L.push(txt(0, -6.5, 'Фасад 3-3. Западный', 'ttl'));
  for (const w of D.windows.west)
    L.push(txt(w.x, -(yFloor + w.y) + .25, winL(w), 'ts'));
  L.push(txt(0, -4.2, 'фронтон', 'ts'));
  L.push(txt(t.z + t.d / 2, -.85, 'настил', 'ts'));
  L.push(txt(5.15, -2.7, 'навес ' + deg + '°', 'ts'));
  L.push(txt(0, .65, fmt(D.outer.d * 1000), 't'));
  L.push(rot(-4.6, -1.7, fmt(yEave * 1000), 't'));
  L.push(rot(-4.8, -4.7, fmt(yRidge * 1000), 't'));
  L.push(txt((t.z + r(zEdge)) / 2, .95, fmt((zEdge - t.z) * 1000), 't'));

  return wrap(12.5, 8, L, -5, -7, 'Фасад 3-3. Западный — сгенерирован из ' + path.basename(DATA));
}

// ============================================================
// Р-1 (A-A) — поперечный разрез север ↔ юг
// ============================================================
function sheetAA() {
  const L = [];
  L.push(rect('ground', -5, 0, 13, 2));
  L.push(line('ol', -5, 0, 8, 0));

  // сваи под осями, пересечёнными разрезом (N, P1, S — штрих)
  L.push(`<g stroke="#888" stroke-width=".02" stroke-dasharray=".1 .06" fill="none">` +
    `\n    <line x1="${-hd}" y1="0" x2="${-hd}" y2="1.8"/>` +
    `\n    <line x1="0" y1="0" x2="0" y2="1.8"/>` +
    `\n    <line x1="${hd}" y1="0" x2="${hd}" y2="1.8"/>\n  </g>`);

  // ростверк, пол
  L.push(`<rect x="${-(hd + .15)}" y="${-D.foundationH}" width="${D.outer.d + .3}" height="${D.foundationH}" fill="url(#conc)" class="ol"/>`);
  L.push(`<rect x="${-hd}" y="${-yFloor}" width="${D.outer.d}" height="${yFloor - D.foundationH}" fill="url(#ins)" class="ol"/>`);
  L.push(txt(0, -(yFloor - .12), 'утепл. ' + fmt(S.FLOOR_SLAB * 1000), 'ts', 'font-size=".1"'));

  // северная стена (слева): обшивка / утеплитель 200 / обшивка
  L.push(`<rect x="${-hd - .18}" y="${-yEave}" width=".05" height="${r(yEave - yFloor)}" fill="#fff" class="ol"/>`);
  L.push(`<rect x="${-hd - .13}" y="${-yEave}" width=".2" height="${r(yEave - yFloor)}" fill="url(#ins)" class="ol"/>`);
  L.push(`<rect x="${-hd + .07}" y="${-yEave}" width=".05" height="${r(yEave - yFloor)}" fill="#fff" class="ol"/>`);
  L.push(rot(-hd - .03, -(yFloor + (yEave - yFloor) / 2), 'утепл. 200', 'ts', 'font-size=".1"'));
  // южная стена (справа)
  L.push(`<rect x="${hd - .12}" y="${-yEave}" width=".05" height="${r(yEave - yFloor)}" fill="#fff" class="ol"/>`);
  L.push(`<rect x="${hd - .07}" y="${-yEave}" width=".2" height="${r(yEave - yFloor)}" fill="url(#ins)" class="ol"/>`);
  L.push(`<rect x="${hd + .13}" y="${-yEave}" width=".05" height="${r(yEave - yFloor)}" fill="#fff" class="ol"/>`);

  // внутренние грани + чердачное перекрытие
  L.push(line('ol', -hd + .07, -yFloor, hd - .07, -yFloor));
  L.push(line('ol', -hd + .07, -yEave, hd - .07, -yEave));
  L.push(`<rect x="${-hd + .07}" y="${-yEave - .5}" width="${r(D.outer.d - .14)}" height=".5" fill="url(#ins)" class="ol"/>`);
  L.push(txt(0, -(yEave + .2), 'утепл. 250', 'ts', 'font-size=".1"'));

  // кровля (скаты) + конёк
  const yOver = -(yRidge - (hd + .4) * (yRidge - yEave) / hd);
  L.push(`<polygon points="0,${-r(yRidge)} ${-(hd + .4)},${r(yOver)} ${-(hd + .4)},${r(yOver + .17)} 0,${r(-(yRidge - .17))}" class="rfill"/>`);
  L.push(`<polygon points="0,${-r(yRidge)} ${hd + .4},${r(yOver)} ${hd + .4},${r(yOver + .17)} 0,${r(-(yRidge - .17))}" class="rfill"/>`);
  L.push(rect('ridge', -.2, -(yRidge + .2), .4, .2));
  L.push(txt(0, -(yEave + 1.15), 'чердак', 'ts'));

  // терраса (юг = справа) + стойка + навес
  L.push(`<rect x="${t.z}" y="${-D.foundationH - .2}" width="${t.d}" height=".2" fill="#b99a6b" class="ol"/>`);
  L.push(line('ol', t.z, -(D.foundationH + .2), t.z + t.d, -(D.foundationH + .2)));
  L.push(`<line x1="${t.z + t.d}" y1="-.4" x2="${t.z + t.d}" y2="${-r(postTop)}" stroke="#6b4f33" stroke-width=".06"/>`);
  L.push(`<line x1="${t.z + t.d}" y1="-.4" x2="${t.z + t.d}" y2="0" stroke="#6b4f33" stroke-width=".06" stroke-dasharray=".08 .06"/>`);
  L.push(`<polygon points="${hd},${-r(yEave)} ${r(zEdge)},${-r(yEdge)} ${r(zEdge)},${-r(yBot)} ${hd},${-r(yEave - slabT)}" class="rfill"/>`);
  L.push(txt(5.15, -yEave, 'навес', 'ts'));

  // размеры
  L.push(dimH(-hd, hd, .6));
  L.push(dimV(-3.3, -yFloor, -yEave));
  L.push(dimV(-4.8, 0, -yRidge));
  L.push(dimV(6.4, 0, D.foundation.pileDepth));

  L.push(txt(0, -6.55, 'Разрез А-А. Поперечный (север ↔ юг)', 'ttl'));
  L.push(txt(0, .85, fmt(D.outer.d * 1000) + ' (пролёт)', 't'));
  L.push(rot(-3.7, -(yFloor + (yEave - yFloor) / 2), fmt((yEave - yFloor) * 1000), 't'));
  L.push(rot(-5.15, -3, fmt(yRidge * 1000), 't'));
  L.push(rot(6.75, .95, fmt(D.foundation.pileDepth * 1000), 't'));

  // выноски «стена 300» / «пол 250»
  L.push(`<g stroke="#555" stroke-width=".01" fill="none">` +
    `\n    <line x1="${-hd + .1}" y1="-2.6" x2="-4.7" y2="-2.1"/>` +
    `\n    <line x1="${-hd + .07}" y1="-1.2" x2="-4.7" y2="-.6"/>\n  </g>`);
  L.push(`<text x="-4.95" y="-2.05" class="ts" font-size=".1">стена 300</text>`);
  L.push(`<text x="-4.95" y="-.5" class="ts" font-size=".1">пол ${fmt(S.FLOOR_SLAB * 1000)}</text>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5.4 -7 13.4 8.5" width="1000"
     font-family="Arial, sans-serif">
${STYLE}
  <defs>
    <pattern id="ins" patternUnits="userSpaceOnUse" width=".14" height=".14">
      <circle cx=".07" cy=".07" r=".03" fill="#e8a05a"/>
    </pattern>
    <pattern id="conc" patternUnits="userSpaceOnUse" width=".16" height=".16" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2=".16" stroke="#666" stroke-width=".025"/>
    </pattern>
  </defs>

  ${L.join('\n  ')}
</svg>
`;
  return svg;
}

// ---------- обёртка листа фасада ----------
function wrap(w, h, L, vx, vy, comment) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${w} ${h}" width="900"
     font-family="Arial, sans-serif">
${STYLE}

  <!-- ${comment} -->
  ${L.join('\n  ')}
</svg>
`;
}

// ============================================================
// ФН-1 — план свайного поля и ростверка + разрез 1-1
// Масштаб плана: 1 м = 50 px, центр дома (300,200), север вверх.
// Разрез 1-1 — вдоль X при z = 0 (пересечённые оси — из grillageAxes).
// ============================================================
function sheetFN() {
  const K = 50;
  const px = x => +(300 + x * K).toFixed(1);
  const pz = z => +(200 + z * K).toFixed(1);
  const L = [];

  // ---------- план ----------
  L.push(`<g transform="translate(120, 100)">`);
  L.push(`    <text x="300" y="-61" text-anchor="middle" class="title">План свайного поля и ростверка (М 1:100)</text>`);
  L.push(`    <g transform="translate(650, -40)">
      <circle r="20" fill="none" stroke="#333" stroke-width="1.5"/>
      <path d="M0,-14 L6,8 L0,3 L-6,8 Z" fill="#333"/>
      <text x="0" y="-24" text-anchor="middle" font-size="12" fill="#333" font-weight="bold">С</text>
    </g>`);

  // ростверк по периметру
  L.push(`    <rect x="${px(-hw)}" y="${pz(-hd)}" width="${D.outer.w * K}" height="${D.outer.d * K}" class="grillage"/>`);

  // оси перегородок (grillageAxes, structure.js) + подписи
  const axes = layout.axes.filter(a => a.kind === 'partition');
  const letters = [];
  axes.forEach((a, i) => {
    const vert = Math.abs(a.x1 - a.x2) < 1e-9;
    const id = String(i + 1);
    if (vert) {
      L.push(`    <line x1="${px(a.x1)}" y1="${pz(a.z1)}" x2="${px(a.x2)}" y2="${pz(a.z2)}" class="grillage"/>`);
      const top = a.z1 <= -hd + 1e-9 || a.z2 <= -hd + 1e-9;
      const y = top ? -12 : 415;
      // нижние подписи сдвигаем вправо от штриха террасы (он совпадает с осями P4/P5)
      const lx = top ? px(a.x1) : px(a.x1) + 16;
      letters.push(`<text x="${lx}" y="${y}" text-anchor="middle" font-size="11" fill="#e74c3c">${id}</text>`);
    } else {
      L.push(`    <line x1="${px(a.x1)}" y1="${pz(a.z1)}" x2="${px(a.x2)}" y2="${pz(a.z2)}" class="grillage"/>`);
      const left = a.x1 <= -hw + 1e-9 || a.x2 <= -hw + 1e-9;
      const x = left ? 67 : 533;
      const anchor = left ? 'end' : 'start';
      letters.push(`<text x="${x}" y="${pz(a.z1) + 4}" text-anchor="${anchor}" font-size="11" fill="#e74c3c">${id}</text>`);
    }
  });
  L.push(`    ${letters.join('\n    ')}`);

  // линия разреза 1-1 (z = 0, вдоль дома)
  L.push(`    <line x1="15" y1="200" x2="540" y2="200" class="cut"/>`);
  L.push(`    <text x="10" y="196" text-anchor="end" class="text-bold">1</text>`);
  L.push(`    <text x="546" y="196" text-anchor="start" class="text-bold">1</text>`);

  // сваи — из раскладки structure.js (по осям ростверка)
  for (const p of layout.piles) {
    const x = px(p.x), y = pz(p.z);
    L.push(`    <circle cx="${x}" cy="${y}" r="6" class="pile"/><line x1="${r(x - 6)}" y1="${y}" x2="${r(x + 6)}" y2="${y}" class="pile-cross"/><line x1="${x}" y1="${r(y - 6)}" x2="${x}" y2="${r(y + 6)}" class="pile-cross"/>`);
  }

  // терраса (сваи под террасой нет — раскладка только по осям дома)
  L.push(`    <rect x="${px(t.x - t.w / 2)}" y="${pz(t.z)}" width="${t.w * K}" height="${t.d * K}" class="terrace"/>`);
  L.push(`    <text x="${px(t.x + .5)}" y="${pz(t.z + t.d / 2) + 5}" text-anchor="middle" class="text" fill="#b99a6b">Терраса</text>`);

  // выноска «Свая С-1»
  L.push(`    <line x1="${px(hw)}" y1="${pz(2)}" x2="565" y2="430" class="dim-line"/>`);
  L.push(`    <circle cx="${px(hw)}" cy="${pz(2)}" r="2" fill="#555"/>`);
  L.push(`    <text x="570" y="427" class="text-bold">Свая С-1</text>`);
  L.push(`    <text x="570" y="444" class="text" font-size="11">L=${Math.round(D.foundation.pileDepth * 1000)}, Ø${Math.round(D.foundation.pileDiameter * 1000)}</text>`);

  // размеры плана
  const firstGap = K * (D.outer.w / Math.ceil(D.outer.w / D.foundation.pileSpacing));
  L.push(`    <g class="dim-line">
      <line x1="${px(-hw)}" y1="-30" x2="${px(hw)}" y2="-30"/>
      <line x1="${px(-hw)}" y1="-35" x2="${px(-hw)}" y2="-25" class="dim-tick"/>
      <line x1="${px(hw)}" y1="-35" x2="${px(hw)}" y2="-25" class="dim-tick"/>
      <text x="300" y="-40" text-anchor="middle" class="text">${fmt(D.outer.w * 1000)}</text>
      <line x1="570" y1="${pz(-hd)}" x2="570" y2="${pz(hd)}"/>
      <line x1="565" y1="${pz(-hd)}" x2="575" y2="${pz(-hd)}" class="dim-tick"/>
      <line x1="565" y1="${pz(hd)}" x2="575" y2="${pz(hd)}" class="dim-tick"/>
      <text x="588" y="200" text-anchor="middle" transform="rotate(90 588 200)" class="text">${fmt(D.outer.d * 1000)}</text>
      <line x1="${px(-hw)}" y1="-10" x2="${r(px(-hw) + firstGap)}" y2="-10"/>
      <line x1="${px(-hw)}" y1="-15" x2="${px(-hw)}" y2="-5" class="dim-tick"/>
      <line x1="${r(px(-hw) + firstGap)}" y1="-15" x2="${r(px(-hw) + firstGap)}" y2="-5" class="dim-tick"/>
      <text x="${r(px(-hw) + firstGap / 2)}" y="-15" text-anchor="middle" class="text" font-size="10">${fmt(firstGap / K * 1000)}</text>
    </g>`);
  L.push(`  </g>`);

  // ---------- разрез 1-1 (вдоль X при z = 0) ----------
  // пересечённые разрезом оси: вертикальные оси ростверка, охватывающие z = 0
  // (у «Уютный» это W/P4/P5/E = [−4.5, −2.5, 2.5, 4.5], у «Дачный» — свои)
  const cutAxes = layout.axes
    .filter(a => Math.abs(a.x1 - a.x2) < 1e-9 && a.z1 * a.z2 <= 1e-12)
    .map(a => a.x1).sort((p, q) => p - q);
  const sx2 = x => +(300 + x * K).toFixed(1);
  L.push(`<g transform="translate(120, 880)">`);
  L.push(`    <text x="300" y="-221" text-anchor="middle" class="title">Разрез 1-1 (М 1:100)</text>`);
  L.push(`    <rect x="-60" y="0" width="720" height="110" class="ground"/>`);
  L.push(`    <line x1="-60" y1="0" x2="660" y2="0" stroke="#1a1a1a" stroke-width="3"/>`);

  const pileW = D.foundation.pileDiameter * K;      // 12.5
  const pileL = D.foundation.pileDepth * K;         // 90
  const gW = D.foundation.grillageWidth * K;        // 15 px
  const gH = D.foundation.grillageHeight * K;       // 20 px
  const gHmm = Math.round(D.foundation.grillageHeight * 1000); // 400 мм — подпись
  for (const x of cutAxes) {
    const c = sx2(x);
    L.push(`    <rect x="${r(c - pileW / 2)}" y="0" width="${pileW}" height="${pileL}" class="conc"/>`);
    L.push(`    <rect x="${r(c - gW / 2)}" y="${-gH}" width="${gW}" height="${gH}" fill="url(#concP)" stroke="#1a1a1a" stroke-width="2"/>`);
  }
  // пол 250
  L.push(`    <rect x="${sx2(-hw)}" y="${-yFloor * K}" width="${D.outer.w * K}" height="${S.FLOOR_SLAB * K}" class="floor-wood"/>`);
  // стены 300 (внутри габарита)
  const wallT = 0.3 * K;
  L.push(`    <rect x="${sx2(-hw)}" y="${-yEave * K}" width="${wallT}" height="${(yEave - yFloor) * K}" class="ins"/>`);
  L.push(`    <rect x="${sx2(hw) - wallT}" y="${-yEave * K}" width="${wallT}" height="${(yEave - yFloor) * K}" class="ins"/>`);
  const wy = -yEave * K;
  L.push(`    <path d="M${sx2(-hw)},${wy} L${sx2(-hw) + 4},${wy - 5.5} L${sx2(-hw) + 8},${wy + 5.5} L${sx2(-hw) + 13},${wy}" fill="none" class="dim-line"/>`);
  L.push(`    <path d="M${sx2(hw) - wallT},${wy} L${sx2(hw) - wallT + 4},${wy - 5.5} L${sx2(hw) - wallT + 8},${wy + 5.5} L${sx2(hw)},${wy}" fill="none" class="dim-line"/>`);
  L.push(`    <text x="300" y="${wy - 6}" text-anchor="middle" class="text" font-size="10" fill="#666">(верх стены условно, см. фасады)</text>`);

  // подписи и отметки
  L.push(`    <text x="250" y="-45" text-anchor="middle" class="text" font-size="10" fill="#555">Ростверк под перегородки ${Math.round(D.foundation.grillageWidth * 1000)}×${Math.round(D.foundation.grillageHeight * 1000)}</text>`);
  L.push(`    <text x="545" y="-4" class="text" font-size="10" fill="#555">+${D.foundationH.toFixed(3)}</text>`);
  L.push(`    <text x="545" y="12" class="text" font-size="10" fill="#555">0.000</text>`);

  // размеры разреза
  L.push(`    <g class="dim-line">
      <line x1="${sx2(-hw)}" y1="-195" x2="${sx2(hw)}" y2="-195"/>
      <line x1="${sx2(-hw)}" y1="-200" x2="${sx2(-hw)}" y2="-190" class="dim-tick"/>
      <line x1="${sx2(hw)}" y1="-200" x2="${sx2(hw)}" y2="-190" class="dim-tick"/>
      <text x="300" y="-200" text-anchor="middle" class="text">${fmt(D.outer.w * 1000)}</text>
      <line x1="590" y1="${-yEave * K}" x2="590" y2="${-yFloor * K}"/>
      <line x1="585" y1="${-yEave * K}" x2="595" y2="${-yEave * K}" class="dim-tick"/>
      <line x1="585" y1="${-yFloor * K}" x2="595" y2="${-yFloor * K}" class="dim-tick"/>
      <text x="605" y="${(-(yEave + yFloor) / 2) * K}" text-anchor="middle" transform="rotate(90 605 ${(-(yEave + yFloor) / 2) * K})" class="text">${fmt((yEave - yFloor) * 1000)}</text>
      <line x1="40" y1="0" x2="40" y2="${pileL}"/>
      <line x1="35" y1="0" x2="45" y2="0" class="dim-tick"/>
      <line x1="35" y1="${pileL}" x2="45" y2="${pileL}" class="dim-tick"/>
      <text x="30" y="${pileL / 2}" text-anchor="middle" transform="rotate(-90 30 ${pileL / 2})" class="text" font-size="10">${fmt(D.foundation.pileDepth * 1000)}</text>
      <line x1="55" y1="${-gH}" x2="55" y2="0"/>
      <line x1="50" y1="${-gH}" x2="60" y2="${-gH}" class="dim-tick"/>
      <line x1="50" y1="0" x2="60" y2="0" class="dim-tick"/>
      <text x="48" y="-9" text-anchor="end" class="text" font-size="10">${gHmm}</text>
      <line x1="140" y1="${-yFloor * K}" x2="140" y2="${-gH}"/>
      <line x1="135" y1="${-yFloor * K}" x2="145" y2="${-yFloor * K}" class="dim-tick"/>
      <line x1="135" y1="${-gH}" x2="145" y2="${-gH}" class="dim-tick"/>
      <text x="150" y="${-gH - 5}" class="text" font-size="10">${S.FLOOR_SLAB * 1000}</text>
    </g>`);

  // примечания
  const sp = D.foundation.pileSpacing * 1000;
  L.push(`    <text x="-55" y="130" class="text" font-size="12">Свая С-1: буронабивная Ø${Math.round(D.foundation.pileDiameter * 1000)}, L=${Math.round(D.foundation.pileDepth * 1000)}, шаг ≤ ${fmt(sp)}</text>`);
  L.push(`    <text x="-55" y="148" class="text" font-size="12">Ростверк монолитный ${Math.round(D.foundation.grillageWidth * 1000)}×${Math.round(D.foundation.grillageHeight * 1000)}, верх на отм. +${D.foundationH.toFixed(3)}</text>`);
  L.push(`    <text x="-55" y="166" class="text" font-size="12">Пол: утепление ${S.FLOOR_SLAB * 1000} мм по черновому настилу</text>`);
  L.push(`  </g>`);

  // ---------- штамп ----------
  // номинальная площадь = сумма площадей комнат (как в заголовке П-1),
  // округление до 2 знаков (правка 1.30: 52.03999999999999 → 52.04)
  const nominal = Math.round(areaSum * 100) / 100;
  L.push(`<g transform="translate(550, 1050)">
    <rect x="0" y="0" width="380" height="120" class="stamp"/>
    <line x1="0" y1="40" x2="380" y2="40" stroke="#22252a" stroke-width="2"/>
    <line x1="0" y1="80" x2="380" y2="80" stroke="#22252a" stroke-width="2"/>
    <line x1="250" y1="0" x2="250" y2="120" stroke="#22252a" stroke-width="2"/>
    <text x="10" y="25" class="text-bold">Проект: «${D.name}» ${nominal} м²</text>
    <text x="10" y="60" class="text">Стадия: Рабочая документация</text>
    <text x="10" y="100" class="text">Лист: ФН-1</text>
    <text x="260" y="25" class="text">Масштаб: 1:100</text>
    <text x="260" y="60" class="text">Дата: Декабрь 2026</text>
    <text x="260" y="100" class="text">Разраб: ИИ</text>
  </g>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1190" width="100%" height="100%"
     font-family="Arial, sans-serif">
  <style>
    .bg { fill: #f7f5f1; }
    .frame { fill: #ffffff; stroke: #22252a; stroke-width: 2; }
    .axes { stroke: #e74c3c; stroke-width: 1; stroke-dasharray: 10 5; }
    .grillage { stroke: #22252a; stroke-width: 8; stroke-dasharray: 12 6; fill: none; }
    .pile { fill: #ffffff; stroke: #22252a; stroke-width: 2; }
    .pile-cross { stroke: #22252a; stroke-width: 1.5; }
    .terrace { stroke: #b99a6b; stroke-width: 4; stroke-dasharray: 8 6; fill: none; }
    .cut { stroke: #1a1a1a; stroke-width: 2; fill: none; }
    .ground { fill: #ebe3d3; stroke: #1a1a1a; stroke-width: 1.5; }
    .conc { fill: #d1d1d1; stroke: #1a1a1a; stroke-width: 2; }
    .floor-wood { fill: #d8c7a8; stroke: #1a1a1a; stroke-width: 2; }
    .ins { fill: url(#insP); stroke: #1a1a1a; stroke-width: 2; }
    .dim-line { stroke: #555; stroke-width: 1; }
    .dim-tick { stroke: #555; stroke-width: 1.5; }
    .text { font-size: 13px; fill: #333; }
    .text-bold { font-size: 14px; fill: #111; font-weight: bold; }
    .title { font-size: 20px; font-weight: bold; fill: #111; letter-spacing: 1px; }
    .stamp { fill: none; stroke: #22252a; stroke-width: 2; }
  </style>
  <defs>
    <pattern id="insP" patternUnits="userSpaceOnUse" width="10" height="10" patternTransform="rotate(45)">
      <circle cx="5" cy="5" r="1.5" fill="#e8a05a"/>
    </pattern>
    <pattern id="concP" patternUnits="userSpaceOnUse" width="15" height="15" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="15" stroke="#999" stroke-width="2"/>
    </pattern>
  </defs>

  <rect width="1000" height="1190" class="bg"/>

  ${L.join('\n  ')}
</svg>
`;
}

// ---------- сборка комплекта ----------

const sheets = [
  [`drawing_${NOMINAL}_F-1.svg`, sheetF1],
  [`drawing_${NOMINAL}_F-2.svg`, sheetF2],
  [`drawing_${NOMINAL}_F-3.svg`, sheetF3],
  [`drawing_${NOMINAL}_A-A.svg`, sheetAA],
  [`Foundation_Plan_${NOMINAL}.svg`, sheetFN],
];
for (const [file, fn] of sheets) {
  fs.writeFileSync(path.join(DIR, file), fn(), 'utf8');
  console.log('OK: ' + file);
}
console.log(`   «${D.name}» (${SLUG}), габарит ${D.outer.w}×${D.outer.d}, отм. ${r(yFloor)}/${r(yEave)}/${r(yRidge)}, ` +
            `кровля ${(lv.roofAngle * 180 / Math.PI).toFixed(0)}°, навес ${deg}°, ` +
            `свай ${layout.piles.length} на ${layout.axes.length} осях`);

