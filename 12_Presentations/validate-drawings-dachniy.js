// validate-drawings-dachniy.js — валидатор комплекта чертежей «Дачный» (Ф4)
//
// Зеркало validate-drawings-uyutnyi.js (эталон — validate-drawings.js,
// «Семейный», 41 проверка), но источник истины — project-data_dachniy.js
// + производные из js/structure.js:
//   - 3D_Model/data/project-data_dachniy.js (5 помещений, 7 окон, 21 свая)
//   - 3D_Model/js/structure.js (levels, canopyAngle, pileLayout)
// Отличия от зеркала «Уютный» (хардкоды заменены данными):
//   - сваи ФН-1: раскладка pileLayout (21), а не 31;
//   - наружная дверь 1: вход south x=0.895 (правка 1.29 — terrace.exit
//     удалён, ступени и проём ограждения у входа): Ф-1 подпись «вход 900»,
//     Ф-2 (север) — без двери;
//   - площади комнат дробные (27.09 и т.п.) — парсятся как есть;
//   - штамп ФН-1: номинал округлён (52.04, правило 1.30).
// Листы (генераторы: make-plan.js для П-1, make-drawings.js для Ф-1…ФН-1):
//   П-1 drawing_52.svg        Ф-1 drawing_52_F-1.svg   Ф-2 drawing_52_F-2.svg
//   Ф-3 drawing_52_F-3.svg    Р-1 drawing_52_A-A.svg   ФН-1 Foundation_Plan_52.svg
//
// Запуск:  node validate-drawings-dachniy.js        (нужен Playwright)
// Код возврата: 0 — 41/41 ОК, 1 — есть расхождения.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const results = [];
function add(sheet, check, ok, detail) {
  results.push({ sheet, check, ok, detail: detail || '' });
}

// ---------- данные и производные ----------

function loadData() {
  const p = path.join(DIR, '..', '3D_Model', 'data', 'project-data_dachniy.js');
  return new Function(fs.readFileSync(p, 'utf8').replace(/export\s+default/, 'return'))();
}
function loadStructure() {
  const p = path.join(DIR, '..', '3D_Model', 'js', 'structure.js');
  const src = fs.readFileSync(p, 'utf8')
    .replace(/export\s+default/, 'const __default =')
    .replace(/^export /gm, '');
  return new Function(src + '\nreturn { levels, canopyAngle, pileLayout };')();
}

const D = loadData();
const S = loadStructure();
const lv = S.levels(D);

const yFloor = lv.yFloor;              // 0.65
const yEave  = lv.yEave;               // 3.55
const yRidge = lv.yRidge;              // 6.15
const ang    = lv.canopyAngle;         // 0.15 рад
const deg    = (ang * 180 / Math.PI).toFixed(1).replace('.', ','); // 8,6
const hw = D.outer.w / 2, hd = D.outer.d / 2;
const t = D.terrace;
const slabT = 0.14;
const zEdge = t.z + t.d / 2 + 0.1 + (t.d + 0.15 + 0.3) / 2;       // 6.29
const yEdge = yEave - (zEdge - hd) * Math.tan(ang);
const yBot  = yEdge - slabT;
const postTop = yEave - (t.z + t.d - hd) * Math.tan(ang)          // model.js §314–316
              - slabT / Math.cos(ang) + 0.05;
const layout = S.pileLayout(D);                                    // оси + сваи
const areaSum = D.rooms.reduce((s, r) => s + r.area, 0);
const nominal = Math.round(areaSum * 100) / 100;                   // штамп: 52.04

// дверь южного фасада — копия логики make-drawings.js (ex)
const ex = t.exit
  ? { x: t.exit.x, w: t.exit.w, h: t.exit.h, word: 'выход' }
  : (D.entrance.wall === 'south'
      ? { x: D.entrance.offset, w: D.entrance.w, h: D.entrance.h, word: 'вход' }
      : null);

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

