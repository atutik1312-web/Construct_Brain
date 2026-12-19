// validate-3d-dachniy.js — валидатор 3D проекта «Дачный» (Ф3 дорожной карты)
//
// ЗЕРКАЛО эталона validate-3d.js (по прецеденту validate-plan-dachniy.js):
// свои данные/страница; вход в дверях — ветвление по стене (эталон считает
// только north/south; «Дачный» — south). Шлюз Ф3: сверка 3D ↔ данные —
// bbox комнат и высоты (тот же приём, что валидатор чертежей).
// Поднимает свой статик-сервер 3D_Model (порт 8124), открывает
// model.html?data=dachniy и меряет реальные объекты сцены через
// отладочный хук window.__viewer (viewer.js).
//
// Запуск:  node 12_Presentations/validate-3d-dachniy.js   (нужен Playwright)
// Код возврата: 0 — 3D согласован с данными, 1 — есть расхождения.

const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const MODEL_DIR = path.join(ROOT, '3D_Model');
const PORT = 8124;
const results = [];
const add = (sec, check, ok, detail) => results.push({ sec, check, ok, detail: detail || '' });
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 0.01 : tol);

// ---- загрузка ESM-файлов (данные + structure.js) ----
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

// ---- минимальный статик-сервер ----
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
               '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(MODEL_DIR, url === '/' ? 'model.html' : url);
  if (!file.startsWith(MODEL_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('not found');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});

