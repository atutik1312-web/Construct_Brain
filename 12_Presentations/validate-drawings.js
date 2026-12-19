// validate-drawings.js — валидатор чертежей против данных проекта
//
// Сверяет 6 SVG-листов в 12_Presentations/ с источником истины:
//   - 3D_Model/data/project-data.js  (помещения, перегородки, окна, вход, терраса, фундамент)
//   - 3D_Model/js/model.js §274–304  (эталон геометрии навеса)
//
// Запуск:  node validate-drawings.js        (нужен Playwright: npm i playwright)
// Код возврата: 0 — все листы согласованы, 1 — есть расхождения.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const results = [];
function add(sheet, check, ok, detail) {
  results.push({ sheet, check, ok, detail: detail || '' });
}

// ---------- данные и эталоны ----------

function loadData() {
  const p = path.join(DIR, '..', '3D_Model', 'data', 'project-data.js');
  const src = fs.readFileSync(p, 'utf8');
  return new Function(src.replace(/export\s+default/, 'return'))();
}

const Y_WALL = 3.45; // yEave модели (model.js: yFloor + wh) — эталон навеса

function canopyRef(D) {
  const t = D.terrace;
  const ang = t.canopy.angle;                 // 0.15 рад = 8,6°
  const slabT = 0.14;
  const zCenter = t.z + t.d / 2 + 0.1;         // ось плиты
  const zEdge = zCenter + (t.d + 0.15 + 0.3) / 2; // кромка ≈ 6.325
  const yEdge = Y_WALL - (zEdge - D.outer.d / 2) * Math.tan(ang);
  return { ang, slabT, zEdge, yEdge, yBottom: yEdge - slabT, postTop: 3.06,
           deg: (ang * 180 / Math.PI).toFixed(1).replace('.', ',') };
}

const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 0.01 : tol);

// ---------- общий сбор фактов со всех листов ----------

async function collect(page, file) {
  await page.goto('file:///' + path.join(DIR, file).replace(/\\/g, '/'));
  await page.waitForTimeout(250);
  return page.evaluate(() => {
    const svg = document.querySelector('svg');
    const sr = svg.getBoundingClientRect();
    const texts = Array.from(document.querySelectorAll('text')).map(t => {
      const r = t.getBoundingClientRect();
      return { t: t.textContent, l: r.left, tp: r.top, r: r.right, b: r.bottom,
               x: parseFloat(t.getAttribute('x')), y: parseFloat(t.getAttribute('y')) };
    });
    return { sr: { l: sr.left, t: sr.top, r: sr.right, b: sr.bottom }, texts };
  });
}

// вычитка линий по селектору (Node-side)
async function getLines(page, sel) {
  return page.evaluate(s => Array.from(document.querySelectorAll(s)).map(l => ({
    x1: parseFloat(l.getAttribute('x1')), y1: parseFloat(l.getAttribute('y1')),
    x2: parseFloat(l.getAttribute('x2')), y2: parseFloat(l.getAttribute('y2')) })), sel);
}

// тексты внутри листа + отсутствие наложений текста на текст
function checkTexts(sheet, f) {
  const out = f.texts.filter(t => t.l < f.sr.l - 1 || t.r > f.sr.r + 1 ||
                                  t.tp < f.sr.t - 1 || t.b > f.sr.b + 1);
  add(sheet, 'тексты внутри листа', out.length === 0,
      out.map(t => '"' + t.t + '"').join(', '));
  const ovl = [];
  for (let i = 0; i < f.texts.length; i++)
    for (let j = i + 1; j < f.texts.length; j++) {
      const a = f.texts[i], b = f.texts[j];
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.tp, b.tp);
      if (w > 1 && h > 1) ovl.push('"' + a.t + '" ∩ "' + b.t + '"');
    }
  add(sheet, 'нет наложений текста', ovl.length === 0, ovl.join('; '));
}

const hasText = (f, s) => f.texts.some(t => t.t.includes(s));

// ---------- П-1: план этажа ----------

