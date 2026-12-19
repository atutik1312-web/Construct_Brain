// validate-plan-dachniy.js — валидатор плана П-1 проекта «Дачный» (Ф1 дорожной карты)
//
// ЗЕРКАЛО эталона validate-plan.js (по прецеденту validate-drawings-uyutnyi.js):
// свои данные/лист, свои чеки по номиналу проекта; механика проверок та же.
// Сверяет лист 12_Presentations/drawing_52.svg с источником истины
// 3D_Model/data/project-data_dachniy.js (бриф: 10_Projects/10_09_Бриф_...):
//   уровень данных: площади/пересечения/двери в стенах/окна в комнатах/проходимость
//   уровень листа:  подписи, перегородки, двери, окна, терраса, тексты
//
// Запуск:  node 12_Presentations/validate-plan-dachniy.js   (нужен Playwright: npm i playwright)
// Код возврата: 0 — план согласован, 1 — есть расхождения.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const results = [];
const add = (sec, check, ok, detail) => results.push({ sec, check, ok, detail: detail || '' });

const K = 60; // px/м — как в make-plan.js
const sx = x => +(x * K).toFixed(1);
const sz = z => +(z * K).toFixed(1);
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1.5 : tol);

function loadData() {
  const p = path.join(DIR, '..', '3D_Model', 'data', 'project-data_dachniy.js');
  return new Function(fs.readFileSync(p, 'utf8').replace(/export\s+default/, 'return'))();
}

const box = r => ({ x1: r.x - r.w / 2, x2: r.x + r.w / 2, z1: r.z - r.d / 2, z2: r.z + r.d / 2 });

// ---------- уровень данных ----------