(async () => {
  await new Promise(r => server.listen(PORT, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto(`http://localhost:${PORT}/model.html?data=dachniy`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__viewer, { timeout: 20000 });

  // ---------- данные и валидатор на странице ----------
  const info = await page.evaluate(() => {
    const v = window.__viewer;
    const badge = document.getElementById('warnBadge');
    // подложки комнат: Mesh PlaneGeometry в floorLabels
    const pads = (v.model.floorLabels[0] || []).filter(o => o.isMesh).map(o => ({
      x: o.position.x, y: o.position.y, z: o.position.z,
      w: o.geometry.parameters.width, d: o.geometry.parameters.height
    }));
    // верх наружных стен (мешы matWall в gHouse)
    const g = v.model.groups;
    let wallMaxY = -Infinity;
    for (const o of g.house.children)
      if (o.isMesh && o.material === v.model.materials.wall)
        wallMaxY = Math.max(wallMaxY, o.position.y + o.geometry.parameters.height / 2);
    // габариты фронтонов (ExtrudeGeometry в gRoof) → верх = конёк
    let gableTop = -Infinity;
    for (const o of g.roof.children)
      if (o.isMesh && o.geometry.type === 'ExtrudeGeometry')
        gableTop = Math.max(gableTop, v.box3(o).max[1]);
    // плита навеса: единственный меш gHouse с наклоном
    const canopy = g.house.children.find(o => o.isMesh && Math.abs(o.rotation.x) > 1e-6);
    const canopyBox = canopy ? v.box3(canopy) : null;
    // полотна дверей в наружных стенах (matDoor в gHouse)
    const doors = g.house.children
      .filter(o => o.isMesh && o.material === v.model.materials.door)
      .map(o => ({ x: +o.position.x.toFixed(3), z: +o.position.z.toFixed(3),
                   h: +o.geometry.parameters.height.toFixed(3) }));
    return {
      name: v.data.name,
      warnShown: badge ? badge.classList.contains('show') : null,
      pads, wallMaxY, gableTop,
      piles: g.piles.children.length,
      canopyAng: canopy ? canopy.rotation.x : null,
      canopyBox,
      doors,
      dims: v.model.dims
    };
  });

  add('страница', 'загружены данные «Дачный»', info.name === 'Дачный', info.name);
  add('страница', 'validate.js без предупреждений на странице',
      info.warnShown === false, 'бейдж показан: ' + info.warnShown);

  // ---------- bbox комнат: подложки ↔ rooms ----------
  // Подложка в model.js — комната минус PAD (визуальный отступ 0,3 м).
  const L = S.levels(D);
  const PAD = 0.3;
  let padMiss = [], padGeom = [];
  for (const r of D.rooms) {
    const p = info.pads.find(q => near(q.x, r.x) && near(q.z, r.z));
    if (!p) { padMiss.push(r.name); continue; }
    if (!near(p.w, r.w - PAD) || !near(p.d, r.d - PAD))
      padGeom.push(`${r.name}: ${p.w}×${p.d} ≠ ${r.w - PAD}×${r.d - PAD}`);
  }
  add('3D ↔ данные', `подложки ${D.rooms.length} комнат: центры = rooms`,
      padMiss.length === 0 && info.pads.length === D.rooms.length,
      padMiss.join(', ') + (info.pads.length !== D.rooms.length
        ? ` (нарисовано ${info.pads.length})` : ''));
  add('3D ↔ данные', 'габариты подложек = w/d комнат', padGeom.length === 0, padGeom.join('; '));

  // ---------- высоты ----------
  add('3D ↔ данные', `отм. пола ${L.yFloor.toFixed(2)} (подложки)`,
      info.pads.every(p => near(p.y, L.yFloor + 0.02, 0.005)),
      `получено ${info.pads[0] ? info.pads[0].y.toFixed(3) : '—'}`);
  add('3D ↔ данные', `верх стен = карниз ${L.yEave.toFixed(2)}`,
      near(info.wallMaxY, L.yEave, 0.005), info.wallMaxY.toFixed(3));
  add('3D ↔ данные', `верх фронтонов = конёк ${L.yRidge.toFixed(2)}`,
      near(info.gableTop, L.yRidge, 0.02), info.gableTop.toFixed(3));
  add('3D ↔ данные', 'габариты модели = данным (W, D, wallH)',
      near(info.dims.W, D.outer.w) && near(info.dims.D, D.outer.d) &&
      near(info.dims.wh, D.wallH) && near(info.dims.yFloor, L.yFloor, 0.005),
      `${info.dims.W}×${info.dims.D}, wh ${info.dims.wh}`);

  // ---------- сваи: 3D = раскладке structure.js ----------
  const layout = S.pileLayout(D);
  add('3D ↔ данные', `сваей в 3D = раскладке (${layout.piles.length})`,
      info.piles === layout.piles.length, `в 3D: ${info.piles}`);

  // ---------- навес: пологий, кромка ≈ эталону «Семейный» ----------
  add('3D ↔ данные', `угол плиты навеса = данным (canopyAngle ${L.canopyAngle.toFixed(2)} рад)`,
      info.canopyAng != null && near(info.canopyAng, L.canopyAngle, 1e-6),
      info.canopyAng == null ? 'плита не найдена' : info.canopyAng.toFixed(4) +
        ' ≠ ' + L.canopyAngle.toFixed(4));
  // низ кромки плиты (самая низкая точка) ≈ эталону «Семейный» (±0,10 м)
  const E = loadEsm('3D_Model/data/project-data.js').__default;
  const refBottom = S.levels(E).canopyEdge - 0.14;   // кромка эталона минус толщина плиты
  const ourBottom = info.canopyBox ? info.canopyBox.min[1] : null;
  add('3D ↔ данные', `низ кромки навеса ≈ эталону «Семейный» (${refBottom.toFixed(2)} м)`,
      ourBottom != null && Math.abs(ourBottom - refBottom) <= 0.10,
      ourBottom == null ? 'плита не найдена' : ourBottom.toFixed(3) +
        ' (разница ' + Math.abs(ourBottom - refBottom).toFixed(3) + ' м)');

  // ---------- двери в наружных стенах ----------
  // полотна: вход (entrance, стена любая — ветвление по wall); отдельный
  // выход на террасу (terrace.exit) есть не у всех проектов — у «Дачного»
  // с 1.29 его нет (дверь на террасу — входная); высота полотна = h − 0.12
  const eWall = D.entrance.wall;
  const eHoriz = eWall === 'north' || eWall === 'south';
  const expDoors = [
    { tag: `вход ${eWall}/${D.entrance.offset}`,
      x: eHoriz ? D.entrance.offset : (eWall === 'west' ? -D.outer.w / 2 : D.outer.w / 2),
      z: eHoriz ? (eWall === 'north' ? -D.outer.d / 2 : D.outer.d / 2) : D.entrance.offset,
      h: D.entrance.h - 0.12 }
  ];
  const tExit = D.terrace && D.terrace.present && D.terrace.exit;
  if (tExit)
    expDoors.push({ tag: `выход ${tExit.x}`, x: tExit.x, z: D.outer.d / 2,
      h: (tExit.h ?? 2.1) - 0.12 });
  let doorErr = [];
  if (info.doors.length !== expDoors.length)
    doorErr.push(`нарисовано ${info.doors.length} ≠ ${expDoors.length}`);
  for (const e of expDoors) {
    const m = info.doors.find(d => Math.abs(d.x - e.x) < 0.01 && Math.abs(d.z - e.z) < 0.05);
    if (!m) doorErr.push(`${e.tag}: полотно не найдено`);
    else if (Math.abs(m.h - e.h) > 0.01) doorErr.push(`${e.tag}: высота ${m.h} ≠ ${e.h}`);
  }
  add('3D ↔ данные', `двери наружные: вход${tExit ? ' + выход на террасу' : ''} (${expDoors.length} шт.)`,
      doorErr.length === 0, doorErr.join('; '));

  // ---------- ошибки консоли ----------
  add('страница', 'без ошибок JS на странице', errors.length === 0, errors.join('; '));

  await browser.close();
  server.close();

  for (const r of results)
    console.log('  ' + (r.ok ? '✅' : '❌') + ' [' + r.sec + '] ' + r.check + (r.ok ? '' : '  ← ' + r.detail));
  const bad = results.filter(r => !r.ok);
  console.log('\n=== ИТОГ: ' + (results.length - bad.length) + '/' + results.length + ' проверок ОК ===');
  if (bad.length) {
    console.log('Расхождений: ' + bad.length);
    for (const r of bad) console.log('  ❌ [' + r.sec + '] ' + r.check + ' ← ' + r.detail);
    process.exit(1);
  }
  process.exit(0);
})().catch(e => {
  console.error('Ошибка запуска:', e.message);
  if (/playwright/i.test(e.message)) console.error('Подсказка: npm i playwright');
  server.close();
  process.exit(2);
});
