// js/export.js — генерация файлов входа Ф0 из состояния визарда
//   1. brief_<slug>.md  — структура брифа 10_Projects/10_07 (§1–§7 + вложения)
//   2. project-data_<slug>.js — скелет project-data.template.js с заполненными
//      полями этапов 4–7; геометрия Ф1 (перегородки/окна-координаты) пустая —
//      это норма Ф0 (чек-лист 10_07 §7 п.3).
// Правило 03_05 §3: координаты из картинок клиента НЕ берутся.

import { sumInfo, gateChecks } from './steps.js';

const RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = iso => {
  const d = iso ? new Date(iso) : new Date();
  return `${d.getDate()} ${RU[d.getMonth()]} ${d.getFullYear()}`;
};
const esc = s => String(s ?? '').trim();
const num = v => String(v).replace('.', ',');
const today = () => { const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ================= 1. MD-БРИФ ================= */
export function buildBrief(s) {
  const rows = s.rooms.filter(r => esc(r.name));
  const sum = rows.reduce((a, r) => a + (+r.area || 0), 0);
  const target = (+s.house.w || 0) * (+s.house.d || 0);
  const si = sumInfo(s);
  const checks = gateChecks(s);
  const terrace = s.openings.terrace
    ? `${num(s.openings.terraceW)} × ${num(s.openings.terraceD)} м (${num((+s.openings.terraceW * +s.openings.terraceD).toFixed(1))} м²), ${s.openings.terraceSide}${s.openings.canopy ? ', под навесом' : ''}`
    : 'нет';

  return `---
title: "Бриф Ф0 — проект «${esc(s.meta.name)}», дом ${num(target)} м²"
tags: [бриф, ф0, новый-проект, дорожная-карта]
related:
  - "[03_04_Дорожная_карта_визуализации.md](../03_Design/03_04_Дорожная_карта_визуализации.md)"
  - "[03_05_Сбор_данных_для_брифа.md](../03_Design/03_05_Сбор_данных_для_брифа.md)"
  - "[project-data.template.js](../3D_Model/data/project-data.template.js)"
  - "[README.md](../README.md)"
status: draft
updated: ${today()}
---

# Бриф Ф0 — проект «${esc(s.meta.name)}»

> Собран визардом сбора данных (${dateRu()}); порядок вопросов —
> [03_05_Сбор_данных_для_брифа.md](../03_Design/03_05_Сбор_данных_для_брифа.md).
> Заполнен и утверждён владельцем → шлюз §7 → переход к Ф1.

## 1. Метаданные проекта

| Поле | Значение |
|---|---|
| Рабочее имя | «${esc(s.meta.name)}» |
| Файл данных | \`project-data_${esc(s.meta.slug)}.js\` |
| Тип | ${esc(s.meta.kind)} |
| Дата старта Ф0 | ${dateRu(s.meta.date)} |
| Текущая фаза | Ф0 — сбор завершён, шлюз §7 → открыт переход к Ф1 |

## 2. Заказчик и сценарий (вход Ф0)

*Кто живёт и что важнее всего — задаёт компоновку в Ф1.*

- **Кто живёт:** ${esc(s.family.occupants)}
- **Приоритеты:** ${s.family.priorities.map(p => p.toLowerCase()).join('; ')}.
- **Обязательные «нет»:** ${esc(s.family.noList) || '—'}
- **На чём основан выбор:** ${esc(s.family.basis) || '—'}
- **Бюджет (ориентир):** под ключ **${num(s.budget.min)}–${num(s.budget.max)} млн ₽**; смета — Ф6 ([09_01](../09_Estimate/09_01_Структура_сметы.md)).
- **Сроки:** старт работ — ${esc(s.budget.startWork)}; формат стройки: ${esc(s.budget.packaging)}.

## 3. Участок и ориентация

- **Стороны света:** ${esc(s.site.northHow)}; конвенция базы — север = −z.
- **Рельеф:** ${esc(s.site.relief)}.
- **Коммуникации/подъезд:** ${esc(s.site.utilities)}.
- **Главный фасад:** ${esc(s.site.mainFacade)}.
- **Отступы от границы:** ${esc(s.site.setback) || 'уточнить по месту в Ф1'}.

## 4. Целевые параметры дома (данные v0)

| Параметр | Значение | Поле в данных |
|---|---|---|
| Габариты | ${num(s.house.w)} × ${num(s.house.d)} м (застройка ${num(target)} м²) | \`outer.w\`, \`outer.d\` |
| Общая площадь | ${num(target)} м² (норматив ±5 % от суммы комнат) | \`area\` |
| Этажность / потолок | ${esc(s.house.floors)} / ${num(s.house.ceiling)} м | \`floors\`, \`floorHeights\` |
| Помещения | ${rows.length}, сумма ${num(sum)} м² (§5) | \`rooms\` |
| Вход | ${esc(s.openings.entranceWall)}, тамбур ${s.openings.tambar ? 'да' : 'нет'} (точный offset — Ф1) | \`entrance\` |
| Терраса | ${terrace} | \`terrace\` |
| Кровля | ${esc(s.house.roof)}, ${esc(s.house.roofMat)}; уклон — Ф2 | \`roofH\` (ориентир 2.6) |
| Фундамент | ${esc(s.house.foundation)}, параметры после геологии | \`foundation\` |
| Стены | каркас, утепление ${esc(s.house.insulation)} | константы модели |

## 5. Помещения — целевые площади (перегородки расставит Ф1)

| Помещение | Площадь | Ориентация / пожелание |
|---|---|---|
${rows.map(r => `| ${esc(r.name)} | ${num(r.area)} м² | ${esc(r.orient) || '—'} |`).join('\n')}
| **Итого** | **${num(sum)} м²** | застройка ${num(target)} м² (±5 %: ${si.ok ? '✅' : '⛔'} ${num(si.pct ?? '—')} %) |

*Терраса в сумму не входит (конвенция «Семейного»).*
*Примечания:* ${esc(s.roomsNote) || '—'}

## 6. Конвенции и правила Ф0

- **Данные → всё:** единый источник — \`project-data_${esc(s.meta.slug)}.js\`
  из скелета [\`project-data.template.js\`](../3D_Model/data/project-data.template.js);
  3D/чертежи/рендеры/презентация собираются из него.
- **Производные считаются** (кромка навеса, оси ростверка) — не дублируются числом.
- **Координаты не подгоняются** под какую-либо картинку (в т.ч. под чертежи
  клиента — см. §8).
- **Именование листов:** П-1, Ф-1/Ф-2/Ф-3, Р-1, ФН-1;
  файлы \`drawing_${esc(s.meta.slug)}*.svg\`, \`Foundation_Plan_${esc(s.meta.slug)}.svg\` (Ф4).
- **Файлы проекта:** данные — \`3D_Model/data/project-data_${esc(s.meta.slug)}.js\`.

## 7. Чек-лист Ф0 (шлюз)

${checks.map((c, i) => `- [${c.ok ? 'x' : ' '}] ${i + 1}. ${c.text}`).join('\n')}

**Статус шлюза:** ${checks.every(c => c.ok)
    ? `✅ **пройден ${today()}** → открыт переход к Ф1 (планировка: перегородки, двери, окна, валидатор плана).`
    : `⛔ не пройден — закрыть пункты выше до перехода к Ф1.`}

## 8. Графические вложения клиента

> Правило: чертежи клиента — референс и источник вопросов, **НЕ источник
> координат** (см. §6). Файлы лежат в \`10_Projects/attachments/${esc(s.meta.slug)}/\`.

| Файл | Что это | Что подтвердил клиент |
|---|---|---|
${s.graphics.files.length
    ? s.graphics.files.map(f => `| \`${esc(f.name)}\` | ${esc(f.type)} | ${esc(f.note) || '—'} |`).join('\n')
    : '| — | вложений нет | — |'}

**Вопросы-упущения:** ${esc(s.graphics.unresolved) || 'нет (все закрыты)'}.

## Внутренние ссылки

- [03_05_Сбор_данных_для_брифа.md](../03_Design/03_05_Сбор_данных_для_брифа.md) — сценарий диалога (этот бриф — его результат)
- [03_04_Дорожная_карта_визуализации.md](../03_Design/03_04_Дорожная_карта_визуализации.md) — процесс, фазы и шлюзы (Ф0)
- [project-data.template.js](../3D_Model/data/project-data.template.js) — скелет данных (выход Ф0)
- [10_07_Бриф_Уютный_70_м2_Ф0.md](../10_Projects/10_07_Бриф_Уютный_70_м2_Ф0.md) — первый заполненный пример брифа
- [10_08_Дом_70_м2_1_этаж.md](../10_Projects/10_08_Дом_70_м2_1_этаж.md) — пример итоговой страницы проекта
`;
}

/* ================= 2. PROJECT-DATA ================= */
export function buildProjectData(s) {
  const target = (+s.house.w || 0) * (+s.house.d || 0);
  const rows = s.rooms.filter(r => esc(r.name));
  const wallBySide = { 'север': 'north', 'юг': 'south', 'запад': 'west', 'восток': 'east' };
  const wall = wallBySide[s.openings.entranceWall] || 'south';
  const tSide = wallBySide[s.openings.terraceSide] || 'south';
  const tArea = (+s.openings.terraceW || 0) * (+s.openings.terraceD || 0);
  const fType = { 'свайно-ростверковый': 'pile-grillage', 'ленточный (МЗЛФ)': 'strip',
    'плита / УШП': 'slab', 'пока не знаю — подскажите': 'pile-grillage' }[s.house.foundation] || 'pile-grillage';

  return `// data/project-data_${esc(s.meta.slug)}.js — проект «${esc(s.meta.name)}»