function dataChecks(D) {
  const S = 'данные';
  const hw = D.outer.w / 2, hd = D.outer.d / 2;

  // 1. помещения: количество и сумма площадей (бриф §5: 5 / 52,04 м²)
  const sum = D.rooms.reduce((s, r) => s + r.area, 0);
  add(S, 'помещений 5, сумма 52,04 м²',
      D.rooms.length === 5 && Math.abs(sum - 52.04) < 0.005,
      D.rooms.length + ' шт., ' + sum.toFixed(2) + ' м²');
  const dev = Math.abs(sum - D.area) / D.area * 100;
  add(S, 'отклонение от общей ≤ 5 %', dev <= 5, dev.toFixed(2) + ' %');

  // 2. прямоугольники не пересекаются и внутри габарита
  let overl = [], outside = [];
  for (let i = 0; i < D.rooms.length; i++)
    for (let j = i + 1; j < D.rooms.length; j++) {
      const a = box(D.rooms[i]), b = box(D.rooms[j]);
      if (Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 1e-9 &&
          Math.min(a.z2, b.z2) - Math.max(a.z1, b.z1) > 1e-9)
        overl.push(D.rooms[i].name + ' ∩ ' + D.rooms[j].name);
    }
  for (const r of D.rooms) { const b = box(r);
    if (b.x1 < -hw - 1e-9 || b.x2 > hw + 1e-9 || b.z1 < -hd - 1e-9 || b.z2 > hd + 1e-9)
      outside.push(r.name); }
  add(S, 'комнаты не пересекаются и внутри габарита', !overl.length && !outside.length,
      [...overl, ...outside].join('; '));

  // 3. двери строго внутри своих перегородок
  let dErr = [];
  D.partitions.forEach((p, i) => {
    const vert = p.x1 === p.x2;
    const len = vert ? Math.abs(p.z2 - p.z1) : Math.abs(p.x2 - p.x1);
    (p.doors || []).forEach((d, k) => {
      if (d.offset < -1e-9 || d.offset + d.w > len + 1e-9)
        dErr.push(`P${i + 1}.дверь${k + 1}: ${d.offset}+${d.w} > ${len}`);
      if (d.w <= 0) dErr.push(`P${i + 1}.дверь${k + 1}: ширина ${d.w}`);
    });
  });
  add(S, 'двери внутри перегородок (offset ± w/2 в пределах стены)', !dErr.length, dErr.join('; '));

  // 4. вход внутри своей стены
  const e = D.entrance;
  const horizE = e.wall === 'north' || e.wall === 'south';
  const lim = horizE ? hw : hd;
  add(S, `вход на стене ${e.wall} внутри габарита (offset ${e.offset})`,
      e.offset - e.w / 2 > -lim - 1e-9 && e.offset + e.w / 2 < lim + 1e-9);

  // 5. окна: каждое — в пределах комнаты, стоящей у этой стены
  let wErr = [];
  const walls = {
    south: { pos: hd,  vert: false, edge: 'z2' }, north: { pos: -hd, vert: false, edge: 'z1' },
    west:  { pos: -hw, vert: true,  edge: 'x1' }, east:  { pos: hw,  vert: true,  edge: 'x2' }
  };
  for (const [side, W] of Object.entries(walls)) {
    for (const w of D.windows[side] || []) {
      const a = w.x - w.w / 2, b = w.x + w.w / 2;
      const hosts = D.rooms.filter(r => {
        const B = box(r);
        if (Math.abs(B[W.edge] - W.pos) > 0.05) return false;   // комната стоит у стены
        return W.vert ? (a >= B.z1 - 1e-6 && b <= B.z2 + 1e-6)
                      : (a >= B.x1 - 1e-6 && b <= B.x2 + 1e-6);
      });
      if (hosts.length !== 1)
        wErr.push(`${side}[${w.x}]: в комнате-хозяине ${hosts.length} (${hosts.map(r => r.name).join(',')})`);
    }
  }
  add(S, `окон ${Object.values(D.windows).reduce((s, a) => s + a.length, 0)} — каждое в своей комнате`,
      !wErr.length, wErr.join('; '));

  // 6. проёмы одной стены не пересекаются (окна, вход и дверь выхода на террасу)
  let xErr = [];
  for (const [side, W] of Object.entries(walls)) {
    const iv = (D.windows[side] || []).map(w => [w.x - w.w / 2, w.x + w.w / 2, 'окно']);
    if ((e.wall === side)) iv.push([e.offset - e.w / 2, e.offset + e.w / 2, 'вход']);
    const ex = D.terrace && D.terrace.present && D.terrace.exit;
    if (side === 'south' && ex)
      iv.push([ex.x - ex.w / 2, ex.x + ex.w / 2, 'выход']);
    iv.sort((p, q) => p[0] - q[0]);
    for (let i = 1; i < iv.length; i++)
      if (iv[i][0] < iv[i - 1][1] - 1e-9)
        xErr.push(`${side}: ${iv[i - 1][2]}[${iv[i - 1]}] ∩ ${iv[i][2]}`);
  }
  add(S, 'проёмы стен не пересекаются', !xErr.length, xErr.join('; '));

  // 7. ПРОХОДИМОСТЬ: от входа через двери — во все 5 комнат
  const TOL = 0.35; // зазор «комната — стена» (допуск на толщину перегородки)
  const edges = [];
  let aErr = [];
  D.partitions.forEach((p, i) => {
    const vert = p.x1 === p.x2;
    (p.doors || []).forEach((d, k) => {
      const len = vert ? Math.abs(p.z2 - p.z1) : Math.abs(p.x2 - p.x1);
      const sgn = vert ? Math.sign(p.z2 - p.z1) : Math.sign(p.x2 - p.x1);
      const a0 = (vert ? p.z1 : p.x1) + sgn * d.offset;
      const b0 = a0 + sgn * d.w;
      const lo = Math.min(a0, b0), hi = Math.max(a0, b0);
      const side1 = [], side2 = [];
      D.rooms.forEach((r, i2) => {
        const B = box(r);
        const inRange = vert ? (lo >= B.z1 - 1e-6 && hi <= B.z2 + 1e-6)
                             : (lo >= B.x1 - 1e-6 && hi <= B.x2 + 1e-6);
        if (!inRange) return;
        if (vert) {
          if (Math.abs(B.x2 - p.x1) <= TOL) side1.push(i2);
          if (Math.abs(B.x1 - p.x1) <= TOL) side2.push(i2);
        } else {
          if (Math.abs(B.z2 - p.z1) <= TOL) side1.push(i2);
          if (Math.abs(B.z1 - p.z1) <= TOL) side2.push(i2);
        }
      });
      if (side1.length === 1 && side2.length === 1 && side1[0] !== side2[0])
        edges.push([side1[0], side2[0]]);
      else aErr.push(`P${i + 1}.дверь${k + 1}: стороны [${side1}] / [${side2}]`);
    });
  });
  // вход: outside ↔ комната у стены входа
  const inA = e.offset - e.w / 2, inB = e.offset + e.w / 2;
  const entHost = D.rooms.map((r, i) => ({ r, i })).filter(({ r }) => {
    const B = box(r);
    const edgePos = e.wall === 'north' ? B.z1 : e.wall === 'south' ? B.z2 :
                    e.wall === 'west' ? B.x1 : B.x2;
    const wallPos = e.wall === 'north' ? -hd : e.wall === 'south' ? hd :
                    e.wall === 'west' ? -hw : hw;
    if (Math.abs(edgePos - wallPos) > 0.05) return false;
    return horizE ? (inA >= B.x1 - 1e-6 && inB <= B.x2 + 1e-6)
                  : (inA >= B.z1 - 1e-6 && inB <= B.z2 + 1e-6);
  }).map(({ i }) => i);
  if (entHost.length === 1) edges.push(['outside', entHost[0]]);
  else aErr.push(`вход: хозяин комнаты ${entHost.length}`);

  // BFS от «снаружи»
  const adj = new Map();
  const link = (a, b) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b); adj.get(b).push(a);
  };
  edges.forEach(([a, b]) => link(a, b));
  const seen = new Set(['outside']);
  const queue = ['outside'];
  while (queue.length) {
    const n = queue.shift();
    for (const m of adj.get(n) || []) if (!seen.has(m)) { seen.add(m); queue.push(m); }
  }
  const reached = D.rooms.map((r, i) => i).filter(i => seen.has(i));
  add(S, 'проходимость: вход → прихожая → все 5 комнат',
      !aErr.length && reached.length === D.rooms.length,
      aErr.length ? aErr.join('; ') : 'достигнуто ' + reached.length + '/' + D.rooms.length);
}