async function checkPlan(page, D) {
  const S = 'П-1 drawing_80.svg';
  const f = await collect(page, 'drawing_80.svg');
  const K = 60; // px/м

  // 1. Помещения: подпись + площадь + якорь внутри прямоугольника комнаты
  let missing = [], badArea = [], outside = [];
  for (const rm of D.rooms) {
    const label = f.texts.find(t => t.t.includes(rm.name));
    if (!label) { missing.push(rm.name); continue; }
    let area = null;
    let m = label.t.match(/·\s*(\d+)\s*м²/);
    if (m) area = +m[1];
    else { // двухстрочная подпись (Кладовая)
      const x1 = (rm.x - rm.w / 2) * K, x2 = (rm.x + rm.w / 2) * K;
      const y1 = (rm.z - rm.d / 2) * K, y2 = (rm.z + rm.d / 2) * K;
      const tail = f.texts.find(t => /^\d+ м²$/.test(t.t) &&
        t.x >= x1 && t.x <= x2 && t.y >= y1 && t.y <= y2);
      if (tail) area = parseInt(tail.t);
    }
    if (area !== rm.area) badArea.push(rm.name + ': нарисовано ' + area + ', в данных ' + rm.area);
    const rx1 = (rm.x - rm.w / 2) * K, rx2 = (rm.x + rm.w / 2) * K;
    const ry1 = (rm.z - rm.d / 2) * K, ry2 = (rm.z + rm.d / 2) * K;
    if (!(label.x >= rx1 && label.x <= rx2 && label.y >= ry1 && label.y <= ry2))
      outside.push(rm.name);
  }
  add(S, 'помещения подписаны (' + D.rooms.length + ')', missing.length === 0, missing.join(', '));
  add(S, 'площади совпадают с данными', badArea.length === 0, badArea.join('; '));
  add(S, 'якоря подписей внутри комнат', outside.length === 0, outside.join(', '));

  // 2. Перегородки
  const parts = await getLines(page, 'g[stroke="#6b7280"] line');
  add(S, 'перегородок ' + D.partitions.length, parts.length === D.partitions.length,
      'нарисовано ' + parts.length);

  // 3. Окна: количество, ширина, положение — по сторонам света
  const winG = await page.evaluate(() => {
    const g = document.querySelector('g[stroke="#7fb8d8"]');
    return g ? Array.from(g.querySelectorAll('line')).map(l => ({
      a: parseFloat(l.getAttribute('x1')), b: parseFloat(l.getAttribute('y1')),
      c: parseFloat(l.getAttribute('x2')), d: parseFloat(l.getAttribute('y2')) })) : [];
  });
  const walls = { south: [], north: [], west: [], east: [] };
  for (const w of winG) {
    if (w.b === w.d && w.b === 240) walls.south.push(w);
    else if (w.b === w.d && w.b === -240) walls.north.push(w);
    else if (w.a === w.c && w.a === -300) walls.west.push(w);
    else if (w.a === w.c && w.a === 300) walls.east.push(w);
  }
  let winErr = [];
  for (const side of ['south', 'north', 'west', 'east']) {
    const exp = D.windows[side], got = walls[side];
    if (exp.length !== got.length) { winErr.push(side + ': ' + got.length + '≠' + exp.length); continue; }
    const vert = side === 'west' || side === 'east';
    const drawn = got.map(w => ({
      c: ((vert ? w.b + w.d : w.a + w.c) / 2) / K,
      w: (vert ? Math.abs(w.d - w.b) : Math.abs(w.c - w.a)) / K })).sort((p, q) => p.c - q.c);
    const want = exp.map(e => ({ c: e.x, w: e.w })).sort((p, q) => p.c - q.c);
    for (let i = 0; i < want.length; i++)
      if (!near(drawn[i].c, want[i].c, 0.06) || !near(drawn[i].w, want[i].w, 0.06))
        winErr.push(side + '[' + i + ']: центр ' + drawn[i].c.toFixed(2) + '≠' + want[i].c +
                    ', ширина ' + drawn[i].w.toFixed(2) + '≠' + want[i].w);
  }
  const totalWin = Object.values(D.windows).reduce((s, a) => s + a.length, 0);
  add(S, 'окон ' + totalWin + ' (ширины и положение)', winErr.length === 0, winErr.join('; '));

  // 4. Вход: южная стена, x = entrance.offset
  const doors = (await getLines(page, 'g[stroke="#fff"] line')).filter(l => l.y1 === 240 && l.y2 === 240);
  const ent = doors.find(l => near((l.x1 + l.x2) / 2 / K, D.entrance.offset, 0.06));
  add(S, 'вход на южной стене x=' + D.entrance.offset, !!ent &&
      near(Math.abs(ent.x2 - ent.x1) / K, D.entrance.w, 0.06),
      ent ? 'ширина ' + (Math.abs(ent.x2 - ent.x1) / K).toFixed(2) + ' м' : 'не найден');

  // 5. Терраса: прямоугольник по данным
  const tr = await page.evaluate(() => {
    const r = document.querySelector('rect[stroke="#b99a6b"]');
    return r ? { x: +r.getAttribute('x'), y: +r.getAttribute('y'),
                 w: +r.getAttribute('width'), h: +r.getAttribute('height') } : null;
  });
  const T = D.terrace;
  const expTr = { x: (T.x - T.w / 2) * K, y: T.z * K, w: T.w * K, h: T.d * K };
  add(S, 'терраса ' + T.w * T.d + ' м²', !!tr && near(tr.x, expTr.x) && near(tr.y, expTr.y) &&
      near(tr.w, expTr.w) && near(tr.h, expTr.h), JSON.stringify(tr));

  // 6. Подпись уклона навеса = angle из данных
  const wantDeg = (T.canopy.angle * 180 / Math.PI).toFixed(1).replace('.', ',');
  add(S, 'уклон навеса ' + wantDeg + '°', hasText(f, wantDeg + '°'), '');

  checkTexts(S, f);
}

