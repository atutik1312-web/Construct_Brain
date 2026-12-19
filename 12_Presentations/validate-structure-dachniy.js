// validate-structure-dachniy.js — валидатор конструктива Ф2 проекта «Дачный»
//
// ЗЕРКАЛО эталона validate-structure.js (по прецеденту validate-plan-dachniy.js):
// свои данные, чек террасы — по номиналу проекта (13.2 м² вместо хардкода 10);
// эталон кромки навеса и двери выхода — общий project-data.js («Семейный»).
// Шлюз Ф2 (03_Design/03_04): шаг свай ≤ нормы, оси = перегородкам,
// пологий навес с кромкой на уровне эталона, js/validate.js без предупреждений.
// Проверяет данные 3D_Model/data/project-data_dachniy.js и ПРОИЗВОДНЫЕ
// из 3D_Model/js/structure.js (оси, сваи, отм., уклоны).
//
// Запуск:  node 12_Presentations/validate-structure-dachniy.js
// Код возврата: 0 — конструктив согласован, 1 — есть расхождения.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const results = [];
const add = (sec, check, ok, detail) => results.push({ sec, check, ok, detail: detail || '' });
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-6 : tol);

// загрузка ESM-файла: снимаем "export", собираем функцию модуля
function loadEsm(rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    .replace(/export\s+default\s+/, 'const __default = ')
    .replace(/^export\s+/gm, '');
  const names = [...src.matchAll(/^function\s+(\w+)/gm)].map(m => m[1])
    .concat([...src.matchAll(/^const\s+(\w+)\s*=/gm)].map(m => m[1]));
  return new Function(src + '\nreturn {' + names.join(',') + '};')();
}

const D = loadEsm('3D_Model/data/project-data_dachniy.js').__default;
const S = loadEsm('3D_Model/js/structure.js');
const V = loadEsm('3D_Model/js/validate.js');

// ---------- 1. js/validate.js без предупреждений (шлюз) ----------

function checkBaseValidator() {
  const warns = V.validateProject(D);
  add('валидатор', 'js/validate.js без предупреждений', warns.length === 0, warns.join('; '));
}

// ---------- 2. уклоны: кровля норма, навес пологий ----------

function checkSlopes() {
  const L = S.levels(D);
  const deg = a => (a * 180 / Math.PI).toFixed(1).replace('.', ',') + '°';
  add('уклон', `уклон кровли в норме ${deg(L.roofAngle)}`,
      L.roofAngle >= S.MIN_SLOPE && L.roofAngle <= S.MAX_SLOPE,
      `${deg(L.roofAngle)} (норма 14…60°)`);
  add('углы', 'навес пологий: 0 < угол навеса < уклона кровли',
      L.canopyAngle > 0 && L.canopyAngle < L.roofAngle,
      `навес ${deg(L.canopyAngle)}, кровля ${deg(L.roofAngle)}`);

  // кромка навеса — на уровне эталона «Семейный» (его кромка считается
  // из его же данных, эталонных констант в коде нет)
  const E = loadEsm('3D_Model/data/project-data.js').__default;
  const eEdge = S.levels(E).canopyEdge;
  const diff = Math.abs(L.canopyEdge - eEdge);
  add('углы', `кромка навеса ≈ эталону «Семейный» (${eEdge.toFixed(2)} м)`,
      diff <= 0.10,
      `у нас ${L.canopyEdge.toFixed(3)}, разница ${diff.toFixed(3)} м`);
}

// ---------- 3. отм. отметок (производные) ----------

function checkLevels() {
  const L = S.levels(D);
  const fmt = v => v.toFixed(2).replace('.', ',');
  add('отметки', 'отм. пола = foundationH + плита', near(L.yFloor, D.foundationH + S.FLOOR_SLAB),
      fmt(L.yFloor));
  add('отметки', 'карниз = пол + wallH, конёк = карниз + roofH',
      near(L.yEave, L.yFloor + D.wallH) && near(L.yRidge, L.yEave + D.roofH) &&
      L.yFloor > 0 && L.yEave > L.yFloor && L.yRidge > L.yEave,
      `пол ${fmt(L.yFloor)} → карниз ${fmt(L.yEave)} → конёк ${fmt(L.yRidge)}`);
  add('отметки', 'кромка навеса ниже карниза и выше земли',
      L.canopyEdge != null && L.canopyEdge > 0 && L.canopyEdge < L.yEave,
      L.canopyEdge == null ? 'навес не задан' : fmt(L.canopyEdge));
}

// ---------- 4. оси ростверка = перегородкам ----------