// ---------- уровень листа (Playwright) ----------

async function collect(page) {
  await page.goto('file:///' + path.join(DIR, 'drawing_52.svg').replace(/\\/g, '/'));
  await page.waitForTimeout(250);
  return page.evaluate(() => {
    const svg = document.querySelector('svg');
    const sr = svg.getBoundingClientRect();
    const texts = Array.from(document.querySelectorAll('text')).map(t => {
      const r = t.getBoundingClientRect();
      return { t: t.textContent, l: r.left, tp: r.top, r: r.right, b: r.bottom,
               x: parseFloat(t.getAttribute('x')), y: parseFloat(t.getAttribute('y')) };
    });
    const lines = sel => Array.from(document.querySelectorAll(sel)).map(l => ({
      x1: +l.getAttribute('x1'), y1: +l.getAttribute('y1'),
      x2: +l.getAttribute('x2'), y2: +l.getAttribute('y2') }));
    const e = document.querySelector('rect[stroke="#b99a6b"]');
    return { sr: { l: sr.left, t: sr.top, r: sr.right, b: sr.bottom }, texts,
      parts: lines('g[stroke="#6b7280"] line'),
      doors: lines('g[stroke="#fff"] line'),
      wins: lines('g[stroke="#7fb8d8"] line'),
      terrace: e ? { x: +e.getAttribute('x'), y: +e.getAttribute('y'),
                     w: +e.getAttribute('width'), h: +e.getAttribute('height') } : null };
  });
}

// сопоставление отрезков (направление не важно)
function matchSeg(exp, act, used, tol) {
  for (let i = 0; i < act.length; i++) {
    if (used[i]) continue;
    const a = act[i];
    const f = (p, q) => Math.abs(p.x1 - q[0]) <= tol && Math.abs(p.y1 - q[1]) <= tol &&
                        Math.abs(p.x2 - q[2]) <= tol && Math.abs(p.y2 - q[3]) <= tol;
    if (f(a, exp) || f({ x1: a.x2, y1: a.y2, x2: a.x1, y2: a.y1 }, exp)) { used[i] = true; return true; }
  }
  return false;
}