async function checkPlan(page) {
  const S1 = 'П-1 drawing_52.svg';
  const f = await collect(page, 'drawing_52.svg');
  const K = 60; // px/м (make-plan.js)
  const NS = hd * K, EW = hw * K;

  // 1. Помещения: подпись + площадь + якорь внутри прямоугольника комнаты
  // (площади дробные: 27.09 — парсим «как есть», правило 1.30 не при чём)
  let missing = [], badArea = [], outside = [];
  for (const rm of D.rooms) {
    const label = f.texts.find(t => t.t.includes(rm.name) && /·\s*[\d.]+\s*м²/.test(t.t));
    if (!label) { missing.push(rm.name); continue; }
    const m = label.t.match(/·\s*([\d.]+)\s*м²/);
    const area = m ? +m[1] : null;
    if (area == null || Math.abs(area - rm.area) > 0.005)
      badArea.push(rm.name + ': нарисовано ' + area + ', в данных ' + rm.area);
    const rx1 = (rm.x - rm.w / 2) * K, rx2 = (rm.x + rm.w / 2) * K;
    const ry1 = (rm.z - rm.d / 2) * K, ry2 = (rm.z + rm.d / 2) * K;
    if (!(label.x >= rx1 && label.x <= rx2 && label.y >= ry1 && label.y <= ry2))
      outside.push(rm.name);
  }
  add(S1, 'помещения подписаны (' + D.rooms.length + ')', missing.length === 0, missing.join(', '));
  add(S1, 'площади совпадают с данными', badArea.length === 0, badArea.join('; '));
  add(S1, 'якоря подписей внутри комнат', outside.length === 0, outside.join(', '));

  // 2. Перегородки
  const parts = await getLines(page, 'g[stroke="#6b7280"] line');
  add(S1, 'перегородок ' + D.partitions.length, parts.length === D.partitions.length,
      'нарисовано ' + parts.length);

  // 3. Окна: количество, ширина, положение — по сторонам света (стены ±NS/±EW)
  const winG = await page.evaluate(() => {
    const g = document.querySelector('g[stroke="#7fb8d8"]');
    return g ? Array.from(g.querySelectorAll('line')).map(l => ({
      a: parseFloat(l.getAttribute('x1')), b: parseFloat(l.getAttribute('y1')),
      c: parseFloat(l.getAttribute('x2')), d: parseFloat(l.getAttribute('y2')) })) : [];
  });
  const walls = { south: [], north: [], west: [], east: [] };
  for (const w of winG) {
    if (near(w.b, NS) && near(w.d, NS)) walls.south.push(w);
    else if (near(w.b, -NS) && near(w.d, -NS)) walls.north.push(w);
    else if (near(w.a, -EW) && near(w.c, -EW)) walls.west.push(w);
    else if (near(w.a, EW) && near(w.c, EW)) walls.east.push(w);
  }
  let winErr = [];
  for (const side of ['south', 'north', 'west', 'east']) {
    const exp = D.windows[side] || [], got = walls[side];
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
  add(S1, 'окон ' + totalWin + ' (ширины и положение)', winErr.length === 0, winErr.join('; '));

  // 4. Наружные двери: вход (entrance) + выход (terrace.exit, если есть).
  //    У «Дачный» exit удалён (правка 1.29) — ровно 1 наружная дверь: вход south.
  const doors = await getLines(page, 'g[stroke="#fff"] line');
  const doorErr = [];
  const eWall = D.entrance.wall;
  const eHoriz = eWall === 'north' || eWall === 'south';
  const ePos = eWall === 'north' ? -NS : eWall === 'south' ? NS :
               eWall === 'west' ? -EW : EW;
  const ent = doors.find(l => eHoriz
    ? near(l.y1, ePos) && near(l.y2, ePos) && near((l.x1 + l.x2) / 2 / K, D.entrance.offset, 0.06)
    : near(l.x1, ePos) && near(l.x2, ePos) && near((l.y1 + l.y2) / 2 / K, D.entrance.offset, 0.06));
  const entW = ent ? (eHoriz ? Math.abs(ent.x2 - ent.x1) : Math.abs(ent.y2 - ent.y1)) / K : null;
  if (!ent || !near(entW, D.entrance.w, 0.06))
    doorErr.push('вход (' + eWall + '): не найден или ширина ≠ ' + D.entrance.w);
  const ext = doors.filter(l =>
    (near(l.y1, -NS) && near(l.y2, -NS)) || (near(l.y1, NS) && near(l.y2, NS)) ||
    (near(l.x1, -EW) && near(l.x2, -EW)) || (near(l.x1, EW) && near(l.x2, EW)));
  const expExt = 1 + (t.exit ? 1 : 0);
  if (ext.length !== expExt) doorErr.push('наружных дверей ' + ext.length + ' ≠ ' + expExt);
  if (t.exit) {
    const out = doors.find(l => near(l.y1, NS) && near(l.y2, NS) &&
                                near((l.x1 + l.x2) / 2 / K, t.exit.x, 0.06));
    if (!out || !near(Math.abs(out.x2 - out.x1) / K, t.exit.w, 0.06))
      doorErr.push('выход: не найден или ширина ≠ ' + t.exit.w);
  }
  add(S1, 'наружная дверь ' + expExt + ': вход ' + eWall + ' x=' + D.entrance.offset +
      (t.exit ? ' + выход x=' + t.exit.x : ' (выхода на террасу нет)'),
      doorErr.length === 0, doorErr.join('; '));

  // 5. Терраса: прямоугольник по данным
  const tr = await page.evaluate(() => {
    const r = document.querySelector('rect[stroke="#b99a6b"]');
    return r ? { x: +r.getAttribute('x'), y: +r.getAttribute('y'),
                 w: +r.getAttribute('width'), h: +r.getAttribute('height') } : null;
  });
  const expTr = { x: (t.x - t.w / 2) * K, y: t.z * K, w: t.w * K, h: t.d * K };
  add(S1, 'терраса ' + +(t.w * t.d).toFixed(1) + ' м²', !!tr && near(tr.x, expTr.x) && near(tr.y, expTr.y) &&
      near(tr.w, expTr.w) && near(tr.h, expTr.h), JSON.stringify(tr));

  // 6. Подпись уклона навеса = angle из данных
  add(S1, 'уклон навеса ' + deg + '°', hasText(f, deg + '°'), '');

  checkTexts(S1, f);
}

// ---------- Фасады и разрез ----------

async function checkCanopySheet(page, file, sheet, kind) {
  const f = await collect(page, file);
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
      door: !!document.querySelector('rect.door'),
      red: !!document.querySelector('[stroke="#c0392b"]'),
    };
  });

  const x1 = t.x - t.w / 2;
  // плита навеса: 4 точки, все |y| < 4 (кровля — с y до −6.15)
  const canopyPoly = geo.polys.find(p => p.length === 4 && p.every(pt => Math.abs(pt[1]) < 4));

  if (kind === 'F-1') {
    const r = geo.rect;
    add(sheet, 'плита навеса: верх ' + yEave.toFixed(2) + ', низ ' + yBot.toFixed(2),
        !!r && near(r.x, x1) && near(r.w, t.w) && near(r.y, -yEave) &&
        near(r.y + r.h, -yBot),
        r ? 'x=' + r.x + ' w=' + r.w + ' y=' + r.y + ' h=' + r.h : 'нет плиты');
    const edge = geo.edge.find(l => l.y1 === l.y2 && near(l.y1, -yEdge, 0.02) &&
                                    near(l.x1, x1) && near(l.x2, -x1));
    add(sheet, 'кромка ' + yEdge.toFixed(2), !!edge, edge ? '' : 'линия кромки не найдена');
    const solid = geo.posts.filter(p => !p.dash && p.y1 === -0.4); // стойки навеса (не перила)
    add(sheet, 'стойки до ' + postTop.toFixed(3) + ' (2 шт.)',
        solid.length === 2 && solid.every(p => near(p.y2, -postTop, 0.01)),
        JSON.stringify(solid));
    add(sheet, 'подпись «навес ' + deg + '°»', hasText(f, 'навес ' + deg + '°'), '');
  } else if (kind === 'F-2') {
    // у «Дачный» вход на юге: на северном фасаде нет ни навеса, ни двери
    add(sheet, 'навес и дверь отсутствуют (вход на юге)', !canopyPoly && !geo.rect && !geo.door,
        canopyPoly ? 'найден навес' : geo.door ? 'найдена дверь' : '');
  } else {
    const p = canopyPoly;
    const okPoly = !!p &&
      near(p[1][0], zEdge) && near(p[2][0], zEdge) &&
      near(p[1][1], -yEdge) && near(p[2][1], -yBot);
    add(sheet, 'навес: кромка ' + yEdge.toFixed(2) + '/' + yBot.toFixed(2) +
        ' на z=' + zEdge.toFixed(2), okPoly, JSON.stringify(p));
    add(sheet, 'нет красной пометки', !geo.red, geo.red ? 'найден [stroke="#c0392b"]' : '');
    const label = kind === 'A-A' ? 'навес' : 'навес ' + deg + '°';
    add(sheet, 'подпись «' + label + '»', hasText(f, label), '');
    if (kind === 'A-A' && p)
      add(sheet, 'толщина плиты ' + slabT, near(Math.abs(p[0][1] - p[3][1]), slabT), '');
  }

  // размеры по данным (набор зависит от листа)
  const winT = side => (D.windows[side] || []).map(w => 'окно ' + Math.round(w.w * 1000));
  const W = fmt(Math.round(D.outer.w * 1000)), H = fmt(Math.round(D.outer.d * 1000));
  const eave = fmt(Math.round(yEave * 1000)), ridge = fmt(Math.round(yRidge * 1000));
  const over = fmt(Math.round((D.outer.w + 1.2) * 1000)); // 9 970 со свесами
  let need;
  if (kind === 'F-1') need = [over, W, eave, ridge,
      ...(ex ? [ex.word + ' ' + Math.round(ex.w * 1000)] : []), ...winT('south')];
  else if (kind === 'F-2') need = [over, W, eave, ridge, ...winT('north')]; // без «вход»
  else if (kind === 'F-3') need = [H, eave, ridge, ...winT('west')];
  else need = [H, fmt(Math.round((yEave - yFloor) * 1000)), ridge,
      fmt(Math.round(D.foundation.pileDepth * 1000))];
  const lack = need.filter(s => !hasText(f, s));
  add(sheet, 'размеры по данным (' + need.join(', ') + ')', lack.length === 0, 'нет: ' + lack.join(', '));

  checkTexts(sheet, f);
}

// ---------- ФН-1: фундамент ----------

async function checkFoundation(page) {
  const S1 = 'ФН-1 Foundation_Plan_52.svg';
  const f = await collect(page, 'Foundation_Plan_52.svg');
  const K = 50; // px/м, центр дома (300,200) в системе группы плана
  const F = D.foundation;

  // 1. Ростверк = размер дома
  const grill = await page.evaluate(() => {
    const r = document.querySelector('rect.grillage');
    return r ? { w: +r.getAttribute('width'), h: +r.getAttribute('height') } : null;
  });
  add(S1, 'ростверк ' + fmt(Math.round(D.outer.w * 1000)) + '×' + fmt(Math.round(D.outer.d * 1000)),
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
  add(S1, 'оси ростверка покрывают ' + D.partitions.length + ' перегородок',
      miss.length === 0, miss.join('; '));

  // 3. Сваи: количество = раскладке structure.js (21, не 31 как «Уютный»)
  const piles = await page.evaluate(() =>
    Array.from(document.querySelectorAll('circle.pile')).map(c => ({
      x: parseFloat(c.getAttribute('cx')), y: parseFloat(c.getAttribute('cy')) })));
  const expected = layout.piles.length;
  add(S1, 'свай ' + expected, piles.length === expected, 'нарисовано ' + piles.length);

  // 4. Шаг свай по осям перегородок ≤ pileSpacing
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
  add(S1, 'шаг свай ≤ ' + F.pileSpacing * 1000 + ' мм', gapErr.length === 0, gapErr.join('; '));

  // 5. Надписи по данным фундамента + штамп (номинал округлён, правило 1.30)
  const need = [
    'L=' + Math.round(F.pileDepth * 1000),
    'Ø' + Math.round(F.pileDiameter * 1000),
    Math.round(F.grillageWidth * 1000) + '×' + Math.round(F.grillageHeight * 1000),
    '+' + D.foundationH.toFixed(3),
    fmt(Math.round(F.pileSpacing * 1000)),
    fmt(Math.round(D.outer.w * 1000)), fmt(Math.round(D.outer.d * 1000)),
    '«' + D.name + '» ' + nominal + ' м²',
  ];
  const lack = need.filter(s => !hasText(f, s));
  add(S1, 'надписи по данным (' + need.join(', ') + ')', lack.length === 0, 'нет: ' + lack.join(', '));

  checkTexts(S1, f);
}

// ---------- запуск ----------

(async () => {
  console.log('Данные: ' + D.name + ' | отм. ' + yFloor + '/' + yEave + '/' + yRidge +
              ' | навес: кромка ' + yEdge.toFixed(3) + '/' + yBot.toFixed(3) +
              ', стойки ' + postTop.toFixed(3) + ', угол ' + deg + '°\n');

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1400 } });

  const sheets = [
    ['П-1', () => checkPlan(page)],
    ['Ф-1', () => checkCanopySheet(page, 'drawing_52_F-1.svg', 'Ф-1 drawing_52_F-1.svg', 'F-1')],
    ['Ф-2', () => checkCanopySheet(page, 'drawing_52_F-2.svg', 'Ф-2 drawing_52_F-2.svg', 'F-2')],
    ['Ф-3', () => checkCanopySheet(page, 'drawing_52_F-3.svg', 'Ф-3 drawing_52_F-3.svg', 'F-3')],
    ['Р-1', () => checkCanopySheet(page, 'drawing_52_A-A.svg', 'Р-1 drawing_52_A-A.svg', 'A-A')],
    ['ФН-1', () => checkFoundation(page)],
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