//
// Сгенерировано визардом ${today()} из брифа Ф0
// (структура: 10_Projects/10_XX_Бриф_${esc(s.meta.name)}_Ф0.md).
// Источник истины: этот файл. Скелет: data/project-data.template.js.
//
// Статус: Ф0 — габариты/помещения/открытия внесены; геометрия Ф1
//   (перегородки, координаты rooms, окна-координаты, offset входа) — ПУСТАЯ,
//   это норма Ф0 (чек-лист 10_07 §7 п.3). Координаты НЕ подгонялись под
//   картинки и чертежи клиента (правило 03_05 §3).
// Правила: 03_Design/03_04 (Ф0–Ф6); порядок сбора: 03_05.
export default {
  name: "${esc(s.meta.name)}",
  mode: "drawing",
  area: ${target},                    // застройка outer.w × outer.d; сумма rooms ≈ area ±5%
  floors: ${esc(s.house.floors)},
  floorHeights: [${+s.house.ceiling}],
  wallColor: "#e8dcc8",
  roofColor: "#5a4a44",
  outer: { w: ${+s.house.w}, d: ${+s.house.d} },   // север = −z
  wallH: ${+s.house.ceiling},
  roofH: 2.6,                     // ориентир (${esc(s.house.roof)}); точный уклон — Ф2
  foundationH: 0.4,

  // ---------- Ф2: фундамент (параметры уточняются после геологии) ----------
  foundation: {
    type: "${fType}",
    pileDiameter: 0.25,
    pileDepth: 1.8,
    grillageHeight: 0.4,
    grillageWidth: 0.3,
    pileSpacing: 2.0,
    showPilesInHouseView: false,
    showPilesInPlanView: true
  },

  // ---------- Ф1: помещения (площади — из брифа, заморожены) ----------
  // x/z/w/d задаются в Ф1 по перегородкам; прямоугольники не пересекаются.
  rooms: [
${rows.map(r => `    { floor: 0, x: 0, z: 0, w: 0, d: 0, name: "${esc(r.name)}", area: ${+r.area}, color: "#ffe9c9" },`).join('\n')}
  ],
  // Пожелания к планировке (Ф1): ${esc(s.roomsNote) || '—'}
${s.roomsNote ? `  // ${esc(s.roomsNote)}\n` : ''}
  // ---------- Ф1: перегородки и двери (расставляются в Ф1) ----------
  partitions: [],

  // ---------- Ф1: вход ----------
  entrance: { wall: "${wall}", offset: 0, w: 0.95, h: 2.1, type: "entry" }, // offset — Ф1

  // ---------- Ф1: окна (точные координаты — Ф1; пожелания ниже) ----------
  // ${esc(s.openings.windowsNote) || 'без особых пожеланий'}
  // Панорама до пола: ${s.openings.panorama ? 'да — окно с низким подоконником (y ≤ 0.3)' : 'нет'}
  windows: {
    south: [],
    north: [],
    west:  [],
    east:  []
  },

  // ---------- Ф1/Ф2: терраса и навес ----------
  terrace: {
    present: ${s.openings.terrace},
    x: 0, z: ${(+s.house.d || 0) / 2}, w: ${+s.openings.terraceW || 0}, d: ${+s.openings.terraceD || 0},
    // сторона: ${esc(s.openings.terraceSide)}; навес: ${s.openings.canopy ? 'да' : 'нет'}
    canopy: { type: "shed", attachTo: "${tSide}", covered: ${!!s.openings.canopy}, inheritRoofSlope: false, angle: 0.15 },
    railing: { sides: [] }
  },
  // Терраса ${tArea.toFixed(1)} м²; ориентация окон: ${esc(s.openings.windowsNote) || '—'}

  stairs: ${s.house.floors === '2' ? 'null /* Ф1: лестница по §2 документации */' : 'null'},  // null для одноэтажного
  palettes: { wall: [], roof: [] } // заполняются к Ф3/Ф6
};
`;
}