function checkAxes() {
  const axes = S.grillageAxes(D);
  const hw = D.outer.w / 2, hd = D.outer.d / 2;
  const internal = axes.filter(a => a.kind === 'partition');

  add('оси', `внутренних осей = перегородкам (${internal.length}/${D.partitions.length})`,
      internal.length === D.partitions.length && axes.skipped.length === 0,
      axes.skipped.length ? 'косые: ' + axes.skipped.join(',') : '');

  // биекция: каждая ось совпадает с линией своей перегородки (±0.01)
  const tol = 0.01;
  const bad = [];
  D.partitions.forEach((p, i) => {
    const ax = internal.find(a => a.id === 'P' + (i + 1));
    if (!ax || !near(ax.x1, p.x1, tol) || !near(ax.z1, p.z1, tol) ||
        !near(ax.x2, p.x2, tol) || !near(ax.z2, p.z2, tol))
      bad.push('P' + (i + 1));
  });
  add('оси', 'координаты осей = координатам перегородок', bad.length === 0, bad.join(', '));

  // оси не выходят за периметр
  const out = axes.filter(a =>
    Math.min(a.x1, a.x2) < -hw - tol || Math.max(a.x1, a.x2) > hw + tol ||
    Math.min(a.z1, a.z2) < -hd - tol || Math.max(a.z1, a.z2) > hd + tol
  ).map(a => a.id);
  add('оси', 'все оси внутри периметра', out.length === 0, out.join(', '));
}

// ---------- 5. раскладка свай: шаг ≤ нормы, мин.интервал ≥ 3Ø ----------

function checkPiles() {
  const L = S.pileLayout(D);
  const fmt = v => v.toFixed(2).replace('.', ',');

  // глобально: нет двух свай ближе 3Ø (дубли и «впритык»)
  let close = [];
  for (let i = 0; i < L.piles.length; i++)
    for (let j = i + 1; j < L.piles.length; j++) {
      const dist = Math.hypot(L.piles[i].x - L.piles[j].x, L.piles[i].z - L.piles[j].z);
      if (dist < L.minGap - 1e-7)
        close.push(`(${L.piles[i].x},${L.piles[i].z})-(${L.piles[j].x},${L.piles[j].z}) = ${fmt(dist)}`);
    }
  add('сваи', `мин. интервал ≥ 3Ø = ${fmt(L.minGap)} м`, close.length === 0, close.join('; '));

  // по каждой оси: интервалы между сваями ≤ pileSpacing и покрытие концов
  const gaps = [], covers = [], uncovered = [];
  const distToAxis = (ax, p) => {
    const horiz = Math.abs(ax.z1 - ax.z2) < 1e-9;
    const lo = horiz ? Math.min(ax.x1, ax.x2) : Math.min(ax.z1, ax.z2);
    const hi = horiz ? Math.max(ax.x1, ax.x2) : Math.max(ax.z1, ax.z2);
    const a = horiz ? p.x : p.z, q = horiz ? Math.abs(p.z - ax.z1) : Math.abs(p.x - ax.x1);
    return Math.hypot(Math.max(0, lo - a, a - hi), q);
  };
  for (const ax of L.axes) {
    const horiz = Math.abs(ax.z1 - ax.z2) < 1e-9;
    const along = p => horiz ? p.x : p.z;
    const perp  = p => horiz ? Math.abs(p.z - ax.z1) : Math.abs(p.x - ax.x1);
    const from = along({ x: ax.x1, z: ax.z1 }), to = along({ x: ax.x2, z: ax.z2 });
    const lo = Math.min(from, to), hi = Math.max(from, to);
    const on = L.piles.filter(p => perp(p) < 0.01 && along(p) >= lo - 1e-6 && along(p) <= hi + 1e-6)
                      .map(along).sort((a, b) => a - b);
    if (!on.length) {
      // сваи на самой оси нет (отброшены правилом 3Ø) — ось должна быть
      // покрыта сваями соседних осей в пределах шага
      const dMin = Math.min(...L.piles.map(p => distToAxis(ax, p)));
      if (dMin > L.step + 1e-6) uncovered.push(`${ax.id}: ${fmt(dMin)}`);
      continue;
    }
    // интервалы между соседними сваями оси
    for (let i = 1; i < on.length; i++)
      if (on[i] - on[i - 1] > L.step + 1e-6)
        gaps.push(`${ax.id}: ${fmt(on[i] - on[i - 1])} > ${fmt(L.step)}`);
    // покрытие: от КАЖДОГО конца оси до ближайшей сваи ≤ шага
    for (const end of [lo, hi]) {
      const endPt = horiz ? { x: end, z: ax.z1 } : { x: ax.x1, z: end };
      const dMin = Math.min(...L.piles.map(p => Math.hypot(p.x - endPt.x, p.z - endPt.z)));
      if (dMin > L.step + 1e-6) covers.push(`${ax.id}: конец ${fmt(end)} → ${fmt(dMin)}`);
    }
  }
  add('сваи', 'каждая ось покрыта сваями в пределах шага (своя свая или соседняя)',
      uncovered.length === 0, uncovered.join('; '));
  add('сваи', `интервалы на оси ≤ шага ${fmt(L.step)} м (шаг ≤ нормы)`,
      gaps.length === 0, gaps.join('; '));
  add('сваи', 'концы каждой оси покрыты сваями в пределах шага',
      covers.length === 0, covers.join('; '));

  // углы периметра — сваи (по построению концы осей, но проверяем явно)
  const hw = D.outer.w / 2, hd = D.outer.d / 2;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].filter(([x, z]) =>
    !L.piles.some(p => near(p.x, x, 1e-6) && near(p.z, z, 1e-6)));
  add('сваи', '4 угла периметра на сваях', corners.length === 0, JSON.stringify(corners));

  return L;
}

