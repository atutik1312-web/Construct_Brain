// js/steps.js — КОНФИГ 8 шагов визарда
//
// Зеркало файла 03_Design/03_05_Сбор_данных_для_брифа.md (§1 сводка, §2 этапы,
// §4 карта «этап → поле данных → раздел брифа»). Каждый вопрос — данные:
//   { path, type, label, tip, options, required, when, toData }
// type: text | number | date | select | textarea | checks | checkbox | rooms | files
// toData — куда значение падает в project-data (§4 карты соответствия).
// Меняя этот файл, вы меняете и визард, и (в будущем) серверный веб-визард.

/* ============ 1. МЕТАДАННЫЕ ============ */
const metaStep = {
  id: 'meta',
  title: 'Метаданные проекта',
  goal: 'Завести карточку проекта — чтобы все материалы (бриф, данные, чертежи) имели имя.',
  fields: [
    { path: 'meta.name', type: 'text', label: 'Рабочее имя проекта',
      tip: 'Для шапок и штампов чертежей (без кавычек в имени файла)', required: true, toData: 'name' },
    { path: 'meta.kind', type: 'select', label: 'Тип проекта', required: true,
      options: ['индивидуальный', 'адаптация типового'], toData: '—' },
    { path: 'meta.slug', type: 'text', label: 'Имя файла (латиницей)',
      tip: 'Только a-z, 0-9, «-» и «_»: станет part имени data/project-data_<имя>.js',
      required: true, pattern: /^[a-z0-9][a-z0-9_-]*$/, patternHint: 'латиница в нижнем регистре, напр. uyutnyi',
      toData: 'файл data/<имя>.js' },
    { path: 'meta.date', type: 'date', label: 'Дата старта Ф0', required: true, toData: '—' },
  ],
  checklist: [
    { text: 'Имя зафиксировано', ok: s => !!s.meta.name.trim() },
    { text: 'Тип определён', ok: s => !!s.meta.kind },
    { text: 'Имя файла (латиницей) задано', ok: s => /^[a-z0-9][a-z0-9_-]*$/.test(s.meta.slug) },
    { text: 'Дата старта есть', ok: s => !!s.meta.date },
  ],
};

/* ============ 2. КТО ЖИВЁТ ============ */
const familyStep = {
  id: 'family',
  title: 'Кто живёт (сценарий)',
  goal: 'Понять компоновку — кто и как пользуется домом. Прямой вход в Ф1: приоритеты становятся комнатами и их ориентацией.',
  fields: [
    { path: 'family.occupants', type: 'textarea', label: 'Кто будет жить?',
      tip: 'Состав семьи, возраст детей, перспективы (второй ребёнок, гости, пожилые родители)',
      required: true, toData: 'обоснование §5 брифа' },
    { path: 'family.priorities', type: 'checks', label: 'Что важнее всего? (топ-приоритеты)',
      options: ['Общая кухня-гостиная как центр дома', 'Отдельные спальни', 'Много хранения',
        'Без лестницы (одноэтажность)', 'Тёплый тамбур', 'Санузел с душем и стиральной машиной',
        'Кабинет / рабочее место', 'Терраса под навесом'],
      required: true, toData: 'обоснование §5 брифа' },
    { path: 'family.noList', type: 'textarea', label: 'Обязательные «нет»',
      tip: 'Лестница, открытая планировка, встроенная мебель…', toData: '—' },
    { path: 'family.basis', type: 'textarea', label: 'На чём основан выбор?',
      tip: 'Смотрели типовые проекты? Отношение к эталону «Семейный» 80 м²', toData: '—' },
  ],
  checklist: [
    { text: 'Состав семьи зафиксирован', ok: s => !!s.family.occupants.trim() },
    { text: 'Топ-приоритеты названы', ok: s => s.family.priorities.length > 0 },
  ],
};