// ---------- Фасады и разрез ----------

async function checkCanopySheet(page, file, sheet, kind, D) {
  const f = await collect(page, file);
  const ref = canopyRef(D);
  const geo = await page.evaluate(() => {
    const rect = Array.from(document.querySelectorAll('rect.roof'))
      .find(r => +r.getAttribute('y') > -4) || null; // плита навеса, не кровля
    const polys = Array.from(document.querySelectorAll('polygon.rooffill, polygon.rfill'))
      .map(p => (p.getAttribute('points') || '').trim().split(/\s+/)
        .map(s => s.split(',').map(Number)));
    const edge = Array.from(document.querySelectorAll('line.ol')).map(l => ({
      y1: +l.getAttribute('y1'), y2: +l.getAttribute('y2'),
      x1: +l.getAttribute('x1'), x2: +l.getAttribute('x2') }));
    const posts = Array.from(document.querySelectorAll('line.post')).map(l => ({
      x: +l.getAttribute('x1'), y1: +l.getAttribute('y1'), y2: +l.getAttribute('y2'),
      dash: (l.getAttribute('stroke-dasharray') || '') !== '' }));
    return {
      rect: rect ? { x: +rect.getAttribute('x'), y: +rect.getAttribute('y'),
                     w: +rect.getAttribute('width'), h: +rect.getAttribute('height') } : null,
      polys, edge, posts,
      red: !!document.querySelector('[stroke="#c0392b"]'),
      title: Array.from(document.querySelectorAll('text')).map(t => t.textContent),
    };
  });

  const t = D.terrace;
  const x1 = t.x - t.w / 2;
  // плита навеса: 4 точки, все |y| < 4 (кровля — с y до −6.05)
  const canopyPoly = geo.polys.find(p => p.length === 4 && p.every(pt => Math.abs(pt[1]) < 4));

  if (kind === 'F-1') {
    const r = geo.rect;
    add(sheet, 'плита навеса: верх ' + Y_WALL.toFixed(2) + ', низ ' + ref.yBottom.toFixed(2),
        !!r && near(r.x, x1) && near(r.w, t.w) && near(r.y, -Y_WALL, 0.01) &&
        near(r.y + r.h, -ref.yBottom, 0.01),
        r ? 'x=' + r.x + ' w=' + r.w + ' y=' + r.y + ' h=' + r.h : 'нет плиты');
    const edge = geo.edge.find(l => near(l.y1, -ref.yEdge, 0.15) && l.y1 === l.y2 && l.x1 === -4.25);
    add(sheet, 'кромка ' + ref.yEdge.toFixed(2), !!edge, edge ? '' : 'линия кромки не найдена');
    const solid = geo.posts.filter(p => !p.dash && p.y1 === -0.4); // стойки навеса (не перила)
    add(sheet, 'стойки до ' + ref.postTop + ' (2 шт.)',
        solid.length === 2 && solid.every(p => near(p.y2, -ref.postTop, 0.01)),
        JSON.stringify(solid));
    add(sheet, 'подпись «навес ' + ref.deg + '°»', hasText(f, 'навес ' + ref.deg + '°'), '');
  } else if (kind === 'F-2') {
    add(sheet, 'навес отсутствует (эталонный лист)', !canopyPoly,
        canopyPoly ? 'найден навес' : '');
  } else {
    const p = canopyPoly;
    const okPoly = !!p &&
      near(p[1][0], ref.zEdge, 0.01) && near(p[2][0], ref.zEdge, 0.01) &&
      near(p[1][1], -ref.yEdge, 0.01) && near(p[2][1], -ref.yBottom, 0.01);
    add(sheet, 'навес: кромка ' + ref.yEdge.toFixed(2) + '/' + ref.yBottom.toFixed(2) +
        ' на z=' + ref.zEdge.toFixed(2), okPoly, JSON.stringify(p));
    add(sheet, 'нет красной пометки', !geo.red, geo.red ? 'найден [stroke="#c0392b"]' : '');
    const label = kind === 'A-A' ? 'навес' : 'навес ' + ref.deg + '°';
    add(sheet, 'подпись «' + label + '»', hasText(f, label), '');
    if (kind === 'A-A' && p)
      add(sheet, 'толщина плиты ' + ref.slabT, near(Math.abs(p[0][1] - p[3][1]), ref.slabT, 0.01), '');
  }

  // размеры по данным (набор зависит от листа)
  const winT = side => D.windows[side].map(w => 'окно ' + Math.round(w.w * 1000));
  const W = fmt(D.outer.w * 1000), H = fmt(D.outer.d * 1000);
  const eave = fmt(Math.round(Y_WALL * 1000)), ridge = fmt(Math.round((Y_WALL + D.roofH) * 1000));
  const over = fmt(Math.round((D.outer.w + 1.2) * 1000)); // 11 200 со свесами
  let need;
  if (kind === 'F-1') need = [over, W, eave, ridge, 'вход ' + Math.round(D.entrance.w * 1000), ...winT('south')];
  else if (kind === 'F-2') need = [over, W, eave, ridge, ...winT('north')];
  else if (kind === 'F-3') need = [H, eave, ridge, ...winT('west')];
  else need = [H, fmt(Math.round(D.wallH * 1000)), ridge, fmt(Math.round(D.foundation.pileDepth * 1000))];
  const lack = need.filter(s => !hasText(f, s));
  add(sheet, 'размеры по данным (' + need.join(', ') + ')', lack.length === 0, 'нет: ' + lack.join(', '));

  checkTexts(sheet, f);
}

