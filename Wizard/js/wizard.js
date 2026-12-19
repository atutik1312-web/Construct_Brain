// js/wizard.js — оболочка визарда: экраны, шаги, навигация, валидация
// Конфиг шагов — js/steps.js (зеркало 03_Design/03_05); состояние — js/state.js;
// экспорт md/JS — js/export.js. Всё статическое, без серверной логики.

import { STEPS, gateChecks, sumInfo, EXAMPLE } from './steps.js';
import { get, set, setVal, blank, reset, toJson, fromJson, download, row } from './state.js';
import { buildBrief, buildProjectData } from './export.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const progress = document.getElementById('progress');

let screen = 'welcome';   // welcome | step | gate | done
let stepIdx = 0;
let files = [];           // File-объекты шага 8 (meta — в state.graphics.files)

/* ================= УТИЛИТЫ ================= */
const h = s => String(s ?? '').replace(/[&<>"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const val = (s, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), s);

function setByPath(path, v) {
  const keys = path.split('.');
  const s = get();
  const copy = JSON.parse(JSON.stringify(s));
  let cur = copy;
  for (let i = 0; i < keys.length - 1; i++) cur = cur[keys[i]];
  cur[keys[keys.length - 1]] = v;
  set(copy);
}

function fieldVisible(f, s) { return !f.when || f.when(s); }

function fieldFilled(f, s) {
  const v = val(s, f.path);
  if (f.pattern) return f.pattern.test(String(v ?? '').trim());
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'number') return v > 0;
  return String(v ?? '').trim().length > 0;
}

function stepValid(st, s) {
  return (st.fields || []).every(f =>
    f.type === 'rooms' || f.type === 'files' || !f.required || !fieldVisible(f, s) || fieldFilled(f, s));
}

/* ================= ПРОГРЕСС ================= */
function renderProgress() {
  const s = get();
  progress.innerHTML = STEPS.map((st, i) => {
    const done = st.checklist.every(c => c.ok(s));
    const cls = screen === 'step' && i === stepIdx ? 'cur' : (done ? 'done' : '');
    return `<div class="dot ${cls}" data-goto="${i}" title="${h(st.title)}"><span>${i + 1}</span></div>`;
  }).join('');
}

// клик по точке прогресса — переход на этап (только на экране шага)
progress.onclick = e => {
  const dot = e.target.closest('[data-goto]');
  if (!dot || screen !== 'step') return;
  stepIdx = +dot.dataset.goto;
  set({ _step: stepIdx });
  render();
  window.scrollTo({ top: 0 });
};

/* ================= ЭКРАНЫ ================= */
function renderWelcome() {
  const s = get();
  const hasDraft = s.meta.name || s.rooms.some(r => r.name);
  app.innerHTML = `
  <div class="screen welcome">
    <h1>Сбор данных для брифа</h1>
    <p class="step-goal">Диалог из <b>8 этапов</b> по сценарию
      <code>03_Design/03_05_Сбор_данных_для_брифа.md</code> — прообраз будущего
      веб-визарда. Ответы сразу падают в поля данных проекта. В конце —
      экспорт готового брифа Ф0 и файла данных.</p>
    <ul>
      <li>⏱ ~15–20 минут; черновик сохраняется автоматически (localStorage).</li>
      <li>📋 Чек-лист каждого этапа закрывается по мере ответов.</li>
      <li>🧮 Сумма площадей проверяется «±5 % от габарита» прямо в этапе 6.</li>
      <li>📄 На выходе: <code>brief_*.md</code> для <code>10_Projects/</code> и
        <code>project-data_*.js</code> для <code>3D_Model/data/</code>.</li>
    </ul>
    ${hasDraft ? `<div class="example-box">📝 Найден незавершённый черновик
      «${h(s.meta.name || 'без имени')}» — можно продолжить.</div>` : ''}
    <div class="exports">
      <button class="btn" id="goStart">${hasDraft ? 'Продолжить черновик' : 'Начать сбор'}</button>
      <button class="btn ghost" id="goExample">Заполнить как «Уютный»</button>
      <button class="btn ghost" id="goImport">Загрузить черновик JSON</button>
    </div>
    <div class="after"><b>Что дальше:</b> после шлюза Ф0 скачайте два файла →
      положите бриф в <code>10_Projects/</code>, чертежи клиента — в
      <code>10_Projects/attachments/&lt;слаг&gt;/</code>, данные — в
      <code>3D_Model/data/</code> → открывайте Ф1 по дорожной карте.</div>
  </div>`;
  nav.innerHTML = `<span class="step-label">Визард Ф0 · Construct Brain</span><span></span>`;

  document.getElementById('goStart').onclick = () => {
    stepIdx = get()._step || 0;
    screen = 'step'; render();
  };
  document.getElementById('goExample').onclick = () => {
    if (!confirm('Заполнить все поля примером «Уютный»? Текущий черновик будет заменён.')) return;
    set(Object.assign(JSON.parse(JSON.stringify(EXAMPLE)), { _step: 0 }));
    screen = 'gate'; render();
  };
  document.getElementById('goImport').onclick = () => document.getElementById('jsonImport').click();
}

/* ================= ЭКРАН ШАГА ================= */
function renderStep() {
  const s = get();
  const st = STEPS[stepIdx];
  const banner = st.banner ? st.banner(s) : null;

  app.innerHTML = `
  <div class="screen">
    <h1><span style="color:var(--warm);font-size:16px;display:block;font-weight:600">ЭТАП ${stepIdx + 1} / 8</span>${h(st.title)}</h1>
    <p class="step-goal">${h(st.goal)}</p>
    ${banner ? `<div class="example-box">${banner}</div>` : ''}
    <div class="card"><h3>Вопросы</h3><div id="fields">${(st.fields || []).map(f => fieldHtml(f, s)).join('')}</div></div>
    <div class="card"><h3>Чек-лист этапа</h3>
      <ul class="checklist" id="checklist">${st.checklist.map(c =>
        `<li class="${c.ok(s) ? 'ok' : ''}">${h(c.text)}</li>`).join('')}</ul>
    </div>
  </div>`;

  bindFields(st);
  renderProgress();
  renderNav(st, s);
}

function fieldHtml(f, s) {
  const v = val(s, f.path);
  if (!fieldVisible(f, s)) return '';
  const tip = f.tip ? `<span class="tip">${h(typeof f.tip === 'function' ? f.tip(s) : f.tip)}</span>` : '';
  const err = `<span class="err">${h(f.patternHint || 'Обязательное поле')}</span>`;
  const req = f.required ? '' : '';

  if (f.type === 'rooms') return roomsHtml(s);
  if (f.type === 'files') return filesHtml(s);

  if (f.type === 'checks') {
    return `<div class="field" data-field="${f.path}"><label>${h(f.label)}${req}</label>${tip}
      <div class="checks">${f.options.map(o =>
        `<label><input type="checkbox" data-checks="${h(o)}" ${v.includes(o) ? 'checked' : ''}> ${h(o)}</label>`).join('')}
      </div>${err}</div>`;
  }
  if (f.type === 'checkbox') {
    return `<div class="field" data-field="${f.path}"><label style="font-weight:400">
      <input type="checkbox" data-path="${f.path}" ${v ? 'checked' : ''}> <b>${h(f.label)}</b></label>${tip}</div>`;
  }

  let input;
  const common = `data-path="${f.path}" ${f.required ? 'data-req="1"' : ''}`;
  if (f.type === 'select') {
    input = `<select ${common}>${f.options.map(o =>
      `<option ${o === v ? 'selected' : ''}>${h(o)}</option>`).join('')}</select>`;
  } else if (f.type === 'textarea') {
    input = `<textarea ${common}>${h(v)}</textarea>`;
  } else if (f.type === 'number') {
    input = `<input type="number" ${common} value="${h(v)}" min="${f.min ?? 0}" max="${f.max ?? ''}" step="${f.step ?? 'any'}">`;
  } else if (f.type === 'date') {
    input = `<input type="date" ${common} value="${h(v)}">`;
  } else {
    input = `<input type="text" ${common} value="${h(v)}" placeholder="${h(f.patternHint || '')}">`;
  }
  return `<div class="field" data-field="${f.path}"><label>${h(f.label)}${req}</label>${tip}${input}${err}</div>`;
}

/* ---- таблица помещений ---- */
function roomsHtml(s) {
  const si = sumInfo(s);
  return `<div class="field"><label>Таблица помещений</label>
    <span class="tip">Построчно: комната → площадь (м²) → ориентация/пожелание. Терраса в сумму не входит.</span>
    <table><thead><tr><th>Помещение</th><th style="width:110px">Площадь, м²</th>
      <th>Ориентация / пожелание</th><th style="width:44px"></th></tr></thead>
    <tbody id="roomsBody">${s.rooms.map((r, i) => `
      <tr>
        <td><input data-room="${i}" data-key="name" value="${h(r.name)}" placeholder="Спальня"></td>
        <td><input data-room="${i}" data-key="area" type="number" min="0.5" step="0.5" value="${h(r.area)}"></td>
        <td><input data-room="${i}" data-key="orient" value="${h(r.orient)}" placeholder="север, тихая сторона"></td>
        <td><button class="del" data-delroom="${i}" title="Удалить строку" style="border:none;background:#f8e6e4;color:var(--danger);border-radius:7px;padding:6px 9px;cursor:pointer">×</button></td>
      </tr>`).join('')}</tbody></table>
    <div style="margin-top:10px"><button class="btn ghost small" id="addRoom">+ комната</button></div>
    <div class="sum ${si.ok ? '' : 'bad'}" id="sumBox">
      <span>Сумма: <b>${h(String(si.sum).replace('.', ','))} м²</b></span>
      <span>габарит застройки: ${h(String(si.target).replace('.', ','))} м²</span>
      <span class="pill ${si.ok ? 'ok' : 'bad'}">${si.pct === null ? 'задайте габариты (этап 5)' : `расхождение ${h(String(si.pct).replace('.', ','))} % ${si.ok ? '— норма ±5 % ✅' : '— больше ±5 % ⛔'}`}</span>
    </div></div>`;
}

/* ---- файлы (drag&drop) ---- */
function filesHtml(s) {
  return `<div class="field"><label>Чертежи и референсы клиента</label>
    <span class="tip">Эскизная планировка, фасады, план участка, фото-референсы. jpg/png/pdf.
      ВАЖНО: координаты из картинок НЕ берутся — это вопрос и референс стиля (правило Ф0).</span>
    <div class="drop" id="drop">📎 Перетащите файлы сюда<br><span class="hint">или нажмите для выбора</span></div>
    <input type="file" id="filePick" multiple accept=".jpg,.jpeg,.png,.pdf,image/*,application/pdf" hidden>
    <ul class="filelist">${s.graphics.files.map((f, i) => `
      <li><span class="fname">${h(f.name)}</span>
        <select data-filetype="${i}">
          ${['Планировка / эскиз', 'Фасад', 'План участка', 'Референс стиля', 'Другое'].map(t =>
            `<option ${t === f.type ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
        <input data-filenote="${i}" value="${h(f.note || '')}" placeholder="что подтвердил клиент"
          style="flex:1;min-width:150px;padding:6px 9px;border:1px solid var(--line);border-radius:7px;font-size:13px">
        <button class="del" data-delfile="${i}">удалить</button></li>`).join('')}
    </ul>
    ${s.graphics.files.length ? '' : '<p class="hint" style="margin-top:8px">Можно пропустить — но вложения ускоряют Ф1.</p>'}
  </div>`;
}

/* ---- привязка событий шага ---- */
function bindFields(st) {
  const s = get();

  // текст/число/дата/селект → состояние (без перерисовки — чтобы не терять фокус)
  app.querySelectorAll('[data-path]').forEach(el => {
    const ev = el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input';
    el.addEventListener(ev, () => {
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'number' && v !== '') v = +v;
      setByPath(el.dataset.path, v);
      el.closest('.field')?.classList.remove('invalid');
      refreshStepChrome(st);
    });
    if (el.tagName === 'SELECT') {
      el.addEventListener('change', () => renderStep()); // when-поля могли появиться/исчезнуть
    }
  });

  // чекбоксы-списки
  app.querySelectorAll('[data-checks]').forEach(el => {
    el.addEventListener('change', () => {
      const path = el.closest('.field').dataset.field;
      const cur = [...val(get(), path)];
      const opt = el.dataset.checks;
      setByPath(path, el.checked ? [...cur, opt] : cur.filter(o => o !== opt));
      refreshStepChrome(st);
    });
  });

  // таблица помещений
  app.querySelectorAll('[data-room]').forEach(el => {
    el.addEventListener('input', () => {
      const s2 = get();
      const rooms = s2.rooms.map(r => ({ ...r }));
      rooms[+el.dataset.room][el.dataset.key] =
        el.dataset.key === 'area' ? (el.value === '' ? '' : +el.value) : el.value;
      set({ rooms });
      refreshStepChrome(st);
      updateSum();
    });
  });
  document.getElementById('addRoom')?.addEventListener('click', () => {
    set({ rooms: [...get().rooms, row()] });
    renderStep();
  });
  app.querySelectorAll('[data-delroom]').forEach(el => {
    el.addEventListener('click', () => {
      const rooms = get().rooms.filter((_, i) => i !== +el.dataset.delroom);
      set({ rooms: rooms.length ? rooms : [row()] });
      renderStep();
    });
  });

  // файлы
  const drop = document.getElementById('drop');
  const pick = document.getElementById('filePick');
  if (drop) {
    drop.onclick = () => pick.click();
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); };
    pick.onchange = () => addFiles(pick.files);
  }
  app.querySelectorAll('[data-filetype]').forEach(el => {
    el.addEventListener('change', () => {
      const g = get().graphics;
      g.files[+el.dataset.filetype].type = el.value;
      set({ graphics: { ...g } });
    });
  });
  app.querySelectorAll('[data-filenote]').forEach(el => {
    el.addEventListener('input', () => {
      const g = get().graphics;
      g.files[+el.dataset.filenote].note = el.value;
      set({ graphics: { ...g } });
    });
  });
  app.querySelectorAll('[data-delfile]').forEach(el => {
    el.addEventListener('click', () => {
      const i = +el.dataset.delfile;
      files.splice(i, 1);
      const g = get().graphics;
      g.files.splice(i, 1);
      set({ graphics: { ...g } });
      renderStep();
    });
  });
}

function addFiles(fileList) {
  const g = get().graphics;
  const next = [...g.files];
  for (const f of fileList) {
    files.push(f);
    next.push({ name: f.name, type: guessType(f.name), note: '' });
  }
  set({ graphics: { ...g, files: next } });
  renderStep();
}

function guessType(name) {
  const n = name.toLowerCase();
  if (/plan|план|uchast|участ/.test(n)) return 'План участка';
  if (/fasad|фасад/.test(n)) return 'Фасад';
  if (/planirov|планиров|layout|floor/.test(n)) return 'Планировка / эскиз';
  return 'Референс стиля';
}

function updateSum() {
  const box = document.getElementById('sumBox');
  if (!box) return;
  const si = sumInfo(get());
  box.className = `sum ${si.ok ? '' : 'bad'}`;
  box.innerHTML = `
    <span>Сумма: <b>${h(String(si.sum).replace('.', ','))} м²</b></span>
    <span>габарит застройки: ${h(String(si.target).replace('.', ','))} м²</span>
    <span class="pill ${si.ok ? 'ok' : 'bad'}">${si.pct === null ? 'задайте габариты (этап 5)' : `расхождение ${h(String(si.pct).replace('.', ','))} % ${si.ok ? '— норма ±5 % ✅' : '— больше ±5 % ⛔'}`}</span>`;
}

function refreshStepChrome(st) {
  const s = get();
  document.getElementById('checklist').innerHTML =
    st.checklist.map(c => `<li class="${c.ok(s) ? 'ok' : ''}">${h(c.text)}</li>`).join('');
  renderProgress();
}

/* ---- навигация ---- */
function renderNav(st, s) {
  nav.innerHTML = `
    <button class="btn ghost" id="btnPrev" ${stepIdx === 0 ? 'disabled' : ''}>← Назад</button>
    <span class="step-label" id="stepLabel">Этап ${stepIdx + 1} из 8</span>
    <button class="btn" id="btnNext">${stepIdx === STEPS.length - 1 ? 'К шлюзу Ф0 →' : 'Далее →'}</button>`;
  document.getElementById('btnPrev').onclick = () => { stepIdx--; set({ _step: stepIdx }); render(); };
  document.getElementById('btnNext').onclick = () => {
    const s2 = get();   // свежее состояние — поля могли заполниться после рендера
    if (!stepValid(st, s2)) {
      st.fields.forEach(f => {
        if (f.required && fieldVisible(f, s2) && !fieldFilled(f, s2))
          app.querySelector(`.field[data-field="${f.path}"]`)?.classList.add('invalid');
      });
      app.querySelector('.field.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (stepIdx === STEPS.length - 1) { screen = 'gate'; }
    else { stepIdx++; set({ _step: stepIdx }); }
    render();
    window.scrollTo({ top: 0 });
  };
}

/* ================= ЭКРАН ШЛЮЗА ================= */
function renderGate() {
  const s = get();
  const checks = gateChecks(s);
  const allOk = checks.every(c => c.ok);
  const si = sumInfo(s);

  app.innerHTML = `
  <div class="screen">
    <h1><span style="color:var(--warm);font-size:16px;display:block;font-weight:600">ЗАКРЫТИЕ СБОРА</span>Шлюз Ф0</h1>
    <p class="step-goal">Чек-лист брифа (10_07 §7) + «нет незакрытых [уточнить]».
      Когда всё зелёное — сбор завершён, открыт переход к Ф1.</p>
    ${allOk ? `<div class="gate-ok"><b>✅ Сбор завершён — открыт переход к Ф1</b><br>
      <span class="hint">Скачайте два файла ниже и разложите по папкам (инструкция после экспорта).</span></div>` : ''}
    <div class="card"><h3>Проверки</h3>
      <ul class="gate-list">${checks.map(c => `
        <li class="${c.ok ? 'ok' : 'no'}">${h(c.text)}
          ${c.manual ? `<label style="display:inline-flex;gap:6px;align-items:center;margin-left:8px;font-size:13px">
            <input type="checkbox" data-ack="${c.manual}" ${s.gate[c.manual] ? 'checked' : ''}> подтверждаю</label>` : ''}
        </li>`).join('')}</ul>
    </div>
    <div class="card"><h3>Экспорт</h3>
      <p class="hint">Сумма площадей: ${h(String(si.sum).replace('.', ','))} из ${h(String(si.target).replace('.', ','))} м²
        (±5 %). Скачивание работает всегда; «готовые» файлы имеют смысл после зелёного шлюза.</p>
      <div class="exports">
        <button class="btn ${allOk ? '' : 'ghost'}" id="expMd">📄 Скачать brief_${h(s.meta.slug || 'project')}_Ф0.md</button>
        <button class="btn ${allOk ? '' : 'ghost'}" id="expJs">⚙️ Скачать project-data_${h(s.meta.slug || 'project')}.js</button>
        <button class="btn ghost" id="expJson">💾 Черновик JSON</button>
        <button class="btn ghost" id="btnRestart" style="border-color:var(--danger);color:var(--danger)">Начать заново</button>
      </div>
      ${allOk ? `<div class="after"><b>Разложить файлы:</b><ol>
        <li>Бриф → <code>10_Projects/</code> (переименуйте в <code>10_XX_Бриф_${h(s.meta.name)}_Ф0.md</code>, XX — номер).</li>
        <li>Файлы клиента → <code>10_Projects/attachments/${h(s.meta.slug)}/</code> (перетащите из браузера).</li>
        <li><code>project-data_${h(s.meta.slug)}.js</code> → <code>3D_Model/data/</code>.</li>
        <li>Откройте Ф1 по <code>03_Design/03_04</code> — перегородки, двери, окна.</li>
      </ol></div>` : ''}
    </div>
  </div>`;

  app.querySelectorAll('[data-ack]').forEach(el => {
    el.addEventListener('change', () => {
      const g = get().gate;
      set({ gate: { ...g, [el.dataset.ack]: el.checked } });
      renderGate(); renderProgress();
    });
  });
  document.getElementById('expMd').onclick = () => {
    download(`brief_${s.meta.slug || 'project'}_Ф0.md`, buildBrief(s), 'text/markdown;charset=utf-8');
  };
  document.getElementById('expJs').onclick = () =>
    download(`project-data_${s.meta.slug || 'project'}.js`, buildProjectData(s), 'text/javascript;charset=utf-8');
  document.getElementById('expJson').onclick = () =>
    download(`brief_${s.meta.slug || 'project'}_draft.json`, toJson(), 'application/json');
  document.getElementById('btnRestart').onclick = () => {
    if (!confirm('Удалить черновик и начать заново?')) return;
    reset(); screen = 'welcome'; render();
  };

  nav.innerHTML = `
    <button class="btn ghost" id="btnPrev">← К этапам</button>
    <span class="step-label">${allOk ? 'Шлюз пройден ✅' : `Осталось закрыть: ${checks.filter(c => !c.ok).length}`}</span>
    <span></span>`;
  document.getElementById('btnPrev').onclick = () => { screen = 'step'; stepIdx = STEPS.length - 1; render(); };
}

/* ================= ЭКРАН «ГОТОВО» ================= */
function renderDone() {
  const s = get();
  app.innerHTML = `
  <div class="screen">
    <h1>✅ Бриф выгружен</h1>
    <p class="step-goal">Файлы сохранены в «Загрузки». Разложите их по папкам — и Ф0 закрыт.</p>
    <div class="card"><h3>Чек-лист разложения</h3>
      <ul class="checklist">
        <li class="ok">brief_${h(s.meta.slug)}_Ф0.md → <code>10_Projects/</code> (переименовать с номером 10_XX)</li>
        <li class="ok">чертежи клиента → <code>10_Projects/attachments/${h(s.meta.slug)}/</code></li>
        <li class="ok">project-data_${h(s.meta.slug)}.js → <code>3D_Model/data/</code></li>
        <li class="ok">пройти шлюз Ф0 (§7 брифа) → открыть Ф1: перегородки, двери, окна</li>
      </ul></div>
    <div class="exports">
      <button class="btn ghost" id="backGate">← Вернуться к шлюзу</button>
      <button class="btn ghost" id="btnRestart2">Новый проект</button>
    </div>
  </div>`;
  nav.innerHTML = `<span class="step-label">Готово</span><span></span>`;
  document.getElementById('backGate').onclick = () => { screen = 'gate'; render(); };
  document.getElementById('btnRestart2').onclick = () => {
    if (!confirm('Начать новый проект? Текущий черновик будет удалён (JSON можно сохранить).')) return;
    reset(); screen = 'welcome'; render();
  };
}

/* ================= ГЛАВНЫЙ РЕНДЕР ================= */
function render() {
  if (screen === 'welcome') renderWelcome();
  else if (screen === 'step') renderStep();
  else if (screen === 'gate') renderGate();
  else renderDone();
  if (screen !== 'welcome') renderProgress();
}

/* ---- шапка: JSON-экспорт/импорт ---- */
document.getElementById('btnJson').onclick = () =>
  download(`brief_${get().meta.slug || 'draft'}_draft.json`, toJson(), 'application/json');

document.getElementById('jsonImport').addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      fromJson(rd.result);
      stepIdx = get()._step || 0;
      screen = 'step'; render();
    } catch (err) {
      alert('Не удалось прочитать черновик: ' + err.message);
    }
  };
  rd.readAsText(f);
  e.target.value = '';
});

render();
