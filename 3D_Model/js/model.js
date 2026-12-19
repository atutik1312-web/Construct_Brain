// js/model.js — ЯДРО 3D-МОДЕЛИ
// Собирает геометрию дома из объекта DATA (источник — data/project-data.js).
// Не зависит от DOM и UI: сцену передаёт вызывающая сторона (viewer.js).
// Порядок построения — §4.2 документации 3D-модель_документация.md.

import * as THREE from 'three';
import { FLOOR_SLAB, pileLayout, roofAngle, canopyAngle } from './structure.js';

export function buildModel(scene, DATA) {
  /* ============================================================
     МАТЕРИАЛЫ
     ============================================================ */
  const matWall  = new THREE.MeshStandardMaterial({ color: new THREE.Color(DATA.wallColor), roughness: .85 });
  const matRoof  = new THREE.MeshStandardMaterial({ color: new THREE.Color(DATA.roofColor), roughness: .7, metalness: .1 });
  const matFrame = new THREE.MeshStandardMaterial({ color: 0x6b4f33, roughness: .9 });
  const matDoor  = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: .8 });
  const matWin   = new THREE.MeshStandardMaterial({ color: 0xbcd8e8, roughness: .15, metalness: .4 });
  const matBase  = new THREE.MeshStandardMaterial({ color: 0x9a9a94, roughness: .95 });
  const matFloor = new THREE.MeshStandardMaterial({ color: 0xd8c7a8, roughness: .9 });
  const matDeck  = new THREE.MeshStandardMaterial({ color: 0xb99a6b, roughness: .95 });
  const matPile  = new THREE.MeshStandardMaterial({ color: 0x8a8a80, roughness: 1 });
  const matPart  = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: .95 });
  const matStair = new THREE.MeshStandardMaterial({ color: 0xc9b18a, roughness: .9 });

  function box(w, h, d, mat, x, y, z, parent, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  const { w: W, d: D } = DATA.outer;
  const fh = DATA.foundationH;
  const wh = DATA.wallH;
  const yFloor = fh + FLOOR_SLAB;          // плита пола — из structure.js (Ф2)

  /* ============================================================
     ГРУППЫ СЦЕНЫ
     ============================================================ */
  const gHouse = new THREE.Group();
  const gRoof  = new THREE.Group();
  const gUpper = new THREE.Group();
  const gPlan  = new THREE.Group();
  const gPiles = new THREE.Group();
  scene.add(gHouse, gRoof, gUpper, gPlan, gPiles);

  /* ============================================================
     ФУНДАМЕНТ (сваи + ростверк)
     ============================================================ */
  function buildFoundation() {
    const f = DATA.foundation;
    if (!f) {
      box(W + .3, fh, D + .3, matBase, 0, fh / 2, 0, gHouse);
      return;
    }
    if (f.type === 'pile-grillage') {
      const gh = f.grillageHeight, gw = f.grillageWidth;
      box(W + gw, gh, gw, matBase, 0, gh / 2,  D / 2, gHouse);
      box(W + gw, gh, gw, matBase, 0, gh / 2, -D / 2, gHouse);
      box(gw, gh, D, matBase, -W / 2, gh / 2, 0, gHouse);
      box(gw, gh, D, matBase,  W / 2, gh / 2, 0, gHouse);

      const r = (f.pileDiameter || 0.25) / 2;
      const pileGeo = new THREE.CylinderGeometry(r, r, f.pileDepth, 12);
      // Раскладка свай — ПРОИЗВОДНАЯ из данных (structure.js, Ф3):
      // периметр по габариту + оси несущих перегородок, шаг ≤ pileSpacing,
      // мин. интервал 3Ø (хардкод пилота §7 удалён).
      const pos = pileLayout(DATA).piles.map(p => [p.x, p.z]);
      for (const [x, z] of pos) {
        const m = new THREE.Mesh(pileGeo, matPile);
        m.position.set(x, -f.pileDepth / 2 + fh * 0.05, z);
        m.castShadow = false;
        m.receiveShadow = true;
        gPiles.add(m);
      }
      box(W, .25, D, matFloor, 0, yFloor - .125, 0, gHouse);
    } else {
      box(W + .3, fh, D + .3, matBase, 0, fh / 2, 0, gHouse);
      box(W, .25, D, matFloor, 0, yFloor - .125, 0, gHouse);
    }
  }

  /* ============================================================
     НАРУЖНЫЕ СТЕНЫ С ПРОЁМАМИ
     ============================================================ */
  function wallWithOpenings(len, openings, alongX, cx, cz) {
    const y0 = yFloor, H = wh;
    const parts = [];
    if (!openings || !openings.length) {
      parts.push({ o: 0, w: len, y: y0 + H / 2, h: H });
    } else {
      openings.sort((a, b) => a.x - b.x);
      let cursor = -len / 2;
      for (const op of openings) {
        const a = op.x - op.w / 2, b = op.x + op.w / 2;
        if (a > cursor) parts.push({ o: (cursor + a) / 2, w: a - cursor, y: y0 + H / 2, h: H });
        const topY = y0 + op.y + op.h;
        if (y0 + H - topY > .05)
          parts.push({ o: op.x, w: op.w, y: (topY + y0 + H) / 2, h: y0 + H - topY });
        if (op.y > .05)
          parts.push({ o: op.x, w: op.w, y: y0 + op.y / 2, h: op.y });
        cursor = b;
      }
      if (cursor < len / 2) parts.push({ o: (cursor + len / 2) / 2, w: len / 2 - cursor, y: y0 + H / 2, h: H });
    }
    for (const p of parts) {
      if (p.w <= .01 || p.h <= .01) continue;
      box(alongX ? p.w : .3, p.h, alongX ? .3 : p.w, matWall,
          alongX ? cx + p.o : cx, p.y, alongX ? cz : cz + p.o, gHouse);
    }
    for (const op of (openings || [])) {
      // окно — стекло (с порогом > 0.05, любое в т.ч. высокое: панорама);
      // дверь (от пола) — рамное заполнение проёма, полотно рисует doorLeaf
      if (op.y > .05) {
        const glass = box(alongX ? op.w - .1 : .12, op.h - .1, alongX ? .12 : op.w - .1, matWin,
          alongX ? cx + op.x : cx, y0 + op.y + op.h / 2, alongX ? cz : cz + op.x, gHouse);
        glass.castShadow = false;
      } else {
        box(alongX ? op.w - .1 : .14, op.h - .1, alongX ? .14 : op.w - .1, matFrame,
          alongX ? cx + op.x : cx, y0 + op.y + op.h / 2, alongX ? cz : cz + op.x, gHouse);
      }
    }
  }

  function buildWalls() {
    const WINS = DATA.windows;
    const e = DATA.entrance;
    const t = DATA.terrace;
    // дверь выхода на террасу (правка 1.17): south, параметры из terrace.exit
    const ex = (t && t.present && t.exit) ? t.exit : null;
    // проёмы каждой стены: окна + входная дверь (ЛЮБОЯ стена — правка 1.17:
    // раньше вход рисовался только на south, у «Уютного» вход на north)
    const openings = side => {
      const list = [...(WINS[side] || [])];
      if (e && e.wall === side)
        list.push({ x: e.offset, w: e.w, y: 0, h: e.h, _entry: true });
      if (side === 'south' && ex)
        list.push({ x: ex.x, w: ex.w, y: 0, h: ex.h ?? 2.1, _exit: true });
      return list;
    };
    wallWithOpenings(W, openings('south'), true, 0, D / 2);
    wallWithOpenings(W, openings('north'), true, 0, -D / 2);
    wallWithOpenings(D, openings('west'), false, -W / 2, 0);
    wallWithOpenings(D, openings('east'), false, W / 2, 0);

    // полотно двери в своей стене (север/юг/запад/восток):
    // входная (entrance) и выход на террасу (terrace.exit)
    const doorLeaf = (d, wall) => {
      const horiz = wall === 'north' || wall === 'south';
      const wallPos = wall === 'north' ? -D / 2 : wall === 'south' ? D / 2 :
                      wall === 'west' ? -W / 2 : W / 2;
      const inSgn = (wall === 'south' || wall === 'east') ? -1 : 1;  // внутрь дома
      const px = horiz ? d.offset : wallPos + inSgn * .02;
      const pz = horiz ? wallPos + inSgn * .02 : d.offset;
      box(horiz ? d.w - .12 : .08, d.h - .12, horiz ? .08 : d.w - .12, matDoor,
          px, yFloor + d.h / 2, pz, gHouse);
      // ручка — с внутренней стороны стены
      const hx = horiz ? d.offset + d.w / 2 - .18 : wallPos + inSgn * .12;
      const hz = horiz ? wallPos + inSgn * .12 : d.offset + d.w / 2 - .18;
      box(horiz ? .06 : .12, .06, horiz ? .12 : .06, matFrame,
          hx, yFloor + d.h * 0.45, hz, gHouse);
    };
    if (e) doorLeaf({ offset: e.offset, w: e.w, h: e.h }, e.wall);
    if (ex) doorLeaf({ offset: ex.x, w: ex.w, h: ex.h ?? 2.1 }, 'south');
  }

  /* ============================================================
     ПЕРЕГОРОДКИ + ДВЕРИ (mode: "drawing")
     ============================================================ */
  function buildPartition(p) {
    const th = p.thickness || 0.18;
    const H = wh - 0.35;
    const dx = p.x2 - p.x1, dz = p.z2 - p.z1;
    const len = Math.hypot(dx, dz);
    const alongX = Math.abs(dx) > Math.abs(dz);

    const doors = (p.doors || []).slice().sort((a, b) => a.offset - b.offset);
    let cursor = 0;
    const segments = [];
    for (const dr of doors) {
      const a = Math.max(0, dr.offset), b = Math.min(len, dr.offset + dr.w);
      if (a > cursor) segments.push([cursor, a]);
      cursor = Math.max(cursor, b);
    }
    if (cursor < len) segments.push([cursor, len]);

    for (const [s, e] of segments) {
      const segLen = e - s;
      if (segLen <= .01) continue;
      const midOff = (s + e) / 2;
      const cx = p.x1 + dx * (midOff / len);
      const cz = p.z1 + dz * (midOff / len);
      box(alongX ? segLen : th, H, alongX ? th : segLen, matPart,
          cx, yFloor + H / 2, cz, gPlan, { cast: false });
    }

    for (const dr of doors) {
      const midOff = dr.offset + dr.w / 2;
      const cx = p.x1 + dx * (midOff / len);
      const cz = p.z1 + dz * (midOff / len);
      box(alongX ? dr.w - .06 : th + .02, dr.h - .06, alongX ? th + .02 : dr.w - .06,
          matDoor, cx, yFloor + dr.h / 2, cz, gPlan, { cast: false });
    }
  }

  function buildPartitions() {
    if (DATA.mode === 'drawing' && Array.isArray(DATA.partitions)) {
      DATA.partitions.forEach(buildPartition);
    } else {
      // режим schematic — перегородки по границам комнат (для прототипов)
      const seen = new Set();
      for (const r of DATA.rooms) {
        const edges = [
          ['h', r.z - r.d / 2, r.x - r.w / 2, r.x + r.w / 2],
          ['h', r.z + r.d / 2, r.x - r.w / 2, r.x + r.w / 2],
          ['v', r.x - r.w / 2, r.z - r.d / 2, r.z + r.d / 2],
          ['v', r.x + r.w / 2, r.z - r.d / 2, r.z + r.d / 2],
        ];
        for (const [dir, fixed, a, b] of edges) {
          const k = dir + '_' + fixed.toFixed(2) + '_' + Math.min(a, b).toFixed(2) + '_' + Math.max(a, b).toFixed(2);
          if (seen.has(k)) continue;
          seen.add(k);
          if (dir === 'h') {
            if (Math.abs(fixed - D / 2) < .3 || Math.abs(fixed + D / 2) < .3) continue;
            box(b - a, wh - .35, .18, matPart, (a + b) / 2, yFloor + (wh - .35) / 2, fixed, gPlan, { cast: false });
          } else {
            if (Math.abs(fixed - W / 2) < .3 || Math.abs(fixed + W / 2) < .3) continue;
            box(.18, wh - .35, b - a, matPart, fixed, yFloor + (wh - .35) / 2, (a + b) / 2, gPlan, { cast: false });
          }
        }
      }
    }
    // рамка потолка по периметру
    box(W, .1, .15, matFloor, 0, yFloor + wh - .2,  D / 2 - .1, gPlan, { cast: false });
    box(W, .1, .15, matFloor, 0, yFloor + wh - .2, -D / 2 + .1, gPlan, { cast: false });
  }

  /* ============================================================
     ТЕРРАСА С НАВЕСОМ
     Правки эталона: (1) навес вровень со стеной, (2) стойки до земли,
                    (3) подпорки настила
     ============================================================ */
  function buildTerrace() {
    const t = DATA.terrace;
    if (!t || t.present === false) return;

    // настил
    box(t.w, .2, t.d, matDeck, t.x, fh + .1, t.z + t.d / 2 + .05, gHouse);

    // перила + проём под выход
    const sides = (t.railing && t.railing.sides) || ['east', 'west', 'south'];
    const railH = 1.0, railT = 0.08;
    const railZ = t.z + t.d + .05;

    const exitCfg = t.exit || {};
    const exitX   = exitCfg.x     ?? (DATA.entrance?.wall === 'south' ? DATA.entrance.offset : t.x);
    const exitW   = exitCfg.w     ?? (DATA.entrance?.w ?? 0.95);
    const deckTop = fh + 0.2;
    const riserH  = exitCfg.riser ?? 0.2;
    const treadD  = exitCfg.tread ?? 0.3;
    const nRisers = Math.max(2, Math.round(deckTop / riserH));

    if (sides.includes('south')) {
      const xL = t.x - t.w / 2, xR = t.x + t.w / 2;
      const gapL = exitX - exitW / 2, gapR = exitX + exitW / 2;
      if (gapL > xL + .01)
        box(gapL - xL, railT, railT, matFrame, (xL + gapL) / 2, fh + railH, railZ, gHouse);
      if (xR > gapR + .01)
        box(xR - gapR, railT, railT, matFrame, (gapR + xR) / 2, fh + railH, railZ, gHouse);
      for (const px of [gapL, gapR])
        box(.08, railH, .08, matFrame, px, fh + railH / 2 + .1, railZ, gHouse);
    }
    if (sides.includes('west'))
      box(railT, railH, t.d, matFrame, t.x - t.w / 2, fh + railH / 2 + .1, t.z + t.d / 2, gHouse);
    if (sides.includes('east'))
      box(railT, railH, t.d, matFrame, t.x + t.w / 2, fh + railH / 2 + .1, t.z + t.d / 2, gHouse);

    const nBal = Math.max(4, Math.round(t.w / 0.5));
    for (let i = 0; i <= nBal; i++) {
      const px = t.x - t.w / 2 + (t.w / nBal) * i;
      if (Math.abs(px - exitX) < exitW / 2 + 0.05) continue;
      box(.06, railH, .06, matFrame, px, fh + railH / 2 + .1, railZ, gHouse);
    }

    // ступени (nRisers подъёмов → nRisers-1 проступей)
    for (let i = 1; i < nRisers; i++) {
      const topY   = deckTop - riserH * i;
      const zStart = railZ + treadD * (i - 1);
      box(exitW, topY, treadD, matDeck, exitX, topY / 2, zStart + treadD / 2, gHouse);
    }

    // НАВЕС — пологий: свой угол из данных (canopyAngle, structure.js, правка 1.16)
    if (t.canopy && t.canopy.covered) {
      const yEave = yFloor + wh;
      const ang = canopyAngle(DATA);

      const slabT = 0.14;
      const slopeLen = t.d + 0.15;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(t.w, slabT, slopeLen + .3), matRoof);
      const zCenter = t.z + t.d / 2 + .1;
      const yAtZ = yEave - (zCenter - D / 2) * Math.tan(ang);

      // ПРАВКА 1: центр плиты на slabT/2 ниже осевой линии —
      // верх навеса точно на yAtZ, вровень со стеной
      slab.position.set(t.x, yAtZ - slabT / 2, zCenter);
      slab.rotation.x = ang;
      slab.castShadow = slab.receiveShadow = true;
      gHouse.add(slab);

      // ПРАВКА 2: стойки навеса от земли до нижней плоскости плиты
      const ySouthAxis   = yEave - (t.z + t.d - D / 2) * Math.tan(ang);
      const ySouthBottom = ySouthAxis - slabT / Math.cos(ang);
      const postTop      = ySouthBottom + 0.05;
      for (const px of [t.x - t.w / 2 + .1, t.x + t.w / 2 - .1]) {
        box(.12, postTop, .12, matFrame, px, postTop / 2, t.z + t.d, gHouse);
      }
    }

    // ПРАВКА 3: промежуточные подпорки настила
    for (const px of [t.x - 2.0, t.x + 2.0]) {
      box(.1, 0.4, .1, matFrame, px, 0.2, t.z + t.d - .1, gHouse);
    }
  }

  /* ============================================================
     КРОВЛЯ + ПЕРЕКРЫТИЕ
     ============================================================ */
  function buildRoof() {
    const yEave = yFloor + wh;
    const yRidge = yEave + DATA.roofH;
    const span = D, rise = DATA.roofH;
    const slope = Math.sqrt((span / 2) ** 2 + rise ** 2);
    const ang = roofAngle(DATA);            // единый источник уклона (structure.js)
    const roofLen = W + 1.2;

    const tri = new THREE.Shape();
    tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rise); tri.closePath();
    const triGeo = new THREE.ExtrudeGeometry(tri, { depth: .3, bevelEnabled: false });
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(triGeo, matWall);
      m.rotation.y = Math.PI / 2;
      m.position.set(sx * (W / 2 - .15), yEave, 0);
      m.castShadow = m.receiveShadow = true;
      gRoof.add(m);
    }

    for (const side of [1, -1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(roofLen, .18, slope + .5), matRoof);
      slab.position.set(0, (yEave + yRidge) / 2 + .12, side * (span / 4));
      slab.rotation.x = side * ang;
      slab.castShadow = slab.receiveShadow = true;
      gRoof.add(slab);
    }
    box(roofLen, .16, .4, matRoof, 0, yRidge + .1, 0, gRoof);

    const t = .2;
    box(W, t, t, matFloor, 0, yEave - .1,  D / 2 - t / 2, gUpper);
    box(W, t, t, matFloor, 0, yEave - .1, -D / 2 + t / 2, gUpper);
    box(t, t, D - 2 * t, matFloor, -W / 2 + t / 2, yEave - .1, 0, gUpper);
    box(t, t, D - 2 * t, matFloor,  W / 2 - t / 2, yEave - .1, 0, gUpper);
    box(W - 2 * t, .12, D - 2 * t, matFloor, 0, yEave - .08, 0, gUpper);
  }

  /* ============================================================
     ЛЕСТНИЦА (для 2-этажных)
     ============================================================ */
  function buildStairs() {
    const s = DATA.stairs;
    if (!s) return;
    const width = s.width || 1.0;
    const steps = s.steps || 15;
    const totalH = (DATA.floorHeights || [wh]).reduce((a, b) => a + b, 0) - (DATA.floorHeights?.[0] || wh);
    const stepH = totalH / steps;
    const stepD = (s.run || 2.4) / steps;

    const dir = s.dir || 'z';
    for (let i = 0; i < steps; i++) {
      const h = stepH * (i + 1);
      const off = stepD * i;
      if (dir === 'z') {
        box(width, stepH, stepD, matStair, s.x, yFloor + h - stepH / 2, s.z + off + stepD / 2, gHouse);
      } else {
        box(stepD, stepH, width, matStair, s.x + off + stepD / 2, yFloor + h - stepH / 2, s.z, gHouse);
      }
    }
  }

  /* ============================================================
     ПОДПИСИ КОМНАТ (спрайты + цветные подложки) → gPlan
     ============================================================ */
  const labelGroup = new THREE.Group();
  gPlan.add(labelGroup);
  const floorLabels = {};

  function makeLabel(text, area) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.strokeStyle = 'rgba(34,37,42,.25)';
    const r = 26;
    ctx.beginPath();
    ctx.moveTo(r, 8); ctx.lineTo(504 - r, 8); ctx.quadraticCurveTo(504, 8, 504, 8 + r);
    ctx.lineTo(504, 152 - r); ctx.quadraticCurveTo(504, 152, 504 - r, 152);
    ctx.lineTo(r, 152); ctx.quadraticCurveTo(8, 152, 8, 152 - r);
    ctx.lineTo(8, 8 + r); ctx.quadraticCurveTo(8, 8, r, 8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22252a';
    ctx.font = 'bold 40px Segoe UI, Arial';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, 68);
    ctx.fillStyle = '#6b7280';
    ctx.font = '32px Segoe UI, Arial';
    ctx.fillText(area, 256, 120);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    spr.scale.set(2.6, .81, 1);
    return spr;
  }

  function fmtArea(a) {
    return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(a) + ' м²';
  }

  function buildLabels() {
    for (const r of DATA.rooms) {
      const spr = makeLabel(r.name, fmtArea(r.area));
      spr.position.set(r.x, yFloor + wh + .5, r.z);
      spr.renderOrder = 10;
      labelGroup.add(spr);
      (floorLabels[r.floor] = floorLabels[r.floor] || []).push(spr);

      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(r.w - .3, r.d - .3),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(r.color), transparent: true, opacity: .55 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(r.x, yFloor + .02, r.z);
      labelGroup.add(pad);
      floorLabels[r.floor].push(pad);
    }
  }

  /* ============================================================
     ПОРЯДОК ПОСТРОЕНИЯ (§4.2 документации) — порядок важен!
     ============================================================ */
  buildFoundation();   // ростверк + сваи → gPiles, черновой пол → gHouse
  buildWalls();        // 4 наружные стены с проёмами + входная дверь
  buildPartitions();   // перегородки + двери → gPlan
  buildTerrace();      // настил, перила, ступени, навес, стойки
  buildRoof();         // фронтоны, скаты, перекрытие → gRoof/gUpper
  buildStairs();       // если stairs ≠ null
  buildLabels();       // подписи и подложки → gPlan

  return {
    materials: {
      wall: matWall, roof: matRoof, frame: matFrame, door: matDoor, win: matWin,
      base: matBase, floor: matFloor, deck: matDeck, pile: matPile,
      part: matPart, stair: matStair
    },
    groups: { house: gHouse, roof: gRoof, upper: gUpper, plan: gPlan, piles: gPiles },
    floorLabels,
    dims: { W, D, fh, wh, yFloor }
  };
}
