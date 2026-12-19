// js/structure.js — ПРОИЗВОДНЫЕ ВЕЛИЧИНЫ КОНСТРУКТИВА (Ф2 дорожной карты)
// Оси ростверка, раскладка свай, отм. пола/карниза/конька, уклоны —
// считаются из project-data*.js. Эталонных констант в данных нет:
// всё — функции от outer/wallH/roofH/foundationH/foundation/terrace.
// Уклоны: кровля — своя (roofH), навес — пологий: свой canopy.angle
//   (правка 1.16: не наследует крутой скат кровли; см. canopyAngle).
// Использование: 12_Presentations/validate-structure.js (валидатор Ф2),
//   Ф3 — model.js (сваи/высоты вместо хардкода §7 документации).
// Запуск в node: файл ESM, читается с удалением "export " (см. валидатор).

export const FLOOR_SLAB = 0.25;   // толщина черновой плиты пола (model.js: yFloor = fh + .25)
export const MIN_SLOPE = 0.24;    // мин. уклон кровли ~14° — металлочерепица (СП 17.13330)
export const MAX_SLOPE = 1.05;    // макс. уклон ~60°

const EPS = 1e-9;

// ---------- уклоны ----------
export function roofAngle(d) {
  return Math.atan2(d.roofH, d.outer.d / 2);   // скат: конёк (z=0) → карниз (z=±d/2)
}
export function canopyAngle(d) {
  const c = d.terrace && d.terrace.canopy;
  if (!c || !c.covered) return 0;
  return c.inheritRoofSlope ? roofAngle(d) : (c.angle ?? 0.15);
}

// ---------- отм. отметок (м от земли) ----------
export function levels(d) {
  const yFloor = d.foundationH + FLOOR_SLAB;
  const yEave  = yFloor + d.wallH;
  const yRidge = yEave + d.roofH;
  const t = d.terrace;
  const ang = canopyAngle(d);
  const canopyEdge = (t && t.present && t.canopy && t.canopy.covered)
    ? yEave - t.d * Math.tan(ang)             // кромка навеса по внешнему краю террасы
    : null;
  return { yFloor, yEave, yRidge, canopyEdge,
           roofAngle: roofAngle(d), canopyAngle: ang };
}

// ---------- оси ростверка ----------
// Периметр — по габариту; внутренние — по линиям перегородок (оси = перегородкам).
// Перегородка берётся, только если она осевая (горизонт./вертик.).
export function grillageAxes(d) {
  const hw = d.outer.w / 2, hd = d.outer.d / 2;
  const axes = [
    { id: 'N', kind: 'perimeter', x1: -hw, z1: -hd, x2: hw, z2: -hd },
    { id: 'S', kind: 'perimeter', x1: -hw, z1:  hd, x2: hw, z2:  hd },
    { id: 'W', kind: 'perimeter', x1: -hw, z1: -hd, x2: -hw, z2: hd },
    { id: 'E', kind: 'perimeter', x1:  hw, z1: -hd, x2:  hw, z2: hd }
  ];
  const skipped = [];
  (d.partitions || []).forEach((p, i) => {
    const id = 'P' + (i + 1);
    if (Math.abs(p.x1 - p.x2) > EPS && Math.abs(p.z1 - p.z2) > EPS) {
      skipped.push(id);           // косая перегородка — ось не строится
      return;
    }
    axes.push({ id, kind: 'partition', x1: p.x1, z1: p.z1, x2: p.x2, z2: p.z2 });
  });
  axes.skipped = skipped;
  return axes;
}

// ---------- раскладка свай ----------
// По каждой оси: концы + равномерные позиции с шагом ≤ pileSpacing
// (n = ceil(L/step), фактический шаг = L/n). Жадный отбор: свая не ставится,
// если ближе minGap = 3×Ø (СП 32.13330) к уже принятой свае (глобально).
// Порядок: периметр (N,S,W,E) → перегородки P1…Pn — периметр приоритетнее.
export function pileLayout(d) {
  const f = d.foundation;
  const step = f.pileSpacing;
  const minGap = 3 * f.pileDiameter;
  const axes = grillageAxes(d);
  const piles = [];
  const dropped = [];

  for (const ax of axes) {
    const L = Math.hypot(ax.x2 - ax.x1, ax.z2 - ax.z1);
    const n = Math.max(1, Math.ceil(L / step - EPS));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = +(ax.x1 + (ax.x2 - ax.x1) * t).toFixed(4);
      const z = +(ax.z1 + (ax.z2 - ax.z1) * t).toFixed(4);
      const near = piles.find(q => Math.hypot(q.x - x, q.z - z) < minGap - 1e-7);
      if (near) { dropped.push({ ax: ax.id, x, z, near }); continue; }
      piles.push({ x, z, axis: ax.id });
    }
  }
  return { axes, piles, step, minGap, dropped };
}
