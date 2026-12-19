// make-screenshots.js — автоматические скриншоты 3D-модели для рендеров
// Снимает модель с трёх ракурсов (ЮВ / юг / север) в чистом виде:
// без подписей, легенды и подсказки — как «манекен» для последующей
// отрисовки в нейросети (см. README папки 3D_Renders).
//
// Запуск (сервер 3D_Model должен быть поднят: python -m http.server 8123):
//   NODE_PATH=<папка с node_modules playwright> node make-screenshots.js [проект]
// Проект: без аргумента — «Семейный» (project-data.js), 'uyutnyi' — «Уютный»
// (?data=uyutnyi, файлы shot_uyutnyi_*.png). Playwright + Chromium: npm i playwright

const path = require('path');
const { chromium } = require('playwright');

const PROJECT = process.argv[2] || '';            // '' — «Семейный», 'uyutnyi' — «Уютный»
const PREFIX = PROJECT ? `shot_${PROJECT}_` : 'shot_';
const BASE = 'http://localhost:8123/model.html' + (PROJECT ? `?data=${PROJECT}` : '');
const OUT = __dirname;

// Ракурсы: [имя файла, позиция камеры, точка взгляда]
// Система координат модели: +z — юг (вход/терраса), +x — восток.
const ANGLES = [
  [`${PREFIX}01_yugo-vostok.png`, { x: 11, y: 6.5, z: 13 }, { x: 0, y: 2.4, z: 0 }], // юго-восток (главный)
  [`${PREFIX}02_yug.png`,         { x: 0,  y: 4.5, z: 18 }, { x: 0, y: 2.6, z: 0 }], // юг (длинный фасад)
  [`${PREFIX}03_sever.png`,        { x: -8, y: 6,   z: -16 }, { x: 0, y: 2.4, z: 0 }], // север (зад)
];

// 4-й ракурс — аксонометрия режима «Планировка» (без крыши): отдельный
// проход, т.к. требует переключения вида и скрытия подписей комнат.
const PLAN_ANGLE = {
  file: `${PREFIX}04_plan-axon.png`,
  // камера близко (dist ≈ 14 м при FOV 45°) — дом занимает почти весь кадр
  pos: { x: 8, y: 9.5, z: 8 },
  target: { x: 0, y: 1, z: 0 },
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
    deviceScaleFactor: 2, // скриншот ~2x для качества
  });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__viewer, { timeout: 15000 });

  // Чистый кадр: гасим подсказку, останавливаем автоповорот
  await page.evaluate(() => {
    window.__viewer.stopAutoRotate();
    const h = document.getElementById('hint');
    if (h) h.style.display = 'none';
  });

  // Снимок canvas'а: locator.screenshot() ждёт «стабильности» элемента и на
  // тяжёлых кадрах упирается в таймаут, поэтому берём bbox и снимаем clip'ом.
  const shotStage = async (file) => {
    const box = await page.locator('#stage canvas').boundingBox();
    await page.screenshot({ path: path.join(OUT, file), clip: box, timeout: 120000 });
  };

  for (const [file, pos, target] of ANGLES) {
    await page.evaluate(({ pos, target }) => {
      const v = window.__viewer;
      v.setView('house');
      v.camera.position.set(pos.x, pos.y, pos.z);
      v.controls.target.set(target.x, target.y, target.z);
      v.controls.update();
    }, { pos, target });

    // два кадра анимации, чтобы отрисовка гарантированно обновилась
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    await shotStage(file);
    console.log('saved:', file);
  }

  // 4-й кадр: аксонометрия режима «Планировка» (без крыши и перекрытий)
  await page.evaluate(({ pos, target }) => {
    const v = window.__viewer;
    v.setView('plan');            // скрывает крышу, показывает перегородки
    v.hideLabels();               // ПОСЛЕ setView: тот снова включает подписи этажа
    v.camera.position.set(pos.x, pos.y, pos.z);
    v.controls.target.set(target.x, target.y, target.z);
    v.controls.update();
  }, { pos: PLAN_ANGLE.pos, target: PLAN_ANGLE.target });
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await shotStage(PLAN_ANGLE.file);
  console.log('saved:', PLAN_ANGLE.file);

  await browser.close();
  process.exit(0); // страховка: Chromium иногда подвисает при закрытии
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
