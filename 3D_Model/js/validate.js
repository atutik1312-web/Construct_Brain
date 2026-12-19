// js/validate.js
export function validateProject(d) {
  const warns = [];
  const { w: W, d: D } = d.outer;
  const tol = 0.05;

  if (!(W > 0 && D > 0)) warns.push('outer.w/outer.d должны быть > 0');
  if (!(d.wallH > 0)) warns.push('wallH должен быть > 0');
  if (!Array.isArray(d.rooms) || !d.rooms.length) warns.push('rooms пуст');

  for (const r of d.rooms || []) {
    if (r.x - r.w/2 < -W/2 - tol || r.x + r.w/2 > W/2 + tol ||
        r.z - r.d/2 < -D/2 - tol || r.z + r.d/2 > D/2 + tol)
      warns.push(`Комната «${r.name}» выходит за периметр`);
  }

  const rs = d.rooms || [];
  for (let i = 0; i < rs.length; i++) {
    for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j];
      if (Math.abs(a.x - b.x) < (a.w + b.w)/2 - tol &&
          Math.abs(a.z - b.z) < (a.d + b.d)/2 - tol)
        warns.push(`Комнаты «${a.name}» и «${b.name}» пересекаются`);
    }
  }

  const sum = rs.reduce((s, r) => s + (+r.area || 0), 0);
  if (d.area > 0 && Math.abs(sum - d.area) / d.area > 0.10)
    warns.push(`Сумма площадей ${sum} м² расходится с area=${d.area} м² > 10%`);

  for (const [side, arr] of Object.entries(d.windows || {})) {
    const len = (side === 'south' || side === 'north') ? W : D;
    for (const op of arr) {
      if (op.x - op.w/2 < -len/2 - tol || op.x + op.w/2 > len/2 + tol)
        warns.push(`Окно на ${side} выходит за стену`);
      if (op.y < 0 || op.y + op.h > d.wallH + tol)
        warns.push(`Окно на ${side} выходит за высоту стены`);
    }
  }

  for (const p of d.partitions || []) {
    const len = Math.hypot(p.x2 - p.x1, p.z2 - p.z1);
    for (const dr of p.doors || []) {
      if (dr.offset < 0 || dr.offset + dr.w > len + tol)
        warns.push(`Дверь в перегородке (${p.x1},${p.z1})→(${p.x2},${p.z2}) выходит за длину`);
    }
  }

  if (d.floors > 1 && !d.stairs) warns.push('floors > 1, но stairs не задан');
  return warns;
}