// js/viewer.js — ТОЧКА ВХОДА 3D-ВИЗУАЛИЗАТОРА
// Сцена, камера, свет, цикл рендера и UI (табы, этажи, цвета, легенда).
// Геометрия дома — в js/model.js (buildModel), данные — в data/project-data.js.
// ВАЖНО: модульная версия работает только через локальный сервер (http://),
// открытие через file:// блокируется CORS (§7.7 документации).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { validateProject } from './validate.js';
import { buildModel } from './model.js';

// Данные проекта: по умолчанию — project-data.js («Семейный»),
// ?data=<имя> — другой файл data/project-data_<имя>.js (проект «Уютный»: ?data=uyutnyi).
// Один модуль геометрии на все проекты — дорожная карта, Ф3.
const DATA_KEY = new URLSearchParams(location.search).get('data');
const DATA = DATA_KEY
  ? (await import(`../data/project-data_${DATA_KEY}.js`)).default
  : (await import('../data/project-data.js')).default;

/* ============================================================
   ВАЛИДАЦИЯ JSON — предупреждения, не блокирует показ
   ============================================================ */
const warns = validateProject(DATA);
const warnBadge = document.getElementById('warnBadge');
if (warns.length) {
  warnBadge.textContent = '⚠ Данные не прошли валидацию: ' + warns.length +
    ' предупрежд. (детали в консоли)';
  warnBadge.classList.add('show');
  console.warn('Валидация проекта:', warns);
}

/* ============================================================
   СЦЕНА
   ============================================================ */
const stage = document.getElementById('stage');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe7e2);
scene.fog = new THREE.Fog(0xdfe7e2, 40, 90);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2.1;
controls.minDistance = 6;
controls.maxDistance = 60;

scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a8d, 0.75));
const sun = new THREE.DirectionalLight(0xfff4e2, 1.15);
sun.position.set(14, 20, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(45, 48),
  new THREE.MeshStandardMaterial({ color: 0xcfd9c8, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

/* ============================================================
   МОДЕЛЬ (ядро)
   ============================================================ */
const M = buildModel(scene, DATA);
const { roof: gRoof, upper: gUpper, plan: gPlan, piles: gPiles } = M.groups;
const { wall: matWall, roof: matRoof } = M.materials;
const { fh } = M.dims;

/* ============================================================
   ЛЕГЕНДА
   ============================================================ */
const legend = document.getElementById('legend');
function fmtArea(a) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(a) + ' м²';
}
for (const r of DATA.rooms) {
  const s = document.createElement('span');
  s.innerHTML = `<i class="dot" style="background:${r.color}"></i>${r.name} — ${fmtArea(r.area)}`;
  legend.appendChild(s);
}

/* ============================================================
   ПЕРЕКЛЮЧАТЕЛИ (вкладки, этажи, цвета)
   ============================================================ */
const tabs = document.querySelectorAll('.tab');
const floorSwitch = document.getElementById('floorSwitch');
const hint = document.getElementById('hint');
let view = 'house';
let currentFloor = 0;

for (let f = 0; f < DATA.floors; f++) {
  const b = document.createElement('button');
  b.className = 'floor-btn' + (f === 0 ? ' active' : '');
  b.dataset.floor = f;
  b.textContent = (f + 1) + ' этаж';
  floorSwitch.appendChild(b);
}

function applyFloorFilter(f) {
  currentFloor = f;
  for (const [fl, arr] of Object.entries(M.floorLabels))
    arr.forEach(o => o.visible = +fl === f);
  gPiles.visible = (view === 'plan');
}

function setView(v) {
  view = v;
  tabs.forEach(t => t.classList.toggle('active', t.dataset.view === v));
  const isHouse = v === 'house';
  gRoof.visible = isHouse;
  gUpper.visible = isHouse;
  gPlan.visible = !isHouse;
  gPiles.visible = !isHouse;
  legend.classList.toggle('show', !isHouse);
  floorSwitch.classList.toggle('show', !isHouse);
  hint.textContent = isHouse
    ? 'Поверните модель: перетащите мышью'
    : 'Вид сверху: планировка без крыши и перекрытий';
  if (!isHouse) {
    camera.position.set(0, 30, 12);
    controls.target.set(0, fh, 0);
    applyFloorFilter(currentFloor);
  } else {
    camera.position.set(14, 11, 16);
    controls.target.set(0, 2, 0);
  }
  controls.update();
}
tabs.forEach(t => t.addEventListener('click', () => setView(t.dataset.view)));

document.querySelectorAll('.floor-btn').forEach(b => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.floor-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    applyFloorFilter(+b.dataset.floor);
  });
});

const wallSwatch = document.getElementById('wallSwatch');
const roofSwatch = document.getElementById('roofSwatch');
function syncSwatches() {
  wallSwatch.style.background = '#' + matWall.color.getHexString();
  roofSwatch.style.background = '#' + matRoof.color.getHexString();
}
document.getElementById('wallColor').addEventListener('change', e => {
  matWall.color.set(e.target.value); syncSwatches();
});
document.getElementById('roofColor').addEventListener('change', e => {
  matRoof.color.set(e.target.value); syncSwatches();
});
syncSwatches();

/* ============================================================
   ПОДСКАЗКА И АВТОПОВОРОТ
   ============================================================ */
let hinted = false;
controls.addEventListener('start', () => {
  if (!hinted) { hinted = true; hint.style.opacity = '0'; }
});

/* ============================================================
   РАЗМЕР И ЦИКЛ РЕНДЕРА
   ============================================================ */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);
resize();
setView('house');

let t0 = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (!hinted && view === 'house') {
    const dt = (now - t0) / 1000;
    const r = Math.hypot(camera.position.x, camera.position.z);
    const a = Math.atan2(camera.position.z, camera.position.x) + dt * .18;
    camera.position.x = Math.cos(a) * r;
    camera.position.z = Math.sin(a) * r;
    t0 = now;
  }
  controls.update();
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

/* ============================================================
   ОТЛАДОЧНЫЙ ХУК ДЛЯ АВТОМАТИЧЕСКИХ СКРИНШОТОВ
   (3D_Renders/make-screenshots.js): позиционирование камеры
   без мыши и остановка автоповорота. На работу модели
   не влияет, пользователям не мешает.
   ============================================================ */
window.__viewer = {
  camera,
  controls,
  data: DATA,                 // данные загруженного проекта (для валидатора Ф3)
  model: M,                   // groups/dims/materials buildModel (для валидатора Ф3)
  box3(obj) { const b = new THREE.Box3().setFromObject(obj);
              return { min: b.min.toArray(), max: b.max.toArray() }; }, // замер габаритов в сцене
  stopAutoRotate() { hinted = true; hint.style.opacity = '0'; },
  setView,
  resize,
  // скрыть подписи комнат и цветные подложки пола (для чистых скриншотов)
  hideLabels() {
    for (const arr of Object.values(M.floorLabels))
      for (const o of arr) o.visible = false;
  }
};
