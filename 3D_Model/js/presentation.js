// js/presentation.js — Ф6: тексты презентации по данным проекта
//
// index.html подключает ТОТ ЖЕ файл данных, что и 3D-модель (правило Ф6 —
// «тот же data-файл, не копия»):
//   index.html?data=uyutnyi → data/project-data_uyutnyi.js
// Без ?data= — «Семейный»: все тексты остаются как в index.html,
// модуль ничего не меняет.
// Правила: 03_Design/03_04 (Ф6, шлюз — 0 битых ссылок + запись в CHANGELOG).

const key = new URLSearchParams(location.search).get('data');

if (key) {
  try {
    const D = (await import(`../data/project-data_${key}.js`)).default;

    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    // округление до 2 знаков: суммы и произведения в дробях дают
    // «13.200000000000001» / «52.03999999999999» (правка 1.30)
    const r2 = v => Math.round(v * 100) / 100;
    const m2 = v => String(r2(v)).replace('.', ',');
    // русская форма множественного числа: 1 спальня / 2 спальни / 5 спален
    const plural = (n, f) =>
      f[n % 10 === 1 && n % 100 !== 11 ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2];

    const nominal = r2(D.rooms.reduce((s, r) => s + r.area, 0)); // номинал = сумма комнат
    const n = D.rooms.length;
    const floors = `${D.floors} ${plural(D.floors, ['этаж', 'этажа', 'этажей'])}`;
    const t = D.terrace;
    const canopy = t && t.canopy && t.canopy.angle
      ? ` (${(t.canopy.angle * 180 / Math.PI).toFixed(1).replace('.', ',')}°)` : '';
    // панорама — окно с низким подоконником (y ≤ 0.3) у любой стены
    const pano = Object.values(D.windows).flat().some(w => w.y <= 0.3);
    const kit = D.rooms.find(r => /кухня/i.test(r.name));
    const bed = D.rooms.filter(r => /спальня|детская/i.test(r.name)).length;
    const side = { north: 'с севера', south: 'с юга', west: 'с запада', east: 'с востока' };

    // 1. заголовок и шапка
    document.title = `Презентация проекта «${D.name}» ${m2(nominal)} м² — каркасный дом`;
    set('projTitle', `Проект «${D.name}» — ${m2(nominal)} м², ${floors}`);
    set('projSub', 'Презентация по данным проекта · ориентиры цен от ноября 2026');

    // 2. ключевые факты (метрики 4–5 — общие для компании, не трогаем)
    set('mAreaV', `${m2(nominal)} м²`);
    set('mAreaL', `общая площадь · ${n} ${plural(n, ['помещение', 'помещения', 'помещений'])}`);
    set('mFloorV', floors);
    set('mFloorL', `высота потолка ${m2(D.floorHeights[0])} м`);
    set('mBedV', `${bed} ${plural(bed, ['спальня', 'спальни', 'спален'])}`);
    set('mBedL', 'по планировке проекта');
    // цена-ориентир привязана к эталону 80 м² — для другого проекта
    // не подставляем: вместо неё — данные проекта
    set('mExtraV', t ? `Терраса ${m2(t.w * t.d)} м²` : `${m2(D.outer.w)} × ${m2(D.outer.d)} м`);
    set('mExtraL', t ? `южная, навес${canopy}` : 'габарит застройки');

    // 3. «О проекте»
    set('aboutTitle', `«${D.name}» — дом для постоянного проживания`);
    const p1 = document.getElementById('aboutP1');
    if (p1) p1.innerHTML =
      `Одноэтажный каркасный дом ${m2(D.outer.w)} × ${m2(D.outer.d)} м без лестницы — безопасно и удобно. ` +
      `Сердце дома — ${kit ? `кухня-гостиная ${m2(kit.area)} м²` : 'кухня-гостиная'}` +
      `${pano ? ' с панорамным окном до пола' : ''}` +
      `${t ? ` с выходом на террасу ${m2(t.w * t.d)} м²${canopy ? ' под пологим навесом' : ''}` : ''}. ` +
      `Всего ${n} ${plural(n, ['помещение', 'помещения', 'помещений'])} суммарной площадью ${m2(nominal)} м²: ` +
      `${bed ? `${bed} ${plural(bed, ['спальня', 'спальни', 'спален'])} и жилые комнаты — по планировке проекта, ` : ''}` +
      `прихожая с тамбуром отделяет вход от жилых комнат.`;
    const p2 = document.getElementById('aboutP2');
    if (p2) p2.innerHTML =
      `Входная дверь — ${side[D.entrance.wall] || 'с севера'}, в тамбур: холод не попадает сразу в дом. ` +
      `Тёплый контур (утепление, паро- и ветроизоляция, герметичные узлы) рассчитан на постоянное ` +
      `проживание в Подмосковье — зимой тепло, летом прохладно. Площади помещений — точные, из ` +
      `рабочей документации; параметры фундамента уточняются после геологии участка.`;

    // 4. таблица помещений — из данных (та же, что в П-1)
    const body = document.getElementById('roomsBody');
    if (body) {
      body.innerHTML = D.rooms.map(r =>
        `<tr><td>${r.name}</td><td class="num">${m2(r.area)} м²</td></tr>`).join('') +
        (t ? `<tr><td><b>Терраса (снаружи)</b></td><td class="num"><b>${m2(t.w * t.d)} м²</b></td></tr>` : '');
    }

    // 5. сравнение вариантов КП
    set('kpVariant', `Вариант 2: типовой «${D.name}»`);
    set('kpBudget', 'по смете после геологии участка');

    // 6. галерея рендеров: renders/render_<имя>_0N.<расширение>
    //    (копии из 3D_Renders/). Расширения по проекту известны заранее —
    //    без угадывания, иначе проба .jpg по .png-файлу даёт 404 в консоли
    //    (у «Дачный» рендеры 03/04 — .png). Проекта нет в карте — прежнее
    //    поведение: все .jpg; если файлов проекта нет — секция скрывается.
    const RENDER_EXT = { dachniy: ['jpg', 'jpg', 'png', 'png'] };
    const grid = document.getElementById('rendersGrid');
    if (grid) {
      const imgs = [...grid.querySelectorAll('img')];
      const exts = RENDER_EXT[key] || imgs.map(() => 'jpg');
      const srcs = imgs.map((_, i) =>
        `renders/render_${key}_${String(i + 1).padStart(2, '0')}.${exts[i] || 'jpg'}`);
      const probe = src => new Promise(res => {
        const im = new Image();
        im.onload = () => res(true);
        im.onerror = () => res(false);
        im.src = src;
      });
      const ok = (await Promise.all(srcs.map(probe))).every(Boolean);
      const sec = document.getElementById('renders');
      if (ok) {
        imgs.forEach((im, i) => {
          im.src = srcs[i];
          im.alt = im.alt.replace('Рендер', `Рендер «${D.name}»`);
        });
      } else if (sec) {
        sec.hidden = true;
      }
    }

    // 7. галерея чертежей: drawings/<листы проекта> (копии из 12_Presentations/).
    //    Имена листов у проектов РАЗНЫЕ (80/70/52, Foundation_Plan/_70/_52) —
    //    карта SHEETS; проекта нет в карте или не все 6 файлов — секция скрывается
    //    (дефолтная разметка — листы «Семейного» для view без ?data=).
    const SHEETS = {
      uyutnyi: ['drawing_70.svg', 'drawing_70_F-1.svg', 'drawing_70_F-2.svg',
                'drawing_70_F-3.svg', 'drawing_70_A-A.svg', 'Foundation_Plan_70.svg'],
      dachniy: ['drawing_52.svg', 'drawing_52_F-1.svg', 'drawing_52_F-2.svg',
                'drawing_52_F-3.svg', 'drawing_52_A-A.svg', 'Foundation_Plan_52.svg'],
    };
    const dgrid = document.getElementById('drawingsGrid');
    if (dgrid) {
      const files = SHEETS[key];
      const sec = document.getElementById('drawings');
      if (!files) {
        if (sec) sec.hidden = true;   // проекта нет в карте — не показываем чужие листы
      } else {
        const imgs = [...dgrid.querySelectorAll('img')];
        const srcs = files.map(f => `drawings/${f}`);
        const probe = src => new Promise(res => {
          const im = new Image();
          im.onload = () => res(true);
          im.onerror = () => res(false);
          im.src = src;
        });
        const ok = srcs.length === imgs.length &&
                   (await Promise.all(srcs.map(probe))).every(Boolean);
        if (ok) {
          imgs.forEach((im, i) => {
            im.src = srcs[i];
            im.alt = im.alt.replace('Чертёж', `Чертёж «${D.name}»`);
          });
        } else if (sec) {
          sec.hidden = true;
        }
      }
    }
  } catch (e) {
    console.warn(`presentation: данные «${key}» не загружены — тексты остались эталонными`, e);
  }
}

// ---- Лайтбокс (опция): крупный просмотр рендера/чертежа ----
// Общий для обеих галерей (#rendersGrid, #drawingsGrid): клик по превью —
// открыть, ←/→ циклически листают **внутри своей** сетки, Esc/крестик/фон —
// закрыть. Работает и для «Семейного» (без ?data=), и при ?data=.
const lb = document.getElementById('lb');
const lbImg = document.getElementById('lbImg');
const lbCap = document.getElementById('lbCap');

if (lb && lbImg) {
  // наборы элементов по галереям; nav живёт внутри активного набора
  const sets = [
    [...document.querySelectorAll('#rendersGrid .render-item')],
    [...document.querySelectorAll('#drawingsGrid .draw-item')],
  ].filter(a => a.length);
  let set = 0, idx = 0;

  const show = i => {
    const items = sets[set];
    if (!items.length) return;
    idx = (i + items.length) % items.length;
    const fig = items[idx];
    const img = fig.querySelector('img');
    lbImg.src = img.src;
    lbImg.alt = img.alt;
    lbCap.textContent = `${fig.querySelector('.render-cap, .draw-cap')?.textContent || ''} · ${idx + 1}/${items.length}`;
  };
  const open = (s, i) => {
    set = s; show(i);
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  };
  const close = () => {
    lb.classList.remove('open');
    document.body.style.overflow = '';
  };

  sets.forEach((items, s) => items.forEach((fig, i) =>
    fig.addEventListener('click', () => open(s, i))));
  document.getElementById('lbClose')?.addEventListener('click', close);
  document.getElementById('lbPrev')?.addEventListener('click', e => { e.stopPropagation(); show(idx - 1); });
  document.getElementById('lbNext')?.addEventListener('click', e => { e.stopPropagation(); show(idx + 1); });
  // клик по фону (не по картинке/кнопкам) — закрыть
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
  });
}