// ---------- ФН-1: фундамент ----------

async function checkFoundation(page, D) {
  const S = 'ФН-1 Foundation_Plan.svg';
  const f = await collect(page, 'Foundation_Plan.svg');
  const K = 50; // px/м, центр дома (300,200) в системе группы плана
  const F = D.foundation;

  // 1. Ростверк = размер дома
  const grill = await page.evaluate(() => {
    const r = document.querySelector('rect.grillage');
    return r ? { w: +r.getAttribute('width'), h: +r.getAttribute('height') } : null;
  });
  add(S, 'ростверк ' + fmt(D.outer.w * 1000) + '×' + fmt(D.outer.d * 1000),
      !!grill && near(grill.w, D.outer.w * K) && near(grill.h, D.outer.d * K),
      JSON.stringify(grill));

  // 2. Оси ростверка покрывают все перегородки из данных
  const axes = await getLines(page, 'line.grillage');
  const miss = [];
  for (const p of D.partitions) {
    const vert = p.x1 === p.x2;
    const s = vert ? 300 + p.x1 * K : 200 + p.z1 * K;
    const e = vert ? 200 + p.z1 * K : 300 + p.x1 * K;
    const e2 = vert ? 200 + p.z2 * K : 300 + p.x2 * K;
    const lo = Math.min(e, e2), hi = Math.max(e, e2);
    const ok = axes.some(l => {
      const lv = l.x1 === l.x2;
      if (lv !== vert) return false;
      const pos = vert ? l.x1 : l.y1;
      if (Math.abs(pos - s) > 2) return false;
      const llo = vert ? Math.min(l.y1, l.y2) : Math.min(l.x1, l.x2);
      const lhi = vert ? Math.max(l.y1, l.y2) : Math.max(l.x1, l.x2);
      return llo <= lo + 3 && lhi >= hi - 3;
    });
    if (!ok) miss.push('(' + p.x1 + ',' + p.z1 + ')-(' + p.x2 + ',' + p.z2 + ')');
  }
  add(S, 'оси ростверка покрывают ' + D.partitions.length + ' перегородок',
      miss.length === 0, miss.join('; '));

  // 3. Сваи: количество и шаг ≤ pileSpacing
  const piles = await page.evaluate(() =>
    Array.from(document.querySelectorAll('circle.pile')).map(c => ({
      x: parseFloat(c.getAttribute('cx')), y: parseFloat(c.getAttribute('cy')) })));
  const expected = 37; // периметр 20 + оси 12 + терраса 5 (согласовано при перерисовке Э1)
  add(S, 'свай ' + expected, piles.length === expected, 'нарисовано ' + piles.length);

  const gapPx = F.pileSpacing * K;
  let gapErr = [];
  for (const l of axes) {
    const vert = l.x1 === l.x2;
    const on = piles.filter(p => {
      if (vert) return Math.abs(p.x - l.x1) <= 4 && p.y >= Math.min(l.y1, l.y2) - 1 &&
               p.y <= Math.max(l.y1, l.y2) + 1;
      return Math.abs(p.y - l.y1) <= 4 && p.x >= Math.min(l.x1, l.x2) - 1 &&
             p.x <= Math.max(l.x1, l.x2) + 1;
    }).map(p => vert ? p.y : p.x).sort((a, b) => a - b);
    for (let i = 1; i < on.length; i++)
      if (on[i] - on[i - 1] > gapPx + 1)
        gapErr.push('ось ' + (vert ? 'x=' + l.x1 : 'y=' + l.y1) + ': шаг ' +
                    Math.round(on[i] - on[i - 1]) + 'px > ' + gapPx);
  }
  add(S, 'шаг свай ≤ ' + F.pileSpacing * 1000 + ' мм', gapErr.length === 0, gapErr.join('; '));

  // 4. Надписи по данным фундамента
  const need = [
    'L=' + Math.round(F.pileDepth * 1000),
    'Ø' + Math.round(F.pileDiameter * 1000),
    Math.round(F.grillageWidth * 1000) + '×' + Math.round(F.grillageHeight * 1000),
    '+' + D.foundationH.toFixed(3),
    fmt(Math.round(F.pileSpacing * 1000)),
    fmt(D.outer.w * 1000), fmt(D.outer.d * 1000),
  ];
  const lack = need.filter(s => !hasText(f, s));
  add(S, 'надписи по данным (' + need.join(', ') + ')', lack.length === 0, 'нет: ' + lack.join(', '));

  checkTexts(S, f);
}

