# 3D_Renders — рендеры проекта «Семейный» 80 м²

Папка потоковой визуализации дома для быстрого показа клиенту. Схема работы —
**двухступенчатая**: точная геометрия берётся из 3D-модели, «красота»
(материалы, свет, окружение) — из нейросети по стилевому референсу.

```
3D-модель (three.js)  →  скриншоты (Playwright)  →  ChatGPT (референс + скриншот)  →  фотореалистичный рендер
    точная геометрия         «манекен» с точной            стиль: reference-2.png        итоговые картинки
                              раскладкой дома              геометрия: скриншот
```

## Состав папки

| Файл | Что это |
|---|---|
| `reference-2.png` | **Актуальный** стилевой референс: дневной свет, охристая деревянная доска, тёмная кровля, белые наличники, серый забор — для новых рендеров и перегенерации |
| `reference.png` | Прежний стилевой референс (скандинавская доска, светло-зелёный фасад, вечерний свет) — на нём приняты `render_01…04` |
| `ref_01.jpg` … `ref_03.jpg` | Рендеры, сгенерированные **без** геометрии модели (1-я итерация) — увидены отклонения планировки |
| `shot_01_yugo-vostok.png` … `shot_03_sever.png` | Скриншоты **нашей 3D-модели** с трёх ракурсов фасада — «манекены» с точной геометрией |
| `shot_04_plan-axon.png` | Манекен **режима «Планировка»** в аксонометрии (без крыши, без подписей) — для рендера планировки |
| `make-screenshots.js` | Скрипт автоматических скриншотов (Playwright); аргумент — проект: без аргумента «Семейный», `uyutnyi` — «Уютный», `dachniy` — «Дачный» |
| `shot_uyutnyi_01…04.png` | Манекены проекта **«Уютный»** 70 м² (Ф3, те же 4 ракурса; геометрия — `model.html?data=uyutnyi`) |
| `shot_dachniy_01…04.png` | Манекены проекта **«Дачный»** 52 м² (Ф3, те же 4 ракурса; геометрия — `model.html?data=dachniy`) |
| `render_uyutnyi_01.jpg` … `render_uyutnyi_04.jpg` | Итоговые **рендеры «Уютный»** (Ф5, дневной свет, `reference-2.png`; приняты как есть — см. «Статус рендеров») |
| `render_dachniy_01.jpg`, `render_dachniy_02.jpg`, `render_dachniy_03.png`, `render_dachniy_04.png` | Итоговые **рендеры «Дачный»** (Ф5, приняты как есть — см. «Статус рендеров»); копии в `3D_Model/renders/` |
| `render_01.jpg` … `render_03.jpg` | Итоговые **фасадные** рендеры (приняты — см. «Статус рендеров») |
| `render_04.jpg` | Итоговый **рендер планировки** — аксонометрия по манекену `shot_04` (принят) |

> **Синхронизация:** презентация показывает рендеры из копии в
> [`3D_Model/renders/`](../3D_Model/renders/) — при перегенерации любого рендера
> обновите и копию (скопируйте файл с тем же именем).

## Ракурсы (общие для скриншотов и рендеров)

| № | Имя | Камера (x, y, z → цель) | Что видно |
|---|---|---|---|
| 01 | Юго-восток | (11, 6.5, 13) → (0, 2.4, 0) | главный вид: терраса 6×4 с навесом, вход с юга |
| 02 | Юг | (0, 4.5, 18) → (0, 2.6, 0) | длинный фасад 10 м, окна кухни-гостиной и спален |
| 03 | Север | (−8, 6, −16) → (0, 2.4, 0) | холодная сторона, окна северных помещений |
| 04 | Аксонометрия планировки | (8, 9.5, 8) → (0, 1, 0) | вид 3/4 сверху **без крыши**: стены, перегородки с дверьми, терраса |

Координаты соответствуют системе модели: **+z — юг** (вход/терраса), **+x — восток**.