/* ============ 3. БЮДЖЕТ И СРОКИ ============ */
const budgetStep = {
  id: 'budget',
  title: 'Бюджет и сроки',
  goal: 'Задать рамки — ориентир бюджета (не смета) и календарь. Смета считается в Ф6 (09_01).',
  fields: [
    { path: 'budget.min', type: 'number', label: 'Ориентир бюджета «под ключ», мин (млн ₽)',
      min: 0.1, step: 0.1, required: true, toData: 'метрика презентации Ф6' },
    { path: 'budget.max', type: 'number', label: 'Ориентир бюджета «под ключ», макс (млн ₽)',
      min: 0.1, step: 0.1, required: true, toData: 'метрика презентации Ф6' },
    { path: 'budget.startWork', type: 'text', label: 'Старт работ', hint: 'сезон, год',
      required: true, toData: '—' },
    { path: 'budget.packaging', type: 'select', label: 'Что строим?',
      options: ['коробка «под ключ» целиком', 'этапами (по мере готовности)'], toData: '—' },
  ],
  checklist: [
    { text: 'Диапазон бюджета назван', ok: s => +s.budget.min > 0 && +s.budget.max >= +s.budget.min },
    { text: 'Сезон старта зафиксирован', ok: s => !!s.budget.startWork.trim() },
  ],
};

/* ============ 4. УЧАСТОК И ОРИЕНТАЦИЯ ============ */
const siteStep = {
  id: 'site',
  title: 'Участок и ориентация',
  goal: 'Стороны света, вводы, ограничения — всё, что рисует посадку дома. Конвенция базы: север = −z.',
  fields: [
    { path: 'site.northHow', type: 'text', label: 'Где север? Как определили?',
      tip: 'Компас, приложение на телефоне, план участка — сторона, куда смотрит север',
      required: true, toData: 'стороны света всех чертежей' },
    { path: 'site.relief', type: 'select', label: 'Рельеф', required: true,
      options: ['ровный, без перепадов', 'с перепадом (уклон)', 'террасированный / ступенями'],
      toData: 'влияет на фундамент (Ф2, после геологии)' },
    { path: 'site.utilities', type: 'text', label: 'Ввод коммуникаций и подъезд',
      tip: 'Откуда ввод электричества/воды, откуда въезд на участок', required: true,
      toData: 'сторона входной двери (этап 7)' },
    { path: 'site.mainFacade', type: 'select', label: 'Главный фасад — что видно с улицы?',
      required: true, options: ['север', 'юг', 'запад', 'восток'], toData: 'ориентация фасадов' },
    { path: 'site.setback', type: 'text', label: 'Отступы от границ участка',
      hint: 'норма ≥ 3 м; уточняется по месту в Ф1', toData: '—' },
  ],
  checklist: [
    { text: 'Стороны света определены', ok: s => !!s.site.northHow.trim() },
    { text: 'Сторона ввода/въезда ясна', ok: s => !!s.site.utilities.trim() },
    { text: 'Рельеф охарактеризован', ok: s => !!s.site.relief },
  ],
};

/* ============ 5. ПАРАМЕТРЫ ДОМА ============ */
const houseStep = {
  id: 'house',
  title: 'Целевые параметры дома',
  goal: 'Габаритный каркас проекта: размеры, этажность, кровля, фундамент. Габариты задают целевую сумму площадей для этапа 6.',
  fields: [
    { path: 'house.w', type: 'number', label: 'Ширина дома, м (по фасаду)', min: 3, max: 20, step: 0.1,
      required: true, toData: 'outer.w' },
    { path: 'house.d', type: 'number', label: 'Глубина дома, м', min: 3, max: 20, step: 0.1,
      required: true, toData: 'outer.d' },
    { path: 'house.floors', type: 'select', label: 'Этажность', required: true,
      options: ['1', '2'], toData: 'floors' },
    { path: 'house.ceiling', type: 'number', label: 'Высота чистого пола / потолка, м',
      min: 2.2, max: 4, step: 0.1, required: true, toData: 'floorHeights[0], wallH' },
    { path: 'house.roof', type: 'select', label: 'Кровля: форма', required: true,
      options: ['двускатная', 'односкатная', 'вальмовая', 'плоская'], toData: 'roofH (уклон — Ф2)' },
    { path: 'house.roofMat', type: 'select', label: 'Кровля: материал',
      options: ['металлочерепица', 'гибкая черепица', 'фальц'], toData: '—' },
    { path: 'house.foundation', type: 'select', label: 'Фундамент: тип (предварительно)',
      tip: 'Точные параметры — после геологии, в Ф2',
      options: ['свайно-ростверковый', 'ленточный (МЗЛФ)', 'плита / УШП', 'пока не знаю — подскажите'],
      required: true, toData: 'foundation.type' },
    { path: 'house.insulation', type: 'select', label: 'Утепление',
      options: ['200/200/250 — базовая комплектация', '300/300/300 — усиленное', 'обсудим'],
      toData: 'константы модели' },
  ],
  banner: s => s.meta.kind === 'адаптация типового'
    ? '📌 Типовой проект: габариты и планировка частично берутся из каталога (10_00) — уточняйте только отличия.' : null,
  checklist: [
    { text: 'Габариты утверждены', ok: s => +s.house.w > 0 && +s.house.d > 0 },
    { text: 'Этажность и потолок названы', ok: s => !!s.house.floors && +s.house.ceiling > 0 },
    { text: 'Кровля и фундамент определены', ok: s => !!s.house.roof && !!s.house.foundation },
  ],
};

/* ============ 6. ПОМЕЩЕНИЯ ============ */
const roomsStep = {
  id: 'rooms',
  title: 'Помещения — целевые площади',
  goal: 'Сердце планировки Ф1: таблица комнат. Сумма должна сойтись с габаритом ±5 % (чек-лист Ф0).',
  fields: [
    { type: 'rooms', path: 'rooms', label: 'Таблица помещений',
      tip: 'Построчно: комната → площадь (м²) → ориентация/пожелание. Терраса в сумму НЕ входит.' },
    { path: 'roomsNote', type: 'textarea', label: 'Примечания к планировке',
      tip: 'Что важнее: соседство кухни и санузла, звукоизоляция спален…', toData: '—' },
  ],
  checklist: [
    { text: 'Все комнаты перечислены', ok: s => s.rooms.filter(r => r.name.trim()).length >= 2 },
    { text: 'Площади проставлены', ok: s => {
        const rows = s.rooms.filter(r => r.name.trim());
        return rows.length >= 2 && rows.every(r => +r.area > 0);
      } },
    { text: 'Сумма сходится ±5 % с габаритом', ok: s => sumInfo(s).ok },
    { text: 'Ориентация важных комнат указана', ok: s => s.rooms.some(r => r.name.trim() && r.orient.trim()) },
  ],
};

/* ============ 7. ВХОД, ОКНА, ТЕРРАСА ============ */
const openingsStep = {
  id: 'openings',
  title: 'Вход, окна, терраса',
  goal: 'Открытия и «внешние» сценарии — то, что чаще всего правится в последний момент.',
  fields: [
    { path: 'openings.entranceWall', type: 'select', label: 'Где входная дверь? (сторона света)',
      required: true, options: ['север', 'юг', 'запад', 'восток'],
      tip: s => `Подсказка по этапу 4: ввод/подъезд — «${s.site.utilities || 'не указано'}», главный фасад — «${s.site.mainFacade || '—'}»`,
      toData: 'entrance.wall' },
    { path: 'openings.tambar', type: 'checkbox', label: 'Тамбур (тёплая тамбурная зона) у входа',
      toData: 'комната в §5 + entrance.type' },
    { path: 'openings.terrace', type: 'checkbox', label: 'Нужна терраса', toData: 'terrace.present' },
    { path: 'openings.terraceW', type: 'number', label: 'Терраса: ширина, м', min: 1, max: 15, step: 0.1,
      when: s => s.openings.terrace, required: true, toData: 'terrace.w' },
    { path: 'openings.terraceD', type: 'number', label: 'Терраса: глубина, м', min: 1, max: 8, step: 0.1,
      when: s => s.openings.terrace, required: true, toData: 'terrace.d' },
    { path: 'openings.terraceSide', type: 'select', label: 'Терраса: сторона света',
      when: s => s.openings.terrace, options: ['север', 'юг', 'запад', 'восток'],
      tip: 'Обычно — тёплая/главная сторона', toData: 'terrace.canopy.attachTo' },
    { path: 'openings.canopy', type: 'checkbox', label: 'Навес над террасой (дождь/солнце)',
      when: s => s.openings.terrace, toData: 'terrace.canopy' },
    { path: 'openings.panorama', type: 'checkbox',
      label: 'Панорамное окно до пола (кухня-гостиная на главный вид)',
      toData: 'windows[] с низким подоконником (y ≤ 0.3) — Ф1' },
    { path: 'openings.windowsNote', type: 'textarea', label: 'Окна: пожелания по сторонам света',
      tip: 'Спальня на север, детская на восток, санузел — высокое окно… Что НЕ должно быть видно из окон?',
      toData: 'windows по сторонам (Ф1)' },
  ],
  checklist: [
    { text: 'Сторона входа зафиксирована', ok: s => !!s.openings.entranceWall },
    { text: 'Терраса/навес описаны', ok: s => !s.openings.terrace
        || (+s.openings.terraceW > 0 && +s.openings.terraceD > 0) },
    { text: 'Окна по сторонам света описаны', ok: s => !!s.openings.windowsNote.trim() || s.openings.panorama },
  ],
};

/* ============ 8. ГРАФИКА И ЗАКРЫТИЕ ============ */
const graphicsStep = {
  id: 'graphics',
  title: 'Графика от клиента и закрытие',
  goal: 'Принять чертежи/референсы, закрыть «вопросы-упущения», подтвердить сводку → шлюз Ф0.',
  fields: [
    { type: 'files', path: 'graphics.files', label: 'Чертежи и референсы клиента',
      tip: 'Эскизная планировка, фасады, план участка, фото-референсы. jpg/png/pdf. '
         + 'ВНИМАНИЕ: координаты из картинок НЕ берутся (правило Ф0) — они становятся вопросами и референсом стиля.' },
    { path: 'graphics.unresolved', type: 'textarea', label: '«Вопросы, которые забыли»',
      tip: 'Всё, что клиент вспомнил в конце диалога; до закрытия шлюза не должно остаться [уточнить]',
      toData: '—' },
  ],
  checklist: [
    { text: 'Графика принята и описана', ok: s => s.graphics.files.length > 0 },
    { text: '«Вопросы-упущения» закрыты', ok: s => !/\[уточнить\]|\[?\bTODO\b\]?/i.test(s.graphics.unresolved) },
    { text: 'Сводка подтверждена клиентом (шлюз ниже)', ok: s => s.gate.sizesAck && s.gate.fitAck },
  ],
};

export const STEPS = [metaStep, familyStep, budgetStep, siteStep, houseStep, roomsStep, openingsStep, graphicsStep];

/* ============ СУММА ПЛОЩАДЕЙ (живая валидация этапа 6) ============ */
export function sumInfo(s) {
  const rows = s.rooms.filter(r => r.name.trim());
  const sum = rows.reduce((a, r) => a + (+r.area || 0), 0);
  const target = (+s.house.w || 0) * (+s.house.d || 0);
  const pct = target > 0 ? Math.round(Math.abs(sum - target) / target * 1000) / 10 : null;
  return { sum, target, pct, ok: pct !== null && pct <= 5 && sum > 0 };
}

/* ============ ШЛЮЗ Ф0 (чек-лист 10_07 §7 + «нет [уточнить]») ============ */
export function gateChecks(s) {
  // все обязательные поля (с учётом when-условий)
  const missing = [];
  for (const st of STEPS) {
    for (const f of (st.fields || [])) {
      if (!f.required || !f.when || f.when(s)) {
        if (f.required && f.type !== 'rooms' && f.type !== 'files'
            && f.when && !f.when(s)) continue;
        if (f.required && (!f.when || f.when(s)) && isEmpty(s, f.path)) missing.push(f.label);
      }
    }
  }
  const si = sumInfo(s);
  const allStepChecks = STEPS.every(st => st.checklist.every(c => c.ok(s)));

  return [
    { id: 'sum', ok: si.ok,
      text: `Сумма площадей ≈ общей ±5 % — ${si.sum} из ${si.target} м²${si.pct !== null ? ` (${String(si.pct).replace('.', ',')} %)` : ''}` },
    { id: 'fields', ok: missing.length === 0,
      text: missing.length === 0
        ? 'Структура данных утверждена — все обязательные поля заполнены'
        : `Не заполнено: ${missing.join(', ')}` },
    { id: 'sizes', ok: s.gate.sizesAck && +s.house.w > 0 && !!s.site.northHow.trim(),
      manual: 'sizesAck',
      text: 'Габариты и стороны света утверждены заказчиком' },
    { id: 'files', ok: /^[a-z0-9][a-z0-9_-]*$/.test(s.meta.slug) && !!s.meta.name.trim(),
      text: `Имя файла данных и листов зафиксированы — project-data_${s.meta.slug || '…'}.js, листы П-1, Ф-1…ФН-1` },
    { id: 'fit', ok: s.gate.fitAck, manual: 'fitAck',
      text: 'Координаты НЕ подгонялись под картинку — картинка собирается из данных' },
    { id: 'clarify', ok: s.gate.clarifyAck && !/\[уточнить\]/i.test(s.graphics.unresolved),
      manual: 'clarifyAck',
      text: 'Незакрытых [уточнить] не осталось' },
    { id: 'steps', ok: allStepChecks,
      text: 'Чек-листы всех 8 этапов пройдены' },
  ];
}

function isEmpty(s, path) {
  const v = path.split('.').reduce((o, k) => (o == null ? o : o[k]), s);
  if (v == null) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'string') return !v.trim();
  if (typeof v === 'number') return !(v > 0);
  return false;
}

/* ============ ПРИМЕР: проект «Уютный» (реальные данные 10_07) ============ */
export const EXAMPLE = {
  meta: { name: 'Уютный', kind: 'индивидуальный', slug: 'uyutnyi', date: '2026-12-05' },
  family: {
    occupants: 'Семья 2+1 (ребёнок 5 лет); в перспективе — второй ребёнок/гости.',
    priorities: ['Общая кухня-гостиная как центр дома', 'Отдельные спальни', 'Много хранения',
      'Без лестницы (одноэтажность)', 'Тёплый тамбур'],
    noList: '', basis: 'Компактнее и дешевле «Семейного» 80 м², но с прихожей под хранение и нормальным совмещённым санузлом.',
  },
  budget: { min: 3.8, max: 4.8, startWork: 'весна 2027', packaging: 'коробка «под ключ» целиком' },
  site: {
    northHow: 'главный фасад — юг, север — по плану участка (конвенция базы)',
    relief: 'ровный, без перепадов', utilities: 'ввод с севера → подъезд с севера',
    mainFacade: 'юг', setback: 'отступ от границы ≥ 3 м (уточнить по месту в Ф1)',
  },
  house: { w: 9, d: 8, floors: '1', ceiling: 2.8, roof: 'двускатная', roofMat: 'металлочерепица',
    foundation: 'свайно-ростверковый', insulation: '200/200/250 — базовая комплектация' },
  rooms: [
    { name: 'Кухня-гостиная', area: 25, orient: 'юг, панорама на террасу' },
    { name: 'Спальня', area: 12, orient: 'север, родительская' },
    { name: 'Прихожая', area: 8, orient: 'север, вход, шкаф-хранение' },
    { name: 'Детская', area: 10, orient: 'север/восток' },
    { name: 'Санузел', area: 6, orient: 'душ + стиральная машина, окно' },
    { name: 'Тамбур', area: 4, orient: 'север, входной блок' },
    { name: 'Котельная', area: 3, orient: 'у инженерного узла' },
    { name: 'Кладовая', area: 2, orient: 'хозблок' },
  ],
  roomsNote: 'Терраса 10 м² в сумму не входит (конвенция «Семейного»).',
  openings: {
    entranceWall: 'север', tambar: true, terrace: true, terraceW: 5, terraceD: 2,
    terraceSide: 'юг', canopy: true, panorama: true,
    windowsNote: 'Панорама кухни на юг, спальня на север, санузел и котельная на запад (высокие/технические), детская на восток.',
  },
  graphics: {
    files: [{ name: 'plan_uchastok.jpg', type: 'План участка', note: 'ввод с севера, ровный рельеф' }],
    unresolved: '',
  },
  gate: { sizesAck: false, fitAck: false, clarifyAck: false },
};