// ---------- 6. терраса и навес ----------

function checkTerrace() {
  const t = D.terrace;
  if (!t || !t.present) { add('терраса', 'терраса задана', false); return; }
  // номинал брифа §5: 4.4 × 3.0 = 13.2 м² (в эталоне — хардкод 10)
  add('терраса', 'у южной стены, 13,2 м² (бриф §5)', near(t.z, D.outer.d / 2) && near(t.w * t.d, 13.2),
      `z=${t.z}, ${t.w * t.d} м²`);
  add('терраса', 'навес covered + свой пологий угол (не наследует кровлю)',
      !!(t.canopy && t.canopy.covered && !t.canopy.inheritRoofSlope && t.canopy.angle > 0),
      t.canopy ? `inherit=${t.canopy.inheritRoofSlope}, angle=${t.canopy.angle}` : 'нет');
  // дверь на террасу: terrace.exit, либо входная (южная стена) — у «Дачного»
  // с 1.29 отдельного выхода из кухни нет, дверь на террасу = входная.
  const E = loadEsm('3D_Model/data/project-data.js').__default;
  const ex = t.exit || null;
  const doorX = ex ? ex.x : D.entrance.offset;
  const doorW = ex ? ex.w : D.entrance.w;
  const doorH = ex ? (ex.h ?? 2.1) : D.entrance.h;
  add('терраса', ex
        ? `дверь выхода ≈ эталону «Семейный» (${E.entrance.w} × ${E.entrance.h} м)`
        : 'дверь на террасу = входной (южная стена, из прихожей)',
      ex ? near(doorW, E.entrance.w, 0.01) && near(doorH, E.entrance.h, 0.01)
         : D.entrance.wall === 'south' && near(doorX, D.entrance.offset) &&
           near(doorW, D.entrance.w) && near(doorH, D.entrance.h),
      ex ? `${doorW} × ${doorH}` : `${D.entrance.wall}/${doorX}: ${doorW} × ${doorH}`);
  // южная стена: дверь внутри габарита и без пересечений с окнами
  const hw = D.outer.w / 2;
  let ov = [];
  if (doorX - doorW / 2 < -hw + 1e-9 || doorX + doorW / 2 > hw - 1e-9) ov.push('вне стены');
  for (const w of D.windows.south || [])
    if (doorX - doorW / 2 < w.x + w.w / 2 - 1e-9 && doorX + doorW / 2 > w.x - w.w / 2 + 1e-9)
      ov.push(`∩ окно ${w.x}±${w.w / 2}`);
  add('терраса', 'проём двери в южной стене без пересечений', !ov.length,
      `дверь ${doorX}±${doorW / 2}; ` + ov.join('; '));
  const sides = (t.railing && t.railing.sides) || [];
  add('терраса', 'ограждение с проёмом под выход', sides.includes('south') && sides.length >= 2,
      sides.join(','));
}

// ---------- запуск ----------

console.log(`Данные: ${D.name} | Ф2 конструктив\n`);

checkBaseValidator();
checkSlopes();
checkLevels();
checkAxes();
const L = checkPiles();
checkTerrace();

console.log(`Сваи: ${L.piles.length} шт. (шаг ≤ ${L.step} м, мин. ${L.minGap} м), осей ${L.axes.length}`);
console.log(`Отм.: пол ${S.levels(D).yFloor.toFixed(2)} / карниз ${S.levels(D).yEave.toFixed(2)} / конёк ${S.levels(D).yRidge.toFixed(2)}\n`);

for (const r of results)
  console.log('  ' + (r.ok ? '✅' : '❌') + ' [' + r.sec + '] ' + r.check + (r.ok ? '' : '  ← ' + r.detail));

const bad = results.filter(r => !r.ok);
console.log('\n=== ИТОГ: ' + (results.length - bad.length) + '/' + results.length + ' проверок ОК ===');
if (bad.length) {
  console.log('Расхождений: ' + bad.length);
  for (const r of bad) console.log('  ❌ [' + r.sec + '] ' + r.check + ' ← ' + r.detail);
  process.exit(1);
}
