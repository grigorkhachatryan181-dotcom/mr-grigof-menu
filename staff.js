/* Застосунок персоналу Mr.Grigof (кур'єр і адмін).
   Дані приходять у посиланні кнопки після «#» (на сервер сторінки вони не передаються). Дії йдуть боту через
   Telegram.WebApp.sendData: бот сам перевіряє права, стан замовлення й кожне значення.
   Усі тексти вставляються як звичайний текст (без innerHTML): в адресі чи коментарі клієнта може бути що завгодно. */
'use strict';

const tg = (window.Telegram && window.Telegram.WebApp) || null;
const MINUTES = [10, 15, 20, 25, 30, 40, 45, 60];

// «d=…» — дані як є, «z=…» — стиснуті (так бот передає великі списки)
async function readData() {
  const part = location.hash.replace(/^#/, '').split(/[&?]/).find((p) => /^[dz]=/.test(p));
  if (!part) return null;
  try {
    let b = part.slice(2).replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    let bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    if (part[0] === 'z') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) { return null; }
}
let D = null;

function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false || kid === '') continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}
const button = (label, kind, onclick) => el('button', { type: 'button', class: `btn ${kind || ''}`, onclick }, label);

/* ───────── зв'язок із ботом ───────── */
let sending = false;
let toastTimer = 0;
function toast(text) {
  const box = document.getElementById('toast');
  box.textContent = text;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 3200);
}
function haptic(kind) {
  try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(kind || 'light'); } catch (e) { /* ignore */ }
}
function send(action) {
  if (sending) return;
  const json = JSON.stringify(action);
  if (new TextEncoder().encode(json).length > 4096) { toast('Занадто довгий текст'); return; }
  if (!tg || !tg.sendData) { toast('Відкрийте застосунок кнопкою внизу чату з ботом'); return; }
  sending = true;
  haptic('medium');
  try { tg.sendData(json); } catch (e) { sending = false; toast('Не вдалося надіслати'); return; }
  // Telegram закриває застосунок одразу після sendData; якщо вікно живе — надсилання не пройшло
  setTimeout(() => { sending = false; toast('Не надіслалось. Відкрийте застосунок кнопкою внизу чату ще раз.'); }, 4000);
}
function ask(text, yes) {
  try {
    if (tg && tg.showConfirm && tg.isVersionAtLeast && tg.isVersionAtLeast('6.2')) {
      tg.showConfirm(text, (ok) => { if (ok) yes(); });
      return;
    }
  } catch (e) { /* впадемо на звичайне вікно */ }
  if (window.confirm(text)) yes();
}

/* ───────── спільні шматки ───────── */
function messageBox(placeholder, quick, targets) {
  const area = el('textarea', { rows: '2', maxlength: '500', placeholder });
  const text = () => {
    const value = area.value.trim();
    if (!value) toast('Напишіть текст або виберіть готовий');
    return value;
  };
  return el('div', { class: 'msg' },
    quick.length ? el('div', { class: 'chips' }, quick.map((q) =>
      el('button', { type: 'button', class: 'chip', onclick: () => { area.value = q; haptic(); } }, q))) : null,
    area,
    el('div', { class: 'row' }, targets.map(([label, make]) =>
      button(label, '', () => { const value = text(); if (value) send(make(value)); }))));
}
const grn = (amount) => (amount === null || amount === undefined ? 'уточнить кафе' : `${amount} ₴`);
const badge = (o) => el('span', { class: `badge s-${o.st}` }, o.stl);
const line = (text, kind) => (text ? el('div', { class: `line ${kind || ''}` }, text) : null);
const empty = (icon, text) => el('div', { class: 'empty' }, el('div', { class: 'big' }, icon), el('p', {}, text));
const section = (title, ...kids) => el('div', { class: 'section' }, el('h3', {}, title), ...kids);
function itemsList(o) {
  if (o.cut) return line('Склад і коментар не вмістилися: дивіться повідомлення бота.', 'muted');
  if (!o.items || !o.items.length) return null;
  return el('ul', { class: 'items' }, o.items.map(([name, qty]) => el('li', {}, `${name} × ${qty}`)));
}
function phoneRow(tel) {
  const clean = String(tel).replace(/[^\d+]/g, '');
  return el('div', { class: 'row' },
    el('a', { class: 'btn', href: `tel:${clean}` }, `📞 ${tel}`),
    button('📋', 'narrow', () => {
      if (!navigator.clipboard) { toast(tel); return; }
      navigator.clipboard.writeText(clean).then(() => toast('Номер скопійовано'), () => toast(tel));
    }));
}
function openMap(o) {
  const street = o.adr.split(/,\s*(?=кв|під|поверх|домофон)/i)[0];
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${street}, ${o.city}`)}`;
  if (tg && tg.openLink) tg.openLink(url); else window.open(url, '_blank', 'noopener');
}
const place = (o) => [o.z, o.km ? `${o.km} км` : ''].filter(Boolean).join(' · ');
const hidden = () => (D.more ? line(`Ще замовлень: ${D.more}. Вони не вмістилися в застосунок.`, 'warn') : null);

/* ───────── кур'єр ───────── */
function freeView() {
  if (!D.free.length) return [empty('☕', 'Вільних доставок зараз немає. Коли з\'явиться нова, вона буде в групі кур\'єрів.'), hidden()];
  return [D.free.map((o) => el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, `Доставка №${o.id}`), badge(o)),
    line(`📍 ${place(o) || 'район уточнюється'}`, 'strong'),
    line(`💼 Ваша оплата: ${grn(o.earn)}`, 'earn'),
    line(o.pay), line(o.due && `⏰ ${o.due}`, 'warn'), line(o.t, 'muted'),
    button('✅ Забрати замовлення', 'primary wide', () => send({ a: 'take', o: o.id })))), hidden()];
}

function myOrder(o) {
  const actions = [];
  if (o.st === 'accepted' || o.st === 'cooking') {
    actions.push(button('🛵 Виїхав', 'primary', () => send({ a: 'go', o: o.id })));
  }
  if (o.st === 'on_the_way') {
    actions.push(button('🏁 Доставив', 'primary', () =>
      ask(`Замовлення №${o.id} доставлено?`, () => send({ a: 'done', o: o.id }))));
  } else {
    actions.push(button('↩️ Відмовитись', 'ghost', () =>
      ask(`Відмовитись від замовлення №${o.id}?`, () => send({ a: 'drop', o: o.id }))));
  }
  return el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, `Доставка №${o.id}`), badge(o)),
    el('div', { class: 'address' }, o.adr || 'Адресу уточніть у кафе'),
    line(place(o), 'muted'),
    line(`💼 Ваша оплата: ${grn(o.earn)}`, 'earn'),
    el('div', { class: 'row' }, o.adr ? button('🗺 Маршрут', '', () => openMap(o)) : null),
    phoneRow(o.tel),
    line(o.pay, 'pay'), line(o.due && `⏰ ${o.due}`, 'warn'), line(o.t, 'muted'),
    itemsList(o), line(o.c && `💬 ${o.c}`, 'note'),
    o.st === 'new' ? line('⏳ Кафе ще не підтвердило замовлення. «Виїхав» з\'явиться після підтвердження.', 'warn') : null,
    el('div', { class: 'row actions' }, actions),
    el('details', { class: 'sub' }, el('summary', {}, '💬 Написати кафе'),
      messageBox('Ваше повідомлення кафе', ['Я біля кафе', 'Затримуюсь на 10 хв', 'Клієнт не відповідає', 'Не можу знайти адресу'],
        [['Надіслати кафе', (t) => ({ a: 'msg_cafe', o: o.id, t })]])));
}
const mineView = () => (D.mine.length ? [D.mine.map(myOrder), hidden()]
  : [empty('🛵', 'У вас немає активних доставок. Заберіть замовлення на вкладці «Вільні».'), hidden()]);

