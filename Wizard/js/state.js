// js/state.js — состояние визарда: черновик, автосохранение, экспорт/импорт JSON
// Хранилище: localStorage (черновик) + скачивание JSON (перенос между браузерами/машинами).

const KEY = 'wizard-brief-v1';

export const blank = () => ({
  meta: { name: '', kind: 'индивидуальный', slug: '', date: '' },
  family: { occupants: '', priorities: [], noList: '', basis: '' },
  budget: { min: '', max: '', startWork: '', packaging: 'коробка «под ключ» целиком' },
  site: { northHow: '', relief: '', utilities: '', mainFacade: '', setback: '' },
  house: { w: '', d: '', floors: '1', ceiling: '', roof: '', roofMat: 'металлочерепица',
    foundation: '', insulation: '200/200/250 — базовая комплектация' },
  rooms: [row(), row(), row()],
  roomsNote: '',
  openings: { entranceWall: '', tambar: true, terrace: false, terraceW: '', terraceD: '',
    terraceSide: 'юг', canopy: true, panorama: false, windowsNote: '' },
  graphics: { files: [], unresolved: '' },
  gate: { sizesAck: false, fitAck: false, clarifyAck: false },
  _step: 0,
});

export function row() { return { name: '', area: '', orient: '' }; }

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return Object.assign(blank(), JSON.parse(raw));
  } catch (e) { /* повреждённый черновик — начинаем заново */ }
  return blank();
}

export function get() { return state; }

export function set(upd) {
  state = Object.assign(state, upd);
  save();
}

export function reset() {
  state = blank();
  save();
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* приватный режим */ }
}

// Путь вида "meta.name" → значение
export function val(s, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), s);
}

// Установка по пути (иммутабельно для простоты: копируем верхний уровень)
export function setVal(path, v) {
  const keys = path.split('.');
  const next = { ...state };
  let cur = next;
  for (let i = 0; i < keys.length - 1; i++) {
    cur[keys[i]] = { ...cur[keys[i]] };
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = v;
  state = next;
  save();
}

// ---------- экспорт/импорт JSON ----------
export function toJson() {
  return JSON.stringify({ format: 'construct-brain-brief', version: 1,
    exported: new Date().toISOString(), data: state }, null, 2);
}

export function fromJson(text) {
  const o = JSON.parse(text);
  const d = o && (o.data || o); // принимаем и наш формат, и «сырой» объект
  if (!d || typeof d !== 'object' || !d.meta) throw new Error('не похоже на черновик брифа');
  state = Object.assign(blank(), d);
  save();
  return state;
}

export function download(filename, content, mime = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