// ---------- запуск ----------

(async () => {
  const D = loadData();
  const ref = canopyRef(D);
  console.log('Данные: ' + D.name + ' ' + D.area + ' м² | эталон навеса: верх ' +
              Y_WALL + ', кромка ' + ref.yEdge.toFixed(3) + '/' + ref.yBottom.toFixed(3) +
              ', стойки ' + ref.postTop + ', угол ' + ref.deg + '°\n');

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1400 } });

  const sheets = [
    ['П-1', () => checkPlan(page, D)],
    ['Ф-1', () => checkCanopySheet(page, 'drawing_80_F-1.svg', 'Ф-1 drawing_80_F-1.svg', 'F-1', D)],
    ['Ф-2', () => checkCanopySheet(page, 'drawing_80_F-2.svg', 'Ф-2 drawing_80_F-2.svg', 'F-2', D)],
    ['Ф-3', () => checkCanopySheet(page, 'drawing_80_F-3.svg', 'Ф-3 drawing_80_F-3.svg', 'F-3', D)],
    ['Р-1', () => checkCanopySheet(page, 'drawing_80_A-A.svg', 'Р-1 drawing_80_A-A.svg', 'A-A', D)],
    ['ФН-1', () => checkFoundation(page, D)],
  ];
  for (const [name, fn] of sheets) {
    const before = results.length;
    try { await fn(); } catch (e) { add(name, 'выполнение проверки', false, e.message); }
    for (const r of results.slice(before))
      console.log('  ' + (r.ok ? '✅' : '❌') + ' ' + r.check + (r.ok ? '' : '  ← ' + r.detail));
    console.log('');
  }
  await browser.close();

  const bad = results.filter(r => !r.ok);
  console.log('=== ИТОГ: ' + (results.length - bad.length) + '/' + results.length + ' проверок ОК ===');
  if (bad.length) {
    console.log('Расхождений: ' + bad.length);
    for (const r of bad) console.log('  ❌ [' + r.sheet + '] ' + r.check + ' ← ' + r.detail);
    process.exit(1);
  }
})().catch(e => {
  console.error('Ошибка запуска:', e.message);
  if (/playwright/i.test(e.message)) console.error('Подсказка: npm i playwright');
  process.exit(2);
});