const statCard = (value, label) => el('div', { class: 'stat' }, el('b', {}, value), el('span', {}, label));
function statsView() {
  return [
    el('div', { class: 'stats' },
      statCard(`${D.stat.e} ₴`, 'мій заробіток сьогодні'),
      statCard(D.stat.d, 'доставлено сьогодні'),
      statCard(`${D.stat.cash} ₴`, 'готівка за сьогодні'),
      statCard(`${D.stat.ew} ₴`, 'заробіток за 7 днів'),
      statCard(D.stat.w, 'доставлено за 7 днів')),
    line('«Готівка» — сума доставлених сьогодні замовлень з оплатою готівкою: її треба здати в кафе.', 'muted'),
    el('article', { class: 'card' }, el('div', { class: 'head' }, el('b', {}, 'Написати кафе')),
      messageBox('Загальне повідомлення', ['Я біля кафе', 'Закінчив зміну', 'Буду за 10 хв'],
        [['Надіслати кафе', (t) => ({ a: 'msg_cafe', t })]])),
  ];
}

/* ───────── адмін ───────── */
function minutePicker(o) {
  let picked = 0;
  const own = el('input', { type: 'number', inputmode: 'numeric', min: '1', max: '240', placeholder: 'своє' });
  const chips = MINUTES.map((m) => el('button', { type: 'button', class: 'chip', onclick: (e) => {
    picked = m;
    own.value = '';
    chips.forEach((c) => c.classList.toggle('on', c === e.currentTarget));
    haptic();
  } }, `${m} хв`));
  own.addEventListener('input', () => chips.forEach((c) => c.classList.remove('on')));
  const accept = o.st === 'new' ? el('input', { type: 'checkbox', checked: true }) : null;
  const set = button('⏱ Встановити час', 'primary wide', () => {
    const value = own.value !== '' ? Number(own.value) : picked;
    if (!Number.isInteger(value) || value < 1 || value > 240) { toast('Виберіть хвилини: від 1 до 240'); return; }
    send({ a: 'ready', o: o.id, v: value, acc: Boolean(accept && accept.checked) });
  });
  return section(o.st === 'on_the_way' ? 'Доставимо через' : 'Буде готово через',
    el('div', { class: 'chips' }, chips, own),
    accept ? el('label', { class: 'check' }, accept, ' і одразу прийняти замовлення') : null,
    set,
    el('div', { class: 'row' }, [-5, 5, 10, 15].map((d) =>
      button(d > 0 ? `+${d} хв` : `−${-d} хв`, '', () => send({ a: 'extra', o: o.id, v: d })))));
}

function statusButtons(o) {
  if (!o.next.length) return null;
  return section('Статус', el('div', { class: 'row wrap' }, o.next.map(([value, label]) => {
    const run = () => send({ a: 'status', o: o.id, v: value });
    if (value === 'canceled') return button(label, 'danger', () => ask(`Скасувати замовлення №${o.id}?`, run));
    if (value === 'done') return button(label, 'primary', () => ask(`Замовлення №${o.id} виконано?`, run));
    return button(label, 'primary', run);
  })));
}