Для проекта «Уютный» ракурсы те же (скрипт `make-screenshots.js uyutnyi`),
но содержание кадров иное: габарит 9×8, **вход с севера**, терраса 5×2
(10 м²) с навесом на юге, панорама до пола. Манекены — `shot_uyutnyi_01…04.png`.

Для проекта «Дачный» ракурсы те же (скрипт `make-screenshots.js dachniy`),
содержание кадров: габарит **8.77×5.93**, **вход с юга** (x 0.895), терраса
4.4×3.0 (13,2 м²) с навесом на юге, **без панорамы** (7 обычных окон), крутая
кровля 41°. Манекены — `shot_dachniy_01…04.png`.

## Как переснять скриншоты (после правки модели)

Скрипт управляет камерой через отладочный хук `window.__viewer`
(добавлен в конец `3D_Model/js/viewer.js` — не влияет на работу модели).
Для кадра № 04 хук дополнительно использует `hideLabels()` — скрытие подписей
комнат и цветных подложек пола (иначе нейросеть «татуирует» их на пол).

```bash
# 1. поднять сервер (если не запущен)
cd ../3D_Model && python -m http.server 8123

# 2. однократно: Playwright + Chromium (~300 МБ)
npm i playwright && npx playwright install chromium

# 3. снять скриншоты → shot_01…04.png (все 4, включая аксонометрию)
node make-screenshots.js
# проект «Уютный» (Ф3): те же 4 ракурса → shot_uyutnyi_01…04.png
node make-screenshots.js uyutnyi
# проект «Дачный» (Ф3): те же 4 ракурса → shot_dachniy_01…04.png (снято 2026-12-10)
node make-screenshots.js dachniy
```

Точки камеры фасадов правятся в массиве `ANGLES`, аксонометрии — в
`PLAN_ANGLE` (см. комментарий про близкую камеру: dist ≈ 14 м, иначе дом
в кадре слишком мелкий).

## Как сгенерировать рендеры в ChatGPT

1. Открыть ChatGPT, прикрепить **две картинки**: `reference-2.png` (стиль; прежний `reference.png` — только для воспроизведения принятых вечерних рендеров) и нужный `shot_0*.png` (геометрия);
2. Вставить промпт (общая часть + нужный ракурс — ниже);
3. Готовое изображение положить в `3D_Renders/` как `render_01_*.png` и т.д.

**Общая часть промпта:**

```
Using image 2 (the 3D screenshot) as the EXACT geometry and layout reference,
and image 1 (the style reference) for materials, colors and mood: create a
photorealistic render of the same house from the same camera angle.
Keep precisely: building proportions (10 m × 8 m), every window and door
position, the wooden terrace with its canopy roof and railing, the gable roof
shape and the screw-pile foundation. Change only the look: realistic
scandinavian light-green board siding, white window trim, dark graphite metal
roofing, evening golden-hour light, green lawn, trees and a gray fence in the
background. No text, no watermark.
```

> Для рендеров по `reference-2.png` заменить стиль на: `warm ochre wood board
> siding, white window and corner trim, dark graphite metal roofing, soft
> daylight (overcast daytime), green lawn and a gray fence in the background`
> (геометрическая часть остаётся прежней).

**Дополнение по ракурсу** (в конец промпта):

- `shot_01` — не нужно, вид уже задан;
- `shot_02` — `The camera looks straight at the long south facade.`
- `shot_03` — `The camera looks at the rear north facade without terrace.`

**Уточнения против отклонений `render_01…03`** (добавлять при перегенерации
— они закрывают отложенные отклонения из «Статуса рендеров»):

- `shot_01` — `The leftmost window on the south wall is the largest one
  (1.8 m) — copy every window size and position exactly from image 2;`
- `shot_02` — `The terrace with its canopy occupies the left part of this
  facade — do not shift it along the wall; the large window sits next to it;`
- `shot_03` — `The camera is slightly from the north-west, not straight
  north: the edge of the west wall must stay visible in the frame.`

> **Оговорка для клиента:** такие изображения — концепт-визуализация.
> Геометрия соответствует проекту, но финальная отделка, окружение и детали
> на рендере носят иллюстративный характер.

## Рендер планировки — кадр № 04 (один, аксонометрия)

Один кадр: режим «Планировка» без крыши в аксонометрии. Прикрепить в ChatGPT
**две картинки**: `shot_04_plan-axon.png` (геометрия) и `render_02.jpg`
(стиль фасада — зелёная доска, белые наличники, вечерний свет).

**Промпт:**

```
Using image 1 (the 3D floor-plan screenshot) as the EXACT geometry and layout
reference, and image 2 (the exterior render) only for the color/style code:
create a photorealistic axonometric 3D floor plan of the same single-story
house with the roof and ceiling removed, cutaway exterior walls, seen from the
same camera angle as image 1.

Keep precisely from image 1: the outer wall rectangle (10 m × 8 m), every
interior partition and doorway, the window and door positions in the outer
walls, and the wooden terrace with railing and steps outside.

Interior — invented by you, minimalist style, EMPTY rooms:
- light oak laminate in the living area and bedrooms;
- light gray tile in the bathroom and the entrance hallway;
- plain white walls, warm evening light coming through the windows and
  casting soft shadows on the floor;
- NO furniture, NO decor, NO people, completely empty rooms.

Outside: light-green scandinavian board facade with white trim, dark graphite
roof over the terrace, green lawn around the house. No text, no watermark.
```

> Планировка на манекене — точная (9 помещений, 9 перегородок, включая
> стенку тамбура), но **интерьер нейросеть придумает с нуля** — это
> концепт-визуализация, а не рабочий чертёж.

## Промпт для проекта «Уютный» (Ф5)

Манекены уже сняты: `shot_uyutnyi_01…04.png`. Стиль — **актуальный референс
`reference-2.png`** (дневной свет, охристая доска, тёмная кровля), геометрия —
манекен. Прикрепить в ChatGPT **две картинки**: `reference-2.png` (стиль) +
нужный `shot_uyutnyi_0*.png` (геометрия).

**Общая часть промпта (фасады):**

```
Using image 2 (the 3D screenshot) as the EXACT geometry and layout reference,
and image 1 (the style reference) for materials, colors and mood: create a
photorealistic render of the same house from the same camera angle.

Keep precisely: building proportions (9 m × 8 m); every window and door —
copy size and position EXACTLY from image 2, never move, resize or add any;
the entrance door is on the NORTH side; the wooden terrace 5 m × 2 m on the
south side with its canopy roof, railing and steps; the panoramic
floor-to-ceiling window right next to the terrace; the gable roof shape and
the screw-pile foundation with visible piles.

Change only the look: realistic warm ochre wood board siding, white window
and corner trim, dark graphite metal roofing, soft daylight (overcast
daytime), green lawn and a gray fence in the background — all per the style
reference. The camera angle must be identical to image 2 — do not rotate,
flatten or reframe it. No text, no watermark.
```

**Дополнение по ракурсу** (в конец промпта):

- `shot_uyutnyi_01` — не нужно, вид уже задан;
- `shot_uyutnyi_02` — `The camera looks straight at the long south facade:
  the terrace with its canopy and the floor-to-ceiling panoramic window are
  on this side;`
- `shot_uyutnyi_03` — `The camera looks at the rear north facade: the
  entrance door and one window are here, there is no terrace.`

**Рендер планировки** (кадр 04): тот же приём, что у «Семейного»
(см. раздел выше), с параметрами «Уютного»:

```
Using image 1 (the 3D floor-plan screenshot) as the EXACT geometry and layout
reference, and image 2 (the exterior render) only for the color/style code:
create a photorealistic axonometric 3D floor plan of the same single-story
house with the roof and ceiling removed, cutaway exterior walls, seen from
the same camera angle as image 1.

Keep precisely from image 1: the outer wall rectangle (9 m × 8 m), every
interior partition and doorway, the window and door positions in the outer
walls, and the wooden terrace with railing and steps outside (south side).

Interior — invented by you, minimalist style, EMPTY rooms (8 rooms):
- light oak laminate in the living area and bedrooms;
- light gray tile in the bathroom and the entrance hallway;
- plain white walls, soft daylight coming through the windows and casting
  soft shadows on the floor;
- NO furniture, NO decor, NO people, completely empty rooms.

Outside: warm ochre wood board facade with white trim, dark graphite roof
over the terrace, green lawn and a gray fence around the house.
No text, no watermark.
```

> Планировка на манекене «Уютного» точная (8 помещений, 7 перегородок,
> панорама до пола сохраняется — бриф Ф1), но **интерьер нейросеть придумает
> с нуля** — концепт-визуализация, а не рабочий чертёж.

## Промпт для проекта «Дачный» (Ф5)

Манекены сняты: `shot_dachniy_01…04.png` (Ф3, `make-screenshots.js dachniy`).
Стиль — **актуальный референс `reference-2.png`** (дневной свет, охристая доска,
тёмная кровля), геометрия — манекен. Прикрепить в ChatGPT **две картинки**:
`reference-2.png` (стиль) + нужный `shot_dachniy_0*.png` (геометрия).

**Общая часть промпта (фасады):**

```
Using image 2 (the 3D screenshot) as the EXACT geometry and layout reference,
and image 1 (the style reference) for materials, colors and mood: create a
photorealistic render of the same house from the same camera angle.

Keep precisely: building proportions (8.77 m × 5.93 m); every window and door —
copy size and position EXACTLY from image 2, never move, resize or add any
(7 windows in total, NO panoramic window); the entrance door is on the SOUTH
side; the wooden terrace 4.4 m × 3.0 m on the south side with its canopy roof,
railing and steps, reached through the entrance hallway (there is NO separate
door from the house to the terrace); the steep gable roof (41° pitch) and the
screw-pile foundation with visible piles.

Change only the look: realistic warm ochre wood board siding, white window
and corner trim, dark graphite metal roofing, soft daylight (overcast
daytime), green lawn and a gray fence in the background — all per the style
reference. The camera angle must be identical to image 2 — do not rotate,
flatten or reframe it. No text, no watermark.
```

**Дополнение по ракурсу** (в конец промпта):

- `shot_dachniy_01` — не нужно, вид уже задан;
- `shot_dachniy_02` — `The camera looks straight at the long south facade
  (8.77 m): the entrance door and the terrace with its canopy are on this
  side; keep the terrace and the entrance door exactly where they are in
  image 2;`
- `shot_dachniy_03` — `The camera looks at the rear north facade: there is
  NO door here, only windows; the terrace is not visible from this side.`

**Рендер планировки** (кадр 04): тот же приём, что у «Семейного»/«Уютный»,
с параметрами «Дачный» — геометрия `shot_dachniy_04.png`, стиль-код берётся
из готового фасадного рендера `render_dachniy_02.jpg` (после генерации фасадов):

```
Using image 1 (the 3D floor-plan screenshot) as the EXACT geometry and layout
reference, and image 2 (the exterior render) only for the color/style code:
create a photorealistic axonometric 3D floor plan of the same single-story
house with the roof and ceiling removed, cutaway exterior walls, seen from
the same camera angle as image 1.

Keep precisely from image 1: the outer wall rectangle (8.77 m × 5.93 m), every
interior partition and doorway, the window and door positions in the outer
walls, and the wooden terrace with railing and steps outside (south side).

Interior — invented by you, minimalist style, EMPTY rooms (5 rooms):
- light oak laminate in the living area and bedrooms;
- light gray tile in the bathroom and the entrance hallway;
- plain white walls, soft daylight coming through the windows and casting
  soft shadows on the floor;
- NO furniture, NO decor, NO people, completely empty rooms.

Outside: warm ochre wood board facade with white trim, dark graphite roof
over the terrace, green lawn and a gray fence around the house.
No text, no watermark.
```

> Планировка на манекене «Дачный» точная (5 помещений, 4 перегородки, вход
> south `x=0.895`, без двери на террасу — правка 1.29), но **интерьер нейросеть
> придумает с нуля** — концепт-визуализация, а не рабочий чертёж.

> **Правило Ф5 для «Дачный»:** отклонения каждого кадра фиксируются в разделе
> «Статус рендеров» сразу после генерации (в отличие от «Уютный», где приняты
> как есть) и закрываются уточнениями в этих промптах при перегенерации.

## Статус рендеров (на 12.12.2026)

**Проект «Дачный» (Ф5):** все четыре рендера сгенерированы по промптам из
раздела «Промпт для проекта “Дачный”» (стиль — `reference-2.png`, дневной свет)
и **приняты как есть** — у владельца зафиксированы незначительные косяки,
решение — принять (по прецеденту «Уютный»: концепт-визуализация для показа).
Файлы: `render_dachniy_01.jpg`, `render_dachniy_02.jpg`, `render_dachniy_03.png`,
`render_dachniy_04.png` (**расширения разные** — 03/04 сохранены в .png).
Копии в [`3D_Model/renders/`](../3D_Model/renders/) под теми же именами;
галерея презентации (`?data=dachniy`, раздел «05 · РЕНДЕРЫ») знает расширения
через карту `RENDER_EXT` в `3D_Model/js/presentation.js` — секция подключена
и показывает все 4 кадра. Отклонения поэтапно не фиксируются (приняты как есть).

**Проект «Уютный» (Ф5):** все четыре рендера сгенерированы по промптам из
раздела «Промпт для проекта “Уютный”» (стиль — `reference-2.png`, дневной свет)
и **приняты как есть** — концепт-визуализация для показа клиенту. Известные
отклонения поэтапно не фиксируются: нейросеть не полностью следует
промпту, поэтому при следующих проектах отклонения будут учитываться и
закрываться уточнёнными промптами (планируется генерация платными моделями).
Файлы: `render_uyutnyi_01…04.jpg`.

**Проект «Семейный» (эталон):** все четыре рендера сгенерированы и **приняты**.
Отклонения от геометрии модели зафиксированы и отложены (для быстрого показа допустимы; при возврате —
добавить уточнения из раздела «Как сгенерировать рендеры в ChatGPT»
(блок «Уточнения против отклонений») и перегенерировать по `reference-2.png`):

| Рендер | Ракурс | Известные отклонения (отложены) |
|---|---|---|
| `render_01.jpg` | ЮВ | левое окно южной стены маленькое вместо самого крупного (1.8 м); навес террасы читается отдельным скатом |
| `render_02.jpg` | Юг | терраса сдвинута вправо — левое окно осталось на голой стене вместо навеса |
| `render_03.jpg` | Север | ракурс строго с севера вместо северо-запада (западная стена не показана) |
| `render_04.jpg` | Планировка, аксонометрия | пропорции кадра иные, чем у манекена (≈1.7:1 против 2.15:1); расстановка/отделка интерьера — выдумка нейросети (по договорённости) |

> Все изображения — **концепт-визуализация**: геометрия соответствует проекту,
> окружение, отделка и интерьер носят иллюстративный характер.

## Зависимости и воспроизводимость

- Скриншоты: Node.js + Playwright (Chromium), локальный сервер `3D_Model` на порту 8123.
- Рендеры: внешний генератор (ChatGPT) — в папке нет, воспроизводятся промптом выше.
- Скрипт остаётся в папке и переиспользуется для будущих проектов (см.
  `12_Presentations/3D-модель_документация.md` — документация модели).

## Внутренние ссылки

- [README.md](../README.md) — карта базы знаний
- [3D_Model/README.md](../3D_Model/README.md) — модульная 3D-модель
- [12_Presentations/3D-модель_документация.md](../12_Presentations/3D-модель_документация.md) — документация модели
- [CHANGELOG.md](../CHANGELOG.md) — версии базы