function expectedDoors(D) {
  const hw = D.outer.w / 2, hd = D.outer.d / 2;
  const out = [];
  const e = D.entrance;
  const horiz = e.wall === 'north' || e.wall === 'south';
  const wp = e.wall === 'north' ? -hd : e.wall === 'south' ? hd : e.wall === 'west' ? -hw : hw;
  const a = e.offset - e.w / 2, b = e.offset + e.w / 2;
  out.push(horiz ? [sx(a), sz(wp), sx(b), sz(wp)] : [sx(wp), sz(a), sx(wp), sz(b)]);
  // дверь выхода на террасу (южная стена)
  const ex = D.terrace && D.terrace.present && D.terrace.exit;
  if (ex) out.push([sx(ex.x - ex.w / 2), sz(hd), sx(ex.x + ex.w / 2), sz(hd)]);
  D.partitions.forEach(p => {
    const vert = p.x1 === p.x2;
    const sgn = vert ? Math.sign(p.z2 - p.z1) : Math.sign(p.x2 - p.x1);
    (p.doors || []).forEach(d => {
      const a1 = (vert ? p.z1 : p.x1) + sgn * d.offset;
      const a2 = a1 + sgn * d.w;
      out.push(vert ? [sx(p.x1), sz(a1), sx(p.x1), sz(a2)]
                    : [sx(a1), sz(p.z1), sx(a2), sz(p.z1)]);
    });
  });
  return out;
}

async function sheetChecks(page, D) {
  const S = 'лист П-1';
  const hw = D.outer.w / 2, hd = D.outer.d / 2;
  const f = await collect(page);

  // подписи: имя + площадь (дробная — 27.09), якорь внутри комнаты
  let miss = [], badArea = [], outsideRoom = [];
  for (const r of D.rooms) {
    const label = f.texts.find(t => t.t.includes(r.name) && /·\s*[\d.]+\s*м²/.test(t.t));
    if (!label) { miss.push(r.name); continue; }
    const m = label.t.match(/·\s*([\d.]+)\s*м²/);
    if (Math.abs(+m[1] - r.area) > 0.005) badArea.push(`${r.name}: ${m[1]} ≠ ${r.area}`);
    const B = { x1: sx(r.x - r.w / 2), x2: sx(r.x + r.w / 2),
                z1: sz(r.z - r.d / 2), z2: sz(r.z + r.d / 2) };
    if (!(label.x >= B.x1 && label.x <= B.x2 && label.y >= B.z1 && label.y <= B.z2))
      outsideRoom.push(r.name);
  }
  add(S, `подписи ${D.rooms.length} комнат с площадями`, !miss.length && !badArea.length,
      [...miss, ...badArea].join('; '));
  add(S, 'якоря подписей внутри своих комнат', !outsideRoom.length, outsideRoom.join(', '));

  // перегородки: количество и координаты
  add(S, `перегородок ${D.partitions.length}`, f.parts.length === D.partitions.length,
      'нарисовано ' + f.parts.length);
  const usedP = new Array(f.parts.length).fill(false);
  const lackP = D.partitions.filter(p =>
    !matchSeg([sx(p.x1), sz(p.z1), sx(p.x2), sz(p.z2)], f.parts, usedP, 1.5));
  add(S, 'перегородки по координатам данных', !lackP.length,
      lackP.map(p => `(${p.x1},${p.z1})→(${p.x2},${p.z2})`).join('; '));

  // двери: вход (+ выход на террасу, если он задан отдельно) + двери перегородок
  const expD = expectedDoors(D);
  const hasExit = !!(D.terrace && D.terrace.present && D.terrace.exit);
  add(S, `дверей ${expD.length} ${hasExit ? '(с входной и выходом)' : '(с входной)'}`,
      f.doors.length === expD.length,
      'нарисовано ' + f.doors.length);
  const usedD = new Array(f.doors.length).fill(false);
  const lackD = expD.filter(e => !matchSeg(e, f.doors, usedD, 1.5));
  add(S, 'двери по координатам данных', !lackD.length, JSON.stringify(lackD));

  // окна: по сторонам света, центры и ширины
  const hw2 = D.outer.w / 2, hd2 = D.outer.d / 2;
  const sideOf = l => {
    if (l.y1 === l.y2 && Math.abs(l.y1 - sz(hd2)) < 0.01) return 'south';
    if (l.y1 === l.y2 && Math.abs(l.y1 - sz(-hd2)) < 0.01) return 'north';
    if (l.x1 === l.x2 && Math.abs(l.x1 - sx(-hw2)) < 0.01) return 'west';
    if (l.x1 === l.x2 && Math.abs(l.x1 - sx(hw2)) < 0.01) return 'east';
    return null;
  };
  const got = { south: [], north: [], west: [], east: [] };
  let unknown = 0;
  for (const l of f.wins) {
    const s = sideOf(l);
    if (!s) { unknown++; continue; }
    const vert = s === 'west' || s === 'east';
    const c = ((vert ? l.y1 + l.y2 : l.x1 + l.x2) / 2) / K;
    const w = (vert ? Math.abs(l.y2 - l.y1) : Math.abs(l.x2 - l.x1)) / K;
    got[s].push({ c, w });
  }
  let wErr = unknown ? ['внешние стены: ' + unknown] : [];
  const total = Object.values(D.windows).reduce((s, a) => s + a.length, 0);
  if (f.wins.length !== total) wErr.push(`нарисовано ${f.wins.length} ≠ ${total}`);
  for (const side of ['south', 'north', 'west', 'east']) {
    const want = (D.windows[side] || []).map(w => ({ c: w.x, w: w.w })).sort((a, b) => a.c - b.c);
    const have = got[side].sort((a, b) => a.c - b.c);
    if (want.length !== have.length) { wErr.push(`${side}: ${have.length} ≠ ${want.length}`); continue; }
    for (let i = 0; i < want.length; i++)
      if (!near(have[i].c, want[i].c, 0.06) || !near(have[i].w, want[i].w, 0.06))
        wErr.push(`${side}[${i}]: центр ${have[i].c.toFixed(2)}≠${want[i].c}, ширина ${have[i].w.toFixed(2)}≠${want[i].w}`);
  }
  add(S, `окон ${total} (ширины и положение по сторонам света)`, !wErr.length, wErr.join('; '));

  // терраса
  const t = D.terrace;
  const expT = { x: sx(t.x - t.w / 2), y: sz(t.z), w: sx(t.w), h: sz(t.d) };
  add(S, `терраса ${+(t.w * t.d).toFixed(1)} м² по данным`,
      !!f.terrace && near(f.terrace.x, expT.x) && near(f.terrace.y, expT.y) &&
      near(f.terrace.w, expT.w) && near(f.terrace.h, expT.h),
      JSON.stringify(f.terrace));

  // тексты: внутри листа, без наложений
  const out = f.texts.filter(t => t.l < f.sr.l - 1 || t.r > f.sr.r + 1 ||
                                  t.tp < f.sr.t - 1 || t.b > f.sr.b + 1);
  add(S, 'тексты внутри листа', out.length === 0, out.map(t => '"' + t.t + '"').join(', '));
  const ovl = [];
  for (let i = 0; i < f.texts.length; i++)
    for (let j = i + 1; j < f.texts.length; j++) {
      const a = f.texts[i], b = f.texts[j];
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.tp, b.tp);
      if (w > 1 && h > 1) ovl.push('"' + a.t + '" ∩ "' + b.t + '"');
    }
  add(S, 'нет наложений текста', ovl.length === 0, ovl.join('; '));
}