function adminOrder(o, opened) {
  const courier = o.d ? (o.cour ? `🛵 ${o.cour}` : '🛵 кур\'єра ще немає') : '🛍 самовивіз';
  const targets = [['Клієнту', (t) => ({ a: 'msg_client', o: o.id, t })]];
  if (o.cid) targets.push(['Кур\'єру', (t) => ({ a: 'msg_courier', o: o.id, t })]);
  return el('details', { class: `card order s-${o.st}`, open: opened },
    el('summary', {},
      el('div', { class: 'head' }, el('b', {}, `№${o.id} · ${o.sum}`), badge(o)),
      line(courier, o.d && !o.cour ? 'warn' : 'muted'),
      o.d ? line(`💼 Кур'єру: ${grn(o.earn)}`, 'muted') : null,
      line(o.due && `⏰ ${o.due}`, 'warn'), line(o.t, 'muted')),
    statusButtons(o),
    o.eta ? minutePicker(o) : null,
    section('Замовлення',
      line(o.who && `👤 ${o.who}`),
      o.d ? el('div', { class: 'address' }, o.adr || 'без адреси') : null,
      line(o.d && place(o), 'muted'),
      phoneRow(o.tel), line(o.pay, 'pay'), itemsList(o), line(o.c && `💬 ${o.c}`, 'note')),
    o.cid && o.open ? section('Кур\'єр', button('⛔ Зняти кур\'єра з замовлення', 'danger wide', () =>
      ask(`Зняти кур'єра із замовлення №${o.id}? Воно знову стане вільним.`, () => send({ a: 'unassign', o: o.id })))) : null,
    section('Написати',
      messageBox('Текст повідомлення', ['Вибачте, трохи затримуємось 🙏', 'Не можемо додзвонитися, передзвоніть нам', 'Замовлення вже готується 👨‍🍳'], targets)));
}
const ordersView = () => (D.orders.length
  ? [D.orders.map((o) => adminOrder(o, D.orders.length === 1)), hidden()]
  : [empty('✨', 'Активних замовлень немає.'), hidden()]);

function courierCard(c) {
  return el('details', { class: 'card' },
    el('summary', {},
      el('div', { class: 'head' }, el('b', {}, c.n), c.off ? el('span', { class: 'badge s-canceled' }, 'вимкнений')
        : el('span', { class: 'badge' }, c.a ? `везе: ${c.a}` : 'вільний')),
      line(`Сьогодні: ${c.d} доставок · заробіток ${c.e} ₴ · готівка ${c.cash} ₴`, 'muted'),
      line(`За 7 днів: ${c.w} доставок · заробіток ${c.ew} ₴`, 'muted')),
    section('Написати', messageBox('Повідомлення кур\'єру', [], [['Надіслати', (t) => ({ a: 'msg_courier', u: c.id, t })]])),
    c.off
      ? button('✅ Повернути доступ', 'primary wide', () => send({ a: 'block', u: c.id, v: false }))
      : button('🚫 Вимкнути доступ', 'danger wide', () =>
        ask(`Вимкнути доступ для «${c.n}»? Незабрані з кафе замовлення стануть вільними.`, () => send({ a: 'block', u: c.id, v: true }))));
}
function couriersView() {
  return [
    D.grp ? null : line('⚠️ Групу кур\'єрів не налаштовано: власник має написати /couriers у групі.', 'warn'),
    el('article', { class: 'card' }, el('div', { class: 'head' }, el('b', {}, '📣 Оголошення в групу кур\'єрів')),
      messageBox('Текст для всіх кур\'єрів', [], [['Надіслати всім', (t) => ({ a: 'announce', t })]])),
    D.couriers.length ? D.couriers.map(courierCard)
      : empty('🛵', 'Кур\'єрів ще немає. Додайте людину в групу кур\'єрів: вона з\'явиться тут, коли натисне Start у боті.'),
  ];
}

function payCard() {
  const number = (value, max) => el('input', { type: 'number', inputmode: 'numeric', min: '0', max: String(max), value: String(value) });
  const base = number(D.rate ? D.rate.base : 80, 5000);
  const perKm = number(D.rate ? D.rate.per_km : 10, 500);
  const radio = (checked) => el('input', { type: 'radio', name: 'rate', checked });
  const full = radio(!D.rate);
  const own = radio(Boolean(D.rate));
  [base, perKm].forEach((input) => input.addEventListener('input', () => { own.checked = true; }));
  const save = button('💾 Зберегти оплату', 'primary wide', () => {
    if (full.checked) {
      if (!D.rate) { toast('Нічого не змінено'); return; }
      send({ a: 'payrate', v: null });
      return;
    }
    const a = base.value === '' ? NaN : Number(base.value);
    const b = perKm.value === '' ? NaN : Number(perKm.value);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a > 5000 || b < 0 || b > 500) {
      toast('Перевірте суми: база 0–5000, за км 0–500'); return;
    }
    send({ a: 'payrate', v: { base: a, per_km: b } });
  });
  return el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, '💼 Оплата кур\'єру за доставку')),
    el('label', { class: 'check' }, full, ' Уся вартість доставки, яку платить клієнт'),
    el('label', { class: 'check' }, own, ' Свій тариф'),
    el('div', { class: 'prep' }, el('span', {}, 'За виїзд, ₴'), base),
    el('div', { class: 'prep' }, el('span', {}, 'За кожен розпочатий км, ₴'), perKm),
    line('Щоб платити однакову суму за будь-яку доставку, поставте 0 ₴ за км. Уже взятих замовлень зміна не чіпає.', 'muted'),
    save);
}

/* ───────── калькулятор адреси (для кур'єра й адміна) ─────────
   Той самий розрахунок, що в меню клієнта (delivery.js). Нічого не надсилає боту й не закриває застосунок. */
const FILES_VERSION = ((document.currentScript && document.currentScript.src) || '').split('v=')[1] || '';
let deliveryRules = null;
async function loadDeliveryRules() {
  if (deliveryRules) return deliveryRules;
  const response = await fetch(`menu.json?v=${FILES_VERSION}`);
  if (!response.ok) throw new Error('menu');
  deliveryRules = (await response.json()).delivery;
  return deliveryRules;
}
function courierShare(fee, km) {
  if (!D.rate) return fee;
  return D.rate.per_km ? window.MGDelivery.distanceFee(km, D.rate.base, D.rate.per_km) : D.rate.base;
}
function calcView() {
  let zone = '';
  const zones = el('div', { class: 'chips' }, line('Завантажую райони…', 'muted'));
  const address = el('input', { type: 'text', class: 'full', maxlength: '200', autocomplete: 'off', enterkeyhint: 'search', placeholder: 'Вулиця і номер будинку' });
  const result = el('div', { class: 'result', 'aria-live': 'polite' });
  const say = (...kids) => result.replaceChildren(...kids.filter(Boolean));
  const loadZones = async () => {
    try {
      const rules = await loadDeliveryRules();
      zones.replaceChildren(...rules.zones.map((z) => el('button', { type: 'button', class: 'chip', onclick: (e) => {
        zone = z.id;
        [...zones.children].forEach((c) => c.classList.toggle('on', c === e.currentTarget));
        say();
        haptic();
      } }, z.title)));
    } catch (e) {
      zones.replaceChildren(button('Не вдалося завантажити райони. Спробувати ще', '', loadZones));
    }
  };
  let busy = false;
  const run = async () => {
    if (busy) return;
    if (!zone) { toast('Виберіть район'); return; }
    if (!address.value.trim()) { toast('Напишіть вулицю і номер будинку'); return; }
    busy = true;
    address.blur();
    say(line('⏳ Рахую…', 'muted'));
    const rules = await loadDeliveryRules();
    const found = await window.MGDelivery.quote(rules, zone, address.value);
    busy = false;
    if (found.status === 'ok') {
      const z = rules.zones.find((x) => x.id === zone);
      say(
        line(`📍 ${found.found || address.value}`, 'strong'),
        line(`🛣 Відстань дорогою: ${found.km} км${found.approx ? ' (приблизно, до вулиці)' : ''}`),
        line(`🚚 Доставка для клієнта: ${found.fee} ₴`, 'pay'),
        line(`💼 ${D.r === 'a' ? 'Кур\'єру' : 'Ваша оплата'}: ${grn(courierShare(found.fee, found.km))}`, 'earn'),
        button('🗺 Маршрут', 'wide', () => openMap({ adr: address.value, city: z.city || 'Одеса' })));
    } else if (found.status === 'outside') {
      say(line('⛔ За цією адресою кафе не доставляє.', 'warn'));
    } else if (found.status === 'error') {
      say(line('⚠️ Карта не відповіла. Спробуйте ще раз за кілька секунд.', 'warn'));
    } else {
      say(line(found.noHouse ? '⚠️ Додайте номер будинку, наприклад: Паустовського 10.'
        : '⚠️ Такої адреси на карті в цьому районі не знайшлося. Перевірте вулицю, номер і район.', 'warn'));
    }
  };
  address.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  loadZones();
  return [el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, '🧮 Порахувати доставку за адресою')),
    line('1. Район', 'muted'), zones,
    line('2. Адреса', 'muted'), address,
    button('Порахувати', 'primary wide', run), result),
  line('У карти передаються лише вулиця, номер будинку й населений пункт. Карти © OpenStreetMap.', 'muted')];
}

function prepView() {
  const rows = D.prep.map(([id, title, low, high]) => {
    const input = (value) => el('input', { type: 'number', inputmode: 'numeric', min: '0', max: '180', value: String(value) });
    const from = input(low);
    const to = input(high);
    return { id, low, high, from, to, node: el('div', { class: 'prep' }, el('span', {}, title), from, el('i', {}, '–'), to) };
  });
  const save = button('💾 Зберегти', 'primary wide', () => {
    const changed = {};
    for (const r of rows) {
      const a = r.from.value === '' ? NaN : Number(r.from.value);
      const b = r.to.value === '' ? NaN : Number(r.to.value);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b > 180 || a > b || (a === 0) !== (b === 0)) {
        toast('Перевірте хвилини: «від» не більше «до», або обидва 0'); return;
      }
      if (a !== r.low || b !== r.high) changed[r.id] = [a, b];
    }
    if (!Object.keys(changed).length) { toast('Нічого не змінено'); return; }
    send({ a: 'prep', v: changed });
  });
  return [payCard(), el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, 'Стандартний час приготування, хв')),
    line('0 і 0 — не писати час для розділу. Якщо в замовленні кілька розділів, береться найдовший.', 'muted'),
    rows.map((r) => r.node), save),
  line('Час для одного конкретного замовлення задається на вкладці «Замовлення».', 'muted')];
}

/* ───────── сторінка ───────── */
function tabsFor() {
  if (D.r === 'a') {
    return [['orders', `Замовлення · ${D.orders.length + (D.more || 0)}`, ordersView],
      ['couriers', 'Кур\'єри', couriersView], ['calc', '🧮 Адреса', calcView], ['prep', '⚙️', prepView]];
  }
  return [['free', `Вільні · ${D.free.length}`, freeView], ['mine', `Мої · ${D.mine.length}`, mineView],
    ['calc', '🧮 Адреса', calcView], ['stats', 'Підсумок', statsView]];
}

async function start() {
  D = await readData();
  document.documentElement.dataset.theme = tg && tg.colorScheme === 'light' ? 'light' : 'dark';
  try { if (tg) { tg.ready(); tg.expand(); } } catch (e) { /* ignore */ }
  const main = document.getElementById('main');
  if (!D || (D.r !== 'a' && D.r !== 'c')) {
    main.replaceChildren(empty('📭', 'Дані не передалися. Поверніться в чат, натисніть «🔄 Оновити» й відкрийте застосунок кнопкою внизу. Якщо не допомагає, оновіть Telegram і телефон.'));
    return;
  }
  document.getElementById('sub').textContent = `${D.r === 'a' ? 'Доставка · адмін' : 'Доставка · кур\'єр'} · станом на ${D.at}`;
  const tabs = tabsFor();
  // панель кожної вкладки будується один раз: набраний текст не губиться при перемиканні
  const panes = tabs.map(([id, , view]) => el('section', { class: 'pane', 'data-tab': id }, view()));
  const nav = document.getElementById('tabs');
  const show = (index) => {
    panes.forEach((p, i) => { p.hidden = i !== index; });
    [...nav.children].forEach((b, i) => b.setAttribute('aria-selected', String(i === index)));
  };
  nav.replaceChildren(...tabs.map(([, label], i) =>
    el('button', { type: 'button', role: 'tab', onclick: () => { haptic(); show(i); window.scrollTo(0, 0); } }, label)));
  main.replaceChildren(...panes);
  show(D.r === 'c' && D.mine.length ? 1 : 0);
}

start();