// ---------- запуск ----------

(async () => {
  const D = loadData();
  console.log('Данные: ' + D.name + ' | помещений ' + D.rooms.length +
              ' (' + D.rooms.reduce((s, r) => s + r.area, 0).toFixed(2) + ' м²) | перегородок ' +
              D.partitions.length + ' | дверей ' + (1 + (D.terrace && D.terrace.present && D.terrace.exit ? 1 : 0) + D.partitions.reduce((s, p) => s + (p.doors || []).length, 0)) +
              ' | окон ' + Object.values(D.windows).reduce((s, a) => s + a.length, 0) + '\n');

  dataChecks(D);
  for (const r of results)
    console.log('  ' + (r.ok ? '✅' : '❌') + ' [данные] ' + r.check + (r.ok ? '' : '  ← ' + r.detail));
  console.log('');

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1400 } });
  const before = results.length;
  try { await sheetChecks(page, D); }
  catch (e) { add('лист П-1', 'выполнение проверки', false, e.message); }
  await browser.close();
  for (const r of results.slice(before))
    console.log('  ' + (r.ok ? '✅' : '❌') + ' [' + r.sec + '] ' + r.check + (r.ok ? '' : '  ← ' + r.detail));

  const bad = results.filter(r => !r.ok);
  console.log('\n=== ИТОГ: ' + (results.length - bad.length) + '/' + results.length + ' проверок ОК ===');
  if (bad.length) {
    console.log('Расхождений: ' + bad.length);
    for (const r of bad) console.log('  ❌ [' + r.sec + '] ' + r.check + ' ← ' + r.detail);
    process.exit(1);
  }
})().catch(e => {
  console.error('Ошибка запуска:', e.message);
  if (/playwright/i.test(e.message)) console.error('Подсказка: npm i playwright');
  process.exit(2);
});
