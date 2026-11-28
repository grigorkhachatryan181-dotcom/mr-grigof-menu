/* Mr.Grigof — мини-приложение меню и заказа. Чистый JS, без сборки и зависимостей.
   Заказ уходит боту через Telegram.WebApp.sendData: бот сам пересчитывает цены по своему меню. */
(() => {
'use strict';

/* ───────── утилиты ───────── */
const tg = (window.Telegram && window.Telegram.WebApp) || null;
// Внутри Telegram ли мы? У приложений, запущенных кнопкой клавиатуры, initData ПУСТОЙ, поэтому одного его мало:
// смотрим ещё на платформу (вне Telegram она 'unknown') и на «мост» клиента Telegram.
const inTG = !!(tg && (tg.initData || (tg.platform && tg.platform !== 'unknown') || window.TelegramWebviewProxy));
const Q = new URLSearchParams(location.search);
const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const money = n => `${n} ₴`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const MAX_QTY = 50;
const plural = (n, f) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? f[0] : (a >= 2 && a <= 4 && (b < 12 || b > 14) ? f[1] : f[2]); };

const store = {
  get(k, d) { try { const v = localStorage.getItem('mg:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mg:' + k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно — не страшно */ } },
};
const haptic = (k = 'light') => {
  try {
    if (!tg || !tg.HapticFeedback) return;
    if (k === 'success' || k === 'error' || k === 'warning') tg.HapticFeedback.notificationOccurred(k);
    else tg.HapticFeedback.impactOccurred(k);
  } catch (e) { /* ignore */ }
};

const SVG = (d, w = 18, sw = 2.4) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  plus: SVG('<path d="M12 5v14M5 12h14"/>', 18, 2.7),
  minus: SVG('<path d="M5 12h14"/>', 18, 2.7),
  x: SVG('<path d="M6 6l12 12M18 6 6 18"/>', 18, 2.4),
  back: SVG('<path d="M15 5l-7 7 7 7"/>', 20, 2.4),
};

/* ───────── параметры запуска (их задаёт бот в ссылке кнопки) ───────── */
const PAY = (Q.get('pm') || 'cash').split(',').filter(x => ['cash', 'card', 'online'].includes(x));
if (!PAY.length) PAY.push('cash');
const PAY_LABEL = { cash: '💵 Готівка', card: '💳 Переказ на картку', online: '💳 Онлайн' };

// Бонуси і акаунт. Параметри кладе бот у ссылку кнопки: це лише підказка для показу, а списання завжди перевіряє бот.
const BP = Math.max(0, parseInt(Q.get('bp') || '0', 10) || 0);   // % суми страв, який повертаємо бонусами (0 — програми немає)
const BM = Math.max(0, parseInt(Q.get('bm') || '0', 10) || 0);   // скільки % вартості страв можна оплатити бонусами
const ACC = { reg: Q.get('reg') === '1', bal: Math.max(0, parseInt(Q.get('bal') || '0', 10) || 0), name: (Q.get('nm') || '').slice(0, 40) };
const BONUS_ON = BP > 0;

/* ───────── состояние ───────── */
const S = {
  menu: null,
  cart: store.get('cart', {}),
  form: Object.assign({ type: 'delivery', zone: null, address: '', phone: '', comment: '', pay: 'cash', cash: 0, useBonus: false, later: false, day: '', time: '' }, store.get('form', {})),
  sheet: null, step: 'cart', dishId: null, tried: false, shownSum: 0, cat: null,
  opts: { r: [], a: [] },   // зміни складу у відкритій картці страви: r — прибрати, a — додати
};
S.form.cash = 0;
S.form.useBonus = false;   // списання бонусів вмикають щоразу заново, у збереженій формі цього немає
S.form.later = false; S.form.day = ''; S.form.time = '';   // час передзамовлення теж обирають щоразу заново
if (!PAY.includes(S.form.pay)) S.form.pay = PAY[0];

// бот присылает в ссылке номер последнего заказа: если он новый — кошик уже оформлен, очищаем
const orderToken = Number(Q.get('o') || 0);
let justOrdered = 0; // номер заказа, оформленного только что (покажем подтверждение в приложении)
if (orderToken > store.get('lastOrder', 0)) {
  if (Object.keys(S.cart).length) justOrdered = orderToken;
  S.cart = {}; store.set('cart', {}); store.set('lastOrder', orderToken);
}

/* ───────── Telegram и тема ───────── */
function applyTheme() {
  const forced = Q.get('theme');
  const t = forced || (tg && tg.colorScheme) || (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark';
  const col = t === 'light' ? '#fff6ed' : '#0d0908';
  try { if (tg) { tg.setHeaderColor && tg.setHeaderColor(col); tg.setBackgroundColor && tg.setBackgroundColor(col); } } catch (e) { /* старая версия */ }
}
function initTelegram() {
  if (!tg) return;
  try { tg.ready(); tg.expand(); } catch (e) { /* ignore */ }
  try { tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) { /* ignore */ }
  try { tg.onEvent('themeChanged', applyTheme); } catch (e) { /* ignore */ }
  try { tg.BackButton.onClick(onBack); } catch (e) { /* ignore */ }
}

/* ───────── меню: загрузка и данные ───────── */
async function loadMenu() {
  const r = await fetch('menu.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('menu.json: ' + r.status);
  return r.json();
}
function splitTitle(t) {
  const m = String(t).match(/^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)\s*(.*)$/u);
  return m ? { emoji: m[1], name: m[2] } : { emoji: '🍽', name: String(t) };
}
/* ───────── позиції кошика: ключ = страва + зміни складу. Ціни тут лише для показу: бот рахує їх сам ───────── */
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ingName = x => (S.menu.ingredients && S.menu.ingredients[x]) || x;
const extraPrice = x => { const p = S.menu.extra_prices || {}; return p[x] !== undefined ? p[x] : (p.default || 0); };
const extraIds = it => (it && it.extras && S.menu.extra_sets && S.menu.extra_sets[it.extras]) || [];
function makeKey(id, r = [], a = []) {
  const it = S.menu.items[id];
  const rm = (it.parts || []).filter(x => r.includes(x));   // порядок як у меню, щоб однакові зміни складались разом
  const add = extraIds(it).filter(x => a.includes(x) && !rm.includes(x));
  return rm.length || add.length ? `${id}|${rm.join('.')}|${add.join('.')}` : id;
}
function parseKey(key) {
  const [id, rm = '', add = ''] = String(key).split('|');
  return { id, r: rm ? rm.split('.') : [], a: add ? add.split('.') : [] };
}
const itemOf = key => S.menu.items[parseKey(key).id];
function unitPrice(key) {
  const p = parseKey(key);
  return S.menu.items[p.id].price + p.a.reduce((s, x) => s + extraPrice(x), 0);
}
function modsText(key) {
  const p = parseKey(key), out = [];
  if (p.r.length) out.push('без: ' + p.r.map(ingName).join(', '));
  if (p.a.length) out.push('додати: ' + p.a.map(ingName).join(', '));
  return out.join(' · ');
}
const qtyOfItem = id => Object.entries(S.cart).reduce((s, [k, q]) => s + (parseKey(k).id === id ? q : 0), 0);
function pruneCart() {
  const next = {};
  for (const [key, raw] of Object.entries(S.cart)) {
    const { id, r, a } = parseKey(key), q = Math.floor(Number(raw));
    if (!S.menu.items[id] || !(q > 0)) continue;
    const k = makeKey(id, r, a);   // інгредієнти, яких уже немає в меню, відкидаються
    next[k] = clamp((next[k] || 0) + q, 1, MAX_QTY);
  }
  S.cart = next;
  store.set('cart', S.cart);
}
function totals() {
  let n = 0, sum = 0;
  for (const [key, q] of Object.entries(S.cart)) { if (itemOf(key)) { n += q; sum += unitPrice(key) * q; } }
  return { n, sum };
}
function kyivHour() {
  try { return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Kyiv' }).format(new Date())) % 24; }
  catch (e) { return new Date().getHours(); }
}
function isOpen() {
  if (Q.get('open') === '1') return true;   // служебные параметры для проверки вида в браузере
  if (Q.get('open') === '0') return false;
  const [a, b] = S.menu.delivery.order_hours; const h = kyivHour();
  return h >= a && h < b;
}
const hh = n => String(n).padStart(2, '0') + ':00';

/* ── передзамовлення: доступні дні й час. Той самий розрахунок, що в bot/preorders.py (остаточно перевіряє бот) ── */
const WEEKDAYS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const pad = n => String(n).padStart(2, '0');
function kyivNow() {
  try {
    const p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
    return { date: `${p.year}-${p.month}-${p.day}`, min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  } catch (e) {
    const d = new Date();
    return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, min: d.getHours() * 60 + d.getMinutes() };
  }
}
const dayAt = (date, plus) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + plus); return d; };
function dayLabel(date, plus) {
  if (plus === 0) return 'Сьогодні';
  if (plus === 1) return 'Завтра';
  const d = new Date(date + 'T12:00:00Z');
  return `${WEEKDAYS[d.getUTCDay()]} ${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}`;
}
const clock = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const toMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
function preSlots() {
  const r = S.menu.delivery.preorder;
  if (!r) return [];
  const [a, b] = S.menu.delivery.order_hours, now = kyivNow(), days = [];
  const first = a * 60 + (b - a < 24 ? r.lead_min : 0), last = Math.min(b * 60, 24 * 60 - 1);
  for (let plus = 0; plus <= r.days_ahead; plus++) {
    const from = Math.max(first, now.min + r.lead_min - plus * 1440);   // найраніший час цього дня
    const date = dayAt(now.date, plus).toISOString().slice(0, 10);
    if (from <= last) days.push({ date, label: dayLabel(date, plus), from, to: last });
  }
  return days;
}
const canPreorder = () => preSlots().length > 0;
// коли клієнт хоче отримати замовлення: later — на певний час (коли кафе зачинене, інакше не можна)
function whenState() {
  const days = preSlots(), open = isOpen();
  const later = days.length > 0 && (!open || S.form.later);
  const day = later ? days.find(d => d.date === S.form.day) || days[0] : null;
  const min = day ? toMin(S.form.time) : -1;   // клієнт вводить час сам: перевіряємо, чи він у межах
  const time = day && min >= day.from && min <= day.to ? clock(min) : '';
  const wrong = !!day && min >= 0 && !time;
  const range = day ? `з ${clock(day.from)} до ${clock(day.to)}` : '';
  return { days, open, later, day, time, wrong, range, can: open || days.length > 0 };
}

/* ───────── отрисовка страницы ───────── */
function qtyHTML(id, size = '') {
  const n = S.cart[id] || 0;
  return `<div class="qty${n ? ' has' : ''}${size ? ' ' + size : ''}" data-id="${id}">
    <button class="qb minus" data-d="-1" aria-label="Менше" tabindex="${n ? 0 : -1}">${I.minus}</button>
    <span class="qn" aria-live="polite">${n || ''}</span>
    <button class="qb plus" data-d="1" aria-label="Додати">${I.plus}</button>
  </div>`;
}
const modsCount = id => { const n = qtyOfItem(id) - (S.cart[id] || 0); return n > 0 ? ` · ${n}` : ''; };
function cardHTML(it, emoji) {
  const photo = it.photo ? `<img src="${esc(it.photo)}" alt="" loading="lazy" decoding="async">` : '';
  const tune = (it.parts || []).length || extraIds(it).length
    ? `<button type="button" class="tune" data-open="${it.id}">✎ Склад<i data-mb="${it.id}">${modsCount(it.id)}</i></button>` : '';
  return `<article class="card${qtyOfItem(it.id) ? ' picked' : ''}" data-id="${it.id}">
    <div class="pw">
      <button class="ph${it.photo ? '' : ' ld'}${packCls(it.photo)}" data-open="${it.id}" aria-label="${esc(it.name)} — докладніше"><span class="ph-fb">${emoji}</span>${photo}</button>
      ${qtyHTML(it.id)}
    </div>
    <div class="cb">
      <h3 data-open="${it.id}">${esc(it.name)}</h3>
      <p class="desc">${esc(it.description)}</p>
      <div class="row"><span class="price">${money(it.price)}</span>${tune}</div>
    </div>
  </article>`;
}
function renderChips() {
  const d = S.menu.delivery, open = isOpen(), [a, b] = d.order_hours;
  const street = String(S.menu.cafe.address).replace(/^Одеса,\s*/, '');
  $('#chips').innerHTML =
    `<span class="chip ${open ? 'ok' : 'off'}"><i class="dot"></i>${open ? `Приймаємо до ${hh(b)}` : canPreorder() ? 'Зачинено · можна передзамовити' : `Зачинено · відкриємося о ${hh(a)}`}</span>` +
    (BONUS_ON ? `<button class="chip bonus" data-acct>${ACC.reg ? `🎁 ${ACC.bal} ₴ бонусів` : `🎁 ${BP}% бонусами`}</button>` : '') +
    `<span class="chip">🛵 <b>${esc(d.delivery_time)}</b></span>` +
    `<span class="chip">📍 ${esc(street)}</span>`;
}
// фото пляшок на білому тлі з магазинів показуємо цілими, без обрізання
const packCls = url => (/\.zakaz\.ua\/|\.vtexassets\.com\//.test(url || '') ? ' pack' : '');
const TAB_NAMES = { burgers: 'Бургери', salads: 'Салати й соуси' };   // короткі підписи кнопок; на сторінці розділу назва повна
function renderMenu() {
  const m = S.menu;
  $('#cats').innerHTML = m.categories.map(c => {
    const t = splitTitle(c.title);
    return `<button class="pill" data-cat="${c.id}"><span class="pe">${t.emoji}</span><span class="pt">${esc(TAB_NAMES[c.id] || t.name)}</span></button>`;
  }).join('');
  $('#menu').innerHTML = m.categories.map(c => {
    const t = splitTitle(c.title);
    const ids = c.items.filter(id => m.items[id]);
    return `<section class="sec" id="sec-${c.id}" data-cat="${c.id}">
      <h2><span class="se">${t.emoji}</span>${esc(t.name)}<small>${ids.length} ${plural(ids.length, ['страва', 'страви', 'страв'])}</small></h2>
      <div class="grid">${ids.map(id => cardHTML(m.items[id], t.emoji)).join('')}</div>
    </section>`;
  }).join('');
  observeCards();
}
function renderFoot() {
  const c = S.menu.cafe;
  $('#foot').innerHTML = `<div class="foot-card"><b>${esc(c.name)}</b>
    <p>📍 ${esc(c.address)}</p>
    <p>${c.phones.map(p => `<a href="tel:${esc(p.replace(/\s/g, ''))}">📞 ${esc(p)}</a>`).join('<br>')}</p>
    <p>🛵 Доставка: ${esc(S.menu.delivery.delivery_hours)}</p></div>
    <button class="cta ghost" data-info>ℹ️ Доставка й оплата</button>`;
}

/* появление карточек и переключение страниц-разделов */
let cardIO = null;
function observeCards() {
  const cards = $$('.card');
  if (reduce || !('IntersectionObserver' in window)) { cards.forEach(c => c.classList.add('in')); return; }
  cardIO = new IntersectionObserver(entries => {
    let k = 0;
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.style.transitionDelay = Math.min(k++, 6) * 50 + 'ms';
      e.target.classList.add('in');
      cardIO.unobserve(e.target);
    });
  }, { threshold: 0.06 });
  cards.forEach(c => cardIO.observe(c));
}
// кожен розділ — окрема сторінка; під час пошуку показуємо збіги з усіх розділів і жодну кнопку не підсвічуємо
function markTab(searching) {
  $$('.pill', $('#cats')).forEach(p => {
    const on = !searching && p.dataset.cat === S.cat;
    p.classList.toggle('on', on);
    p.setAttribute('aria-current', on ? 'page' : 'false');
  });
}
function showPage(id) {
  S.cat = id;
  if ($('#search').classList.contains('open')) toggleSearch();   // toggleSearch очищає пошук і перемальовує сторінку
  else filter('');
}
// якщо гість прогорнув нижче кнопок, нову сторінку показуємо з її початку (кнопки лишаються зверху)
function toPageStart() {
  const top = window.scrollY + $('#sentinel').getBoundingClientRect().top;
  if (window.scrollY > top) window.scrollTo({ top, behavior: 'auto' });
}

/* ───────── корзина: изменения и анимации ───────── */
function change(key, d, src) {
  const cur = S.cart[key] || 0, next = clamp(cur + d, 0, MAX_QTY);
  if (next === cur) { if (d > 0) toast(`Максимум ${MAX_QTY} шт.`); return; }
  if (next) S.cart[key] = next; else delete S.cart[key];
  store.set('cart', S.cart);
  haptic('light');
  syncQty(key);
  updateBar(d > 0);
  if (d > 0 && src) fly(src);
  if (S.sheet === 'cart') cartChanged(key, next);
  if (S.sheet === 'dish' && S.dishId === parseKey(key).id) refreshDish();   // фото не перемальовуємо, щоб не блимало
}
function syncQty(key) {
  const n = S.cart[key] || 0, id = parseKey(key).id;
  $$(`.qty[data-id="${key}"]`).forEach(el => {
    el.classList.toggle('has', n > 0);
    const out = $('.qn', el), txt = n ? String(n) : '';
    if (out.textContent !== txt) { out.textContent = txt; out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop'); }
    $('.minus', el).tabIndex = n ? 0 : -1;
  });
  $$(`.card[data-id="${id}"]`).forEach(c => c.classList.toggle('picked', qtyOfItem(id) > 0));
  $$(`[data-mb="${id}"]`).forEach(el => { el.textContent = modsCount(id); });
}
function tween(el, from, to) {
  cancelAnimationFrame(el._raf);
  if (reduce || from === to) { el.textContent = money(to); return; }
  const t0 = performance.now(), dur = 420;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = money(Math.round(from + (to - from) * e));
    if (k < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}
function updateBar(animate) {
  const { n, sum } = totals();
  $('#cartbar').classList.toggle('show', n > 0);
  $('#cbN').textContent = n;
  tween($('#cbSum'), S.shownSum, sum); S.shownSum = sum;
  if (animate && !reduce) { const ico = $('#cbIco'); ico.classList.remove('bump'); void ico.offsetWidth; ico.classList.add('bump'); }
}
function fly(src) {
  if (reduce) return;
  const bar = $('#cartbar'), wrapEl = bar.parentElement, wrap = wrapEl.getBoundingClientRect();
  const a = src.getBoundingClientRect();
  const pb = parseFloat(getComputedStyle(wrapEl).paddingBottom) || 12; // нижний отступ контейнера (с учётом «чёлки»)
  const tx = wrap.left + bar.offsetLeft + 33, ty = wrap.bottom - pb - bar.offsetHeight / 2;
  const sx = a.left + a.width / 2, sy = a.top + a.height / 2;
  const dot = document.createElement('i');
  dot.className = 'fly'; dot.style.left = sx - 9 + 'px'; dot.style.top = sy - 9 + 'px';
  document.body.appendChild(dot);
  const dx = tx - sx, dy = ty - sy;
  const anim = dot.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(1.2)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0.3 },
  ], { duration: 650, easing: 'cubic-bezier(.45,.05,.4,1)' });
  anim.onfinish = () => dot.remove();
}
let toastTimer = 0;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

/* ───────── шторка ───────── */
function openSheet(kind) {
  S.sheet = kind;
  renderSheet(0);
  document.body.classList.add('sheet-open');
  $('#overlay').classList.add('open'); $('#sheet').classList.add('open');
  try { tg && tg.BackButton.show(); } catch (e) { /* ignore */ }
}
function closeSheet() {
  if (!S.sheet) return;
  S.sheet = null;
  $('#overlay').classList.remove('open'); $('#sheet').classList.remove('open');
  document.body.classList.remove('sheet-open');
  try { tg && tg.BackButton.hide(); } catch (e) { /* ignore */ }
  setTimeout(() => { if (!S.sheet) $('#sheetBody').innerHTML = ''; }, 560);
}
function onBack() { if (S.sheet === 'cart' && S.step === 'form') goStep('cart', -1); else closeSheet(); }
function goStep(step, dir) {
  S.step = step; S.tried = false; renderSheet(dir);
  if (step === 'form') calcDelivery();   // адреса могла зберегтися з минулого разу
}
function renderSheet(dir) {
  const body = $('#sheetBody');
  if (S.sheet === 'dish') body.innerHTML = dishHTML();
  else if (S.sheet === 'info') body.innerHTML = infoHTML();
  else if (S.sheet === 'acct') body.innerHTML = acctHTML();
  else if (S.step === 'form') body.innerHTML = formHTML();
  else body.innerHTML = cartHTML();
  if (dir) { const p = $('.sh-body', body); if (p) p.classList.add(dir > 0 ? 'pane-r' : 'pane-l'); }
  if (S.sheet === 'cart' && S.step === 'form') syncForm();
}
const head = (title, back) =>
  `<div class="sh-head">${back ? `<button class="back" data-back aria-label="Назад">${I.back}</button>` : ''}<h2>${title}</h2><button class="x" data-close aria-label="Закрити">${I.x}</button></div>`;

/* карточка блюда */
const emojiOf = id => { const c = S.menu.categories.find(x => x.items.includes(id)); return c ? splitTitle(c.title).emoji : '🍽'; };
function openDish(id) { S.dishId = id; S.opts = { r: [], a: [] }; openSheet('dish'); haptic('light'); }
const dishKey = () => makeKey(S.dishId, S.opts.r, S.opts.a);
function dishHTML() {
  const it = S.menu.items[S.dishId];
  // опис, який просто повторює склад, не дублюємо: лишаємо тільки примітку після нього (якщо є)
  const comp = [...(it.base || []), ...(it.parts || [])];
  const compText = comp.length ? cap(comp.map(ingName).join(', ')) : '';
  const note = compText && it.description.startsWith(compText) ? it.description.slice(compText.length).replace(/^[.\s]+/, '') : it.description;
  return `<div class="sh-body dish">
    <div class="dh${packCls(it.photo)}"><span class="ph-fb">${emojiOf(it.id)}</span>${it.photo ? `<img src="${esc(it.photo)}" alt="${esc(it.name)}">` : ''}
      <button class="x" data-close aria-label="Закрити">${I.x}</button></div>
    <h2>${esc(it.name)}</h2>
    ${note ? `<p>${esc(note)}</p>` : ''}
    <div id="dishMods">${modsHTML(it)}</div>
    <div id="dishBottom">${dishBottomHTML(it)}</div>
  </div>`;
}
/* склад (натиснути — прибрати) і платні добавки */
function modsHTML(it) {
  const base = it.base || [], parts = it.parts || [], extras = extraIds(it);
  let html = '';
  if (base.length || parts.length) {
    html += `<div class="lbl">Склад${parts.length ? ' <small>натисніть, щоб прибрати</small>' : ''}</div><div class="chips2 comp">` +
      base.map(x => `<span class="chip2 base">${esc(cap(ingName(x)))}</span>`).join('') +
      parts.map(x => `<button type="button" class="chip2 part${S.opts.r.includes(x) ? ' off' : ''}" data-part="${x}" aria-pressed="${!S.opts.r.includes(x)}">${esc(cap(ingName(x)))}</button>`).join('') +
      '</div>';
  }
  if (extras.length) {
    html += `<div class="lbl">Додати</div><div class="chips2">` +
      extras.map(x => `<button type="button" class="chip2 extra${S.opts.a.includes(x) ? ' on' : ''}" data-extra="${x}" aria-pressed="${S.opts.a.includes(x)}">${esc(cap(ingName(x)))} <small>+${money(extraPrice(x))}</small></button>`).join('') +
      '</div>';
  }
  return html;
}
function toggleOpt(kind, x) {
  const other = kind === 'r' ? 'a' : 'r';
  if (S.opts[kind].includes(x)) S.opts[kind] = S.opts[kind].filter(y => y !== x);
  else { S.opts[kind] = [...S.opts[kind], x]; S.opts[other] = S.opts[other].filter(y => y !== x); }
  haptic('light');
  refreshDish();
}
function refreshDish() {
  const it = S.menu.items[S.dishId], m = $('#dishMods'), b = $('#dishBottom');
  if (m) m.innerHTML = modsHTML(it);
  if (b) b.innerHTML = dishBottomHTML(it);
}
function dishBottomHTML() {
  const key = dishKey(), n = S.cart[key] || 0, unit = unitPrice(key), changed = modsText(key);
  return `${changed ? `<div class="hint mods">${esc(cap(changed))}</div>` : ''}<div class="drow"><span class="price">${money(unit)}</span>${n ? qtyHTML(key) : ''}</div>` +
    (n ? `<button class="cta" data-close>Готово · у кошику ${n} шт. = ${money(unit * n)}</button>`
       : `<button class="cta" data-addone="${key}">Додати до кошика · ${money(unit)}</button>`);
}

/* «Доставка й оплата»: условия и контакты кафе (раньше это были отдельные кнопки в чате) */
function openLink(url) {
  try { if (tg && tg.openLink) { tg.openLink(url); return; } } catch (e) { /* ignore */ }
  window.open(url, '_blank', 'noopener');
}
function infoHTML() {
  const m = S.menu, d = m.delivery, c = m.cafe, [a, b] = d.order_hours;
  const zones = d.distance
    ? `<div class="irow"><span>Вартість</span><b>${tariffText()}</b></div>
      <p class="ip">Відстань рахуємо дорогою від кафе, кожен розпочатий кілометр.</p>
      <p class="ip">🗺 Доставляємо лише: ${d.zones.map(z => esc(z.title)).join(', ')}.</p>
      <p class="ip">Карти © OpenStreetMap, маршрут OSRM.</p>`
    : d.zones.map(z => `<div class="irow"><span>${esc(z.title)}</span><b>${z.fee === null ? 'ціну уточнить оператор' : '+' + money(z.fee)}</b></div>`).join('');
  const pays = ['💵 Готівка — кур\'єру або при самовивозі (вкажіть, з якої суми підготувати здачу)'];
  if (PAY.includes('card')) pays.push('💳 Переказ на картку — номер картки й суму побачите в чаті одразу після замовлення');
  if (PAY.includes('online')) pays.push('💳 Онлайн (Apple Pay / Google Pay) — бот надішле рахунок');
  const phones = c.phones.map(p => `<p class="ip"><a href="tel:${esc(p.replace(/\s/g, ''))}">📞 ${esc(p)}</a></p>`).join('');
  const site = /^https?:\/\//.test(c.site || '') ? `<p class="ip"><a href="${esc(c.site)}" data-ext>🌐 ${esc(String(c.site).replace(/^https?:\/\//, ''))}</a></p>` : '';
  return head('Доставка й оплата') + `<div class="sh-body info">
    <div class="icard"><div class="ih">⏰ Години</div>
      <div class="irow"><span>Приймаємо замовлення</span><b>щодня ${hh(a)}–${hh(b)}</b></div>
      <div class="irow"><span>Доставка</span><b>${esc(d.delivery_hours)}</b></div>
      ${d.preorder ? `<p class="ip">📅 Можна замовити на певний день і час, до ${d.preorder.days_ahead} днів наперед.</p>` : ''}</div>
    <div class="icard"><div class="ih">🛵 Доставка</div>
      <div class="irow"><span>Час</span><b>${esc(d.delivery_time)}</b></div>${zones}
      <p class="ip">🧳 Привозимо в термосумках</p></div>
    <div class="icard"><div class="ih">🛍 Самовивіз</div><p class="ip">${esc(c.address)}</p></div>
    <div class="icard"><div class="ih">💳 Оплата</div>${pays.map(p => `<p class="ip">${esc(p)}</p>`).join('')}</div>
    <div class="icard"><div class="ih">📞 Контакти</div>${phones}${site}</div>
    <button class="cta" data-close>Зрозуміло</button>
  </div>`;
}

/* кабінет: бонуси і акаунт (реєстрація відбувається в чаті з ботом: лише там Telegram дає номер телефону) */
function sendAction(action) {
  const json = JSON.stringify({ v: 1, action });
  haptic('light');
  if (inTG) {
    try {
      tg.sendData(json);
      // Telegram закриває застосунок одразу після sendData; якщо вікно живе — відправка не пройшла
      setTimeout(() => toast('Не вдалося. Закрийте меню і відкрийте його кнопкою «Меню» внизу чату.'), 6000);
    } catch (e) { toast('Не вдалося відправити. Спробуйте ще раз'); }
  } else {
    console.info('[перегляд у браузері] дія:', JSON.parse(json));
    toast('Перегляд у браузері: у Telegram бот продовжить у чаті ✅' + (tg ? ` [${tg.platform}]` : ''));
  }
}
function acctHTML() {
  const rules = `<p class="ip">🎁 Повертаємо <b>${BP}%</b> суми страв бонусами, коли замовлення виконано.</p>
    <p class="ip">💸 Бонусами можна оплатити до <b>${BM}%</b> вартості страв (1 бонус = 1 ₴).</p>`;
  if (ACC.reg) {
    return head('Мій кабінет') + `<div class="sh-body info">
      <div class="icard"><div class="ih">🎁 Бонусний рахунок</div><b class="bignum">${ACC.bal} ₴</b>
        <p class="ip">${ACC.name ? `Привіт, ${esc(ACC.name)}!` : 'Ви зареєстровані.'}</p></div>
      <div class="icard"><div class="ih">Як це працює</div>${rules}
        <p class="ip">Бонуси нараховуються самі, а баланс тут оновлюється, коли бот пише вам у чаті.</p></div>
      <button class="cta" data-close>Зрозуміло</button>
      <button class="cta ghost" data-acct-delete>Видалити акаунт</button>
    </div>`;
  }
  return head('Бонуси') + `<div class="sh-body info">
    <div class="icard"><div class="ih">🎁 Бонусна програма</div>${rules}</div>
    <div class="icard"><div class="ih">📝 Як зареєструватися</div>
      <p class="ip">Це займе хвилину: натисніть кнопку, поділіться номером Telegram (одним дотиком), напишіть ім'я та пошту.</p>
      <p class="ip"><small>Номер, ім'я та пошту ми зберігаємо для бонусної програми й сповіщень про замовлення. Після видалення акаунта вони й бонуси зберігаються, щоб відновити їх, коли ви повернетесь; стерти назавжди можна на ваше прохання.</small></p></div>
    <button class="cta" data-acct-register>Зареєструватися</button>
    <button class="cta ghost" data-close>Пізніше</button>
  </div>`;
}

/* крок 1: корзина */
function cartHTML() {
  const keys = Object.keys(S.cart).filter(itemOf);
  if (!keys.length) {
    return head('Кошик') + `<div class="sh-body"><div class="empty-cart"><div class="big">🛒</div><b>Кошик порожній</b>
      <p>Додайте щось смачненьке з меню 😋</p><button class="cta" data-close>До меню</button></div></div>`;
  }
  const rows = keys.map(key => {
    const it = itemOf(key), n = S.cart[key], unit = unitPrice(key), changed = modsText(key);
    const photo = it.photo ? `<img src="${esc(it.photo)}" alt="" loading="lazy">` : `<span class="ph-fb">${emojiOf(it.id)}</span>`;
    return `<div class="line" data-id="${key}"><div class="lt${it.photo ? '' : ' ld'}${packCls(it.photo)}">${photo}</div>
      <div class="li"><b>${esc(it.name)}</b>${changed ? `<em class="mods">${esc(cap(changed))}</em>` : ''}<span><i data-ls="${key}">${money(unit * n)}</i> · ${money(unit)} / шт.</span></div>${qtyHTML(key, 'sm')}</div>`;
  }).join('');
  const { sum } = totals();
  const open = isOpen(), can = open || canPreorder();
  return head('🛒 Ваш кошик') + `<div class="sh-body">
    <div class="lines">${rows}</div>
    <div class="sumbox"><div class="sr t"><span>Разом</span><span data-sum>${money(sum)}</span></div>
      <div class="sr"><span>Доставку врахуємо на наступному кроці</span></div></div>
    ${open ? '' : can ? '<div class="note">🌙 Зараз зачинено, але можна оформити передзамовлення на зручний час.</div>' : `<div class="note">🌙 Зараз зачинено. Кошик збережемо — оформити замовлення можна щодня ${hh(S.menu.delivery.order_hours[0])}–${hh(S.menu.delivery.order_hours[1])}.</div>`}
    <button class="cta" data-next ${can ? '' : 'disabled'}>${open || !can ? 'Оформити замовлення' : 'Передзамовити'} · <span data-sum>${money(sum)}</span></button>
  </div>`;
}
function cartChanged(key, next) {
  const row = $(`.line[data-id="${key}"]`);
  const { n, sum } = totals();
  $$('[data-sum]').forEach(el => { el.textContent = money(sum); });
  if (row) {
    const ls = $(`[data-ls="${key}"]`); if (ls) ls.textContent = money(unitPrice(key) * next);
    if (next === 0) {
      row.classList.add('out');
      setTimeout(() => { if (S.sheet === 'cart' && S.step === 'cart') { if (!n) renderSheet(0); else row.remove(); } }, 260);
    }
  }
}

/* крок 2: оформление */
function normPhone(raw) {
  let d = String(raw).replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('0')) d = '38' + d;
  else if (d.length === 9) d = '380' + d;
  if (d.length === 12 && d.startsWith('380')) return '+' + d;
  if (d.length >= 10 && d.length <= 15 && String(raw).trim().startsWith('+')) return '+' + d;
  return null;
}
function fmtPhone(p) { return /^\+380\d{9}$/.test(p) ? `+38 0${p.slice(4, 6)} ${p.slice(6, 9)} ${p.slice(9, 11)} ${p.slice(11)}` : p; }
// тариф за відстанню («80 ₴ + 10 ₴/км»): ціну за адресою рахує бот, застосунок її не знає
function tariffText() {
  const r = S.menu.delivery.distance;
  return r ? `${money(r.base)} + ${money(r.per_km)} за кожен км` : '';
}
/* ── ціна доставки за адресою: рахуємо одразу тут (webapp/delivery.js) ── */
const quoteKey = () => `${S.form.zone}|${(S.form.address || '').trim()}`;
const needsQuote = () => !!(S.menu.delivery.distance && window.MGDelivery && S.form.type === 'delivery'
  && S.menu.delivery.zones.some(z => z.id === S.form.zone));
// результат для того, що зараз у формі; null — ще не рахували (або адресу чи район змінили)
const currentQuote = () => (needsQuote() && S.dq && S.dq.key === quoteKey() ? S.dq : null);
async function calcDelivery() {
  if (!needsQuote() || (S.form.address || '').trim().length < 5) return;
  const key = quoteKey();
  if (S.dq && S.dq.key === key && S.dq.status !== 'error') return;
  S.dq = { key, status: 'loading' };
  refreshForm();
  const result = await window.MGDelivery.quote(S.menu.delivery, S.form.zone, S.form.address);
  if (!S.dq || S.dq.key !== key) return;   // поки рахували, адресу змінили
  S.dq = Object.assign({ key }, result);
  haptic(result.status === 'ok' ? 'success' : 'warning');
  refreshForm();
}
const refreshForm = () => { if (S.sheet === 'cart' && S.step === 'form') syncForm(); };
function quoteBoxHTML(q) {
  if (!needsQuote() || (S.form.address || '').trim().length < 5) return '';
  if (!q) return '<button type="button" class="chip2" data-quote>📍 Порахувати доставку</button>';
  if (q.status === 'loading') return '<div class="note">⏳ Рахуємо доставку…</div>';
  if (q.status === 'ok') {
    return `<div class="note">📍 Доставка: <b>${money(q.fee)}</b> · ${String(q.km.toFixed(1)).replace('.', ',')} км від кафе<br>
      Карта знайшла: <b>${esc(q.found)}</b>. Перевірте, що це ваша вулиця.${q.approx ? '<br><i>Номера будинку на карті немає: пораховано до вулиці.</i>' : ''}</div>`;
  }
  if (q.status === 'outside') return '<div class="note">🚫 <b>За цією адресою ми не доставляємо.</b> Перевірте район і адресу або оберіть самовивіз.</div>';
  if (q.status === 'unknown') {
    return `<div class="note">📍 ${q.noHouse ? 'Не бачу номера будинку: напишіть вулицю і номер.' : 'Не вдалося точно знайти цю адресу на карті.'} Можна замовити й так: вартість доставки уточнить оператор.</div>`;
  }
  return '<div class="note">📍 Карта зараз не відповідає. Бот порахує доставку після відправки й покаже суму в чаті.</div>';
}
function formTotals() {
  const f = S.form, sub = totals().sum;
  const zone = f.type === 'delivery' ? S.menu.delivery.zones.find(z => z.id === f.zone) || null : null;
  const q = currentQuote(), status = q ? q.status : null;
  const operator = status === 'unknown';   // адресу порахувати не можна: ціну назве оператор
  let fee = f.type === 'pickup' ? 0 : (zone ? zone.fee : undefined); // undefined — район не выбран, null — цену уточнит оператор
  if (status === 'ok') fee = q.fee;
  const known = fee !== undefined && fee !== null;
  const total = sub + (known ? fee : 0);
  const later = !!(S.menu.delivery.distance && zone && !known && !operator);   // суми ще немає, але вона буде
  // бонусами можна оплатити лише частину вартості страв, не більше за баланс, і не при онлайн-оплаті
  const cap = BONUS_ON && ACC.reg && BM > 0 && f.pay !== 'online' ? Math.min(ACC.bal, Math.floor(sub * BM / 100)) : 0;
  const bonus = f.useBonus ? cap : 0;
  return { sub, zone, fee, known, later, operator, quote: q, status, total, cap, bonus, payable: total - bonus };   // payable — скільки клієнт платить грошима
}
function seg(id, items, active) {
  const i = Math.max(0, items.findIndex(x => x[0] === active));
  return `<div class="seg" id="${id}" style="--n:${items.length};--i:${i}"><i class="thumb"></i>${items.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === active ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
function formHTML() {
  const f = S.form, d = S.menu.delivery;
  const zones = d.zones.map(z => `<button type="button" class="zone" data-zone="${z.id}"><span class="rd"></span><span class="zt">${esc(z.title)}</span>
      ${d.distance ? '' : `<small>${z.fee === null ? 'ціну уточнить оператор' : '+' + money(z.fee)}</small>`}</button>`).join('');
  const payBlock = PAY.length > 1
    ? seg('segPay', PAY.map(p => [p, PAY_LABEL[p]]), f.pay)
    : `<div class="note" style="margin-top:0">${PAY_LABEL[PAY[0]]} — кур'єру або при самовивозі</div>`;
  return head('Оформлення', true) + `<div class="sh-body">
    ${seg('segType', [['delivery', '🚚 Доставка'], ['pickup', '🛍 Самовивіз']], f.type)}

    <div class="fold" id="foldDelivery"><div>
      <label class="lbl">Район</label><div class="zones" id="zones">${zones}</div><div class="ferr" data-err="zone"></div>
      <label class="lbl" for="fAddr">Адреса</label>
      <textarea id="fAddr" rows="2" maxlength="200" placeholder="Вулиця, будинок, під'їзд, поверх, квартира" autocomplete="street-address">${esc(f.address)}</textarea>
      <div class="ferr" data-err="address"></div>
      ${d.distance ? `<div id="dqBox"></div>
      <div class="hint">Спочатку вулиця й номер будинку: суму доставки порахуємо тут одразу (${tariffText()} дорогою від кафе). Лише вулиця, будинок і район передаються в карти © OpenStreetMap та OSRM.</div>` : ''}
    </div></div>
    <div class="fold" id="foldPickup"><div><div class="note">📍 Самовивіз: <b>${esc(S.menu.cafe.address)}</b></div></div></div>

    ${d.preorder ? `<label class="lbl">Коли?</label>
    ${seg('segWhen', [['now', '⚡ Якнайшвидше'], ['later', '📅 На певний час']], 'now')}
    <div class="fold closed" id="foldWhen"><div>
      <div class="chips2 days" id="dayChips"></div>
      <label class="lbl" for="fTime">Ваш час</label>
      <input id="fTime" type="time">
      <div class="hint" id="whenHint"></div>
    </div></div>
    <div class="ferr" data-err="when"></div>` : ''}

    <label class="lbl" for="fPhone">Телефон</label>
    <input id="fPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="098 123 45 67" value="${esc(f.phone)}">
    <div class="ferr" data-err="phone"></div>

    <label class="lbl" for="fComment">Коментар <small>(необов'язково)</small></label>
    <input id="fComment" type="text" maxlength="300" placeholder="Без цибулі, код домофону…" value="${esc(f.comment)}">

    <label class="lbl">Оплата</label>
    ${payBlock}
    <div class="ferr" data-err="pay"></div>
    <div class="fold" id="foldCash"><div>
      <label class="lbl">З якої суми підготувати здачу?</label>
      <div class="chips2" id="cashChips"></div>
      <input id="fCash" type="text" inputmode="numeric" placeholder="Інша сума, ₴" autocomplete="off">
      <div class="hint" id="cashHint"></div><div class="ferr" data-err="cash"></div>
    </div></div>
    <div class="fold" id="foldCard"><div><div class="note" id="cardNote"></div></div></div>
    <div class="fold" id="foldBonus"><div>
      <label class="lbl">🎁 Бонуси</label>
      <div class="chips2" id="bonusChips"></div>
      <div class="hint" id="bonusHint"></div>
    </div></div>

    <div class="sumbox" id="sumbox"></div>
    <div class="ferr" data-err="closed"></div>
    <button class="cta" id="submit" type="button"></button>
  </div>`;
}

function syncForm() {
  const f = S.form, t = formTotals(), root = $('#sheetBody');
  // переключатели
  const setSeg = (id, val, items) => { const el = $('#' + id, root); if (!el) return; const i = Math.max(0, items.indexOf(val)); el.style.setProperty('--i', i); $$('button', el).forEach(b => b.classList.toggle('on', b.dataset.v === val)); };
  setSeg('segType', f.type, ['delivery', 'pickup']);
  setSeg('segPay', f.pay, PAY);
  $('#foldDelivery').classList.toggle('closed', f.type !== 'delivery');
  $('#foldPickup').classList.toggle('closed', f.type !== 'pickup');
  $$('.zone', root).forEach(z => z.classList.toggle('on', z.dataset.zone === f.zone));
  const w = whenState();
  if ($('#segWhen', root)) syncWhen(w, root, setSeg);
  // оплата картой/онлайн недоступна, если цена доставки неизвестна
  const payBtns = $$('#segPay button', root);
  const cardOk = t.known || t.later;
  payBtns.forEach(b => { b.disabled = b.dataset.v !== 'cash' && !cardOk; });
  if (f.pay !== 'cash' && !cardOk) { f.pay = 'cash'; setSeg('segPay', 'cash', PAY); }
  $('#foldCash').classList.toggle('closed', f.pay !== 'cash');
  $('#foldCard').classList.toggle('closed', f.pay === 'cash');
  $('#cardNote').innerHTML = f.pay === 'online'
    ? '💳 Після замовлення бот надішле рахунок: оплата через Apple Pay / Google Pay.'
    : '💳 Номер картки й суму до оплати побачите в чаті одразу після замовлення.';
  // здача
  const chips = [200, 500, 1000, 2000].filter(x => x >= t.payable).slice(0, 3);
  const custom = f.cash > 0 && !chips.includes(f.cash);
  $('#cashChips').innerHTML = [`<button type="button" class="chip2${f.cash === 0 ? ' on' : ''}" data-cash="0">Без здачі</button>`]
    .concat(chips.map(c => `<button type="button" class="chip2${f.cash === c ? ' on' : ''}" data-cash="${c}">${c} ₴</button>`)).join('');
  const inp = $('#fCash'); if (document.activeElement !== inp) inp.value = custom ? String(f.cash) : '';
  $('#cashHint').innerHTML = f.cash > 0 && t.known && f.cash >= t.payable ? `Підготуємо здачу: <b>${money(f.cash - t.payable)}</b>` : (f.cash > 0 && !t.known ? 'Здачу порахуємо з урахуванням доставки' : '');
  // бонуси: списати, коли вони є; або підказка зареєструватися
  const showBonus = BONUS_ON && f.pay !== 'online';
  $('#foldBonus').classList.toggle('closed', !showBonus);
  if (showBonus) {
    const earn = Math.floor((t.sub - t.bonus) * BP / 100);
    if (ACC.reg && t.cap > 0) {
      $('#bonusChips').innerHTML = `<button type="button" class="chip2${t.bonus === 0 ? ' on' : ''}" data-bonus="0">Не списувати</button>` +
        `<button type="button" class="chip2${t.bonus > 0 ? ' on' : ''}" data-bonus="1">Списати ${t.cap} ₴</button>`;
      $('#bonusHint').innerHTML = `На рахунку <b>${ACC.bal} ₴</b>, можна оплатити до ${BM}% вартості страв. Після виконання замовлення нарахуємо ≈ <b>${earn} ₴</b>.`;
    } else if (ACC.reg) {
      $('#bonusChips').innerHTML = '';
      $('#bonusHint').innerHTML = `Бонусів на рахунку поки немає. Після виконання замовлення нарахуємо ≈ <b>${earn} ₴</b>.`;
    } else {
      $('#bonusChips').innerHTML = '';
      $('#bonusHint').innerHTML = `Зареєструйтесь і отримуйте ${BP}% бонусами: з цього замовлення було б ≈ <b>${earn} ₴</b>. <a href="#" data-acct>Зареєструватися</a>`;
    }
  }
  // итоги
  const feeText = f.type === 'pickup' ? 'без доставки' : (t.zone ? (t.status === 'outside' ? 'не доставляємо' : t.status === 'loading' ? 'рахуємо…' : t.later ? 'за адресою' : (t.operator || t.fee === null ? 'уточнить оператор' : money(t.fee))) : '— оберіть район');
  const box = $('#dqBox');
  if (box) { const html = quoteBoxHTML(t.quote); if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; } }
  $('#sumbox').innerHTML = `<div class="sr"><span>Страви</span><b>${money(t.sub)}</b></div>
    <div class="sr"><span>Доставка</span><b>${feeText}</b></div>
    ${t.bonus ? `<div class="sr"><span>🎁 Бонусами</span><b>−${money(t.bonus)}</b></div>` : ''}
    <div class="sr t"><span>До сплати</span><span>${money(t.payable)}${t.known ? '' : ' + доставка'}</span></div>`;
  const btn = $('#submit');
  btn.disabled = !w.can || !totals().n;
  const label = t.status === 'loading' ? 'Рахуємо доставку…' : t.status === 'error' ? 'Далі: ціна доставки' : 'Оформити замовлення';
  const action = w.later && t.status !== 'loading' && t.status !== 'error' ? 'Передзамовити' : label;
  btn.textContent = w.can ? `${action} · ${money(t.payable)}${t.known ? '' : ' + доставка'}` : 'Зараз зачинено';
  if (S.tried) showErrs(validate());
}
function setTime(value) {
  const w = whenState();
  if (!w.day) return;
  S.form.later = true; S.form.day = w.day.date; S.form.time = value; syncForm();
}
function syncWhen(w, root, setSeg) {
  setSeg('segWhen', w.later ? 'later' : 'now', ['now', 'later']);
  $$('#segWhen button', root).forEach(b => { b.disabled = b.dataset.v === 'now' ? !w.open : !w.days.length; });
  $('#foldWhen').classList.toggle('closed', !w.later);
  const chips = w.later ? w.days.map(d => `<button type="button" class="chip2${d.date === w.day.date ? ' on' : ''}" data-day="${d.date}">${d.label}</button>`).join('') : '';
  const box = $('#dayChips'); if (box.dataset.html !== chips) { box.dataset.html = chips; box.innerHTML = chips; }
  const inp = $('#fTime');
  if (w.later) { inp.min = clock(w.day.from); inp.max = clock(w.day.to); }
  if (document.activeElement !== inp) inp.value = S.form.time;   // поки клієнт вводить, поле не чіпаємо
  inp.classList.toggle('invalid', w.later && w.wrong);
  $('#whenHint').innerHTML = !w.later ? ''
    : w.time ? `Замовлення на <b>${w.day.label.toLowerCase()} о ${w.time}</b> (за київським часом).`
    : w.wrong ? `⚠️ На цей час не встигнемо або ми зачинені. Можна <b>${w.range}</b>.`
    : `Поставте будь-який зручний час <b>${w.range}</b>.`;
}
function validate() {
  const f = S.form, t = formTotals(), e = {};
  if (f.type === 'delivery') {
    if (!f.zone) e.zone = 'Оберіть район доставки';
    if ((f.address || '').trim().length < 5) e.address = 'Вкажіть вулицю і номер будинку';
  }
  if (!normPhone(f.phone || '')) e.phone = 'Введіть номер, наприклад 098 123 45 67';
  if (t.status === 'outside') e.address = 'За цією адресою ми не доставляємо';
  if (f.pay !== 'cash' && !t.known && !t.later) e.pay = f.zone ? 'Для цього району доступна лише оплата готівкою' : 'Спочатку оберіть район доставки';
  if (f.pay === 'cash' && f.cash > 0) {
    if (f.cash > 50000) e.cash = 'Занадто велика сума';
    else if (f.cash < t.payable) e.cash = `Сума менша за замовлення (${money(t.payable)})`;
  }
  const w = whenState();
  if (w.later && !w.time) e.when = w.wrong ? `Оберіть час ${w.range}` : 'Вкажіть час';
  if (!w.can) e.closed = `Замовлення приймаємо щодня ${hh(S.menu.delivery.order_hours[0])}–${hh(S.menu.delivery.order_hours[1])}`;
  return e;
}
function showErrs(errs) {
  $$('[data-err]').forEach(el => { el.textContent = errs[el.dataset.err] || ''; });
  const map = { zone: '#zones', address: '#fAddr', when: '#fTime', phone: '#fPhone', cash: '#fCash' };
  Object.entries(map).forEach(([k, sel]) => { const el = $(sel); if (el) el.classList.toggle('invalid', !!errs[k]); });
}
function saveForm() { const { cash, useBonus, later, day, time, ...rest } = S.form; store.set('form', rest); }
function seenFee() {
  const q = currentQuote();
  if (!q) return undefined;
  return q.status === 'ok' ? q.fee : (q.status === 'unknown' ? 'operator' : undefined);
}
function buildPayload() {
  const f = S.form, phone = normPhone(f.phone), bonus = formTotals().bonus, w = whenState();
  return {
    v: 1, mv: S.menu.version || '',
    items: Object.entries(S.cart).filter(([k]) => itemOf(k)).map(([k, q]) => {
      const p = parseKey(k);   // зміни складу — лише id інгредієнтів; ціни добавок бот рахує сам
      return p.r.length || p.a.length ? [p.id, q, { r: p.r, a: p.a }] : [p.id, q];
    }),
    type: f.type, zone: f.type === 'delivery' ? f.zone : null,
    address: f.type === 'delivery' ? f.address.trim() : '',
    phone, comment: (f.comment || '').trim(),
    pay: f.pay, cash: f.pay === 'cash' && f.cash > 0 ? f.cash : null,
    seen: seenFee(),   // яку доставку показав застосунок: бот порівняє зі своєю
    when: w.later && w.time ? `${w.day.date} ${w.time}` : undefined,   // передзамовлення (київський час); бот перевірить
    bonus: bonus > 0 ? bonus : undefined,   // скільки бонусів списати; бот сам перевірить баланс і правила
  };
}
function submit() {
  S.tried = true;
  if (needsQuote() && (S.form.address || '').trim().length >= 5) {
    const q = currentQuote();
    if (!q || q.status === 'loading') {
      calcDelivery();
      toast('Рахуємо доставку: перевірте суму й натисніть ще раз');
      const box = $('#dqBox'); if (box) box.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
  }
  const errs = validate();
  if (Object.keys(errs).length) {
    showErrs(errs); haptic('warning');
    const btn = $('#submit'); btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
    const first = ['zone', 'address', 'when', 'phone', 'pay', 'cash'].find(k => errs[k]);
    const target = first && $(`[data-err="${first}"]`);
    if (target) target.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    return;
  }
  const json = JSON.stringify(buildPayload());
  if (new TextEncoder().encode(json).length > 3800) { toast('Замовлення завелике: приберіть кілька позицій або скоротіть коментар'); return; }
  haptic('success');
  const done = $('#done'), confirmInChat = formTotals().later;   // true лише коли застосунок не зміг показати суму
  $('b', done).textContent = confirmInChat ? 'Рахуємо доставку…' : 'Відправляємо замовлення…';
  $('span', done).textContent = confirmInChat ? 'Підтвердіть замовлення в чаті з ботом' : 'Ще мить — і воно у боті';
  done.classList.add('show');
  setTimeout(() => {
    if (inTG) {
      try {
        tg.sendData(json);
        // Telegram закрывает приложение сразу после sendData. Если окно живо через несколько секунд — отправка не прошла,
        // и мы честно говорим об этом, а не показываем «успех».
        setTimeout(() => {
          done.classList.remove('show');
          toast('Не вдалося відправити замовлення. Закрийте меню і відкрийте його кнопкою «Меню» внизу чату.');
        }, 6000);
      } catch (e) { done.classList.remove('show'); toast('Не вдалося відправити. Спробуйте ще раз'); }
    } else {
      console.info('[перегляд у браузері] замовлення:', JSON.parse(json));
      done.classList.remove('show');
      toast('Перегляд у браузері: у Telegram замовлення піде боту ✅' + (tg ? ` [${tg.platform}]` : ''));
    }
  }, reduce ? 50 : 1200);
}

/* ───────── обработчики ───────── */
function bindGlobal() {
  // загрузка картинок (событие не всплывает — слушаем в фазе захвата)
  const img = e => {
    const t = e.target; if (!t || t.tagName !== 'IMG') return;
    t.classList.add(e.type === 'load' ? 'ok' : 'bad');
    if (t.parentElement) t.parentElement.classList.add('ld');
  };
  document.addEventListener('load', img, true); document.addEventListener('error', img, true);

  document.addEventListener('click', e => {
    const el = e.target;
    const qb = el.closest('.qb');
    if (qb) { change(qb.closest('.qty').dataset.id, Number(qb.dataset.d), qb); return; }
    const add = el.closest('[data-addone]'); if (add) { change(add.dataset.addone, 1, add); return; }
    const part = el.closest('[data-part]'); if (part) { toggleOpt('r', part.dataset.part); return; }
    const extra = el.closest('[data-extra]'); if (extra) { toggleOpt('a', extra.dataset.extra); return; }
    const op = el.closest('[data-open]'); if (op) { openDish(op.dataset.open); return; }
    const pill = el.closest('.pill');
    if (pill) { showPage(pill.dataset.cat); toPageStart(); haptic('light'); return; }
    if (el.closest('[data-close]') || el.id === 'overlay') { closeSheet(); return; }
    if (el.closest('[data-back]')) { goStep('cart', -1); return; }
    if (el.closest('[data-next]')) { goStep('form', 1); return; }
    if (el.closest('#cartbar')) { S.step = 'cart'; openSheet('cart'); haptic('light'); return; }
    if (el.closest('#infoBtn') || el.closest('[data-info]')) { openSheet('info'); haptic('light'); return; }
    if (el.closest('#acctBtn') || el.closest('[data-acct]')) { e.preventDefault(); openSheet('acct'); haptic('light'); return; }
    if (el.closest('[data-acct-register]')) { sendAction('register'); return; }
    if (el.closest('[data-acct-delete]')) { sendAction('delete_account'); return; }
    const bn = el.closest('[data-bonus]'); if (bn) { S.form.useBonus = bn.dataset.bonus === '1'; haptic('light'); syncForm(); return; }
    const ext = el.closest('a[data-ext]'); if (ext) { e.preventDefault(); openLink(ext.href); return; }
    if (el.closest('#searchBtn')) { toggleSearch(); return; }
    if (el.closest('#submit')) { submit(); return; }
    const sg = el.closest('.seg button');
    if (sg && !sg.disabled) {
      const id = sg.parentElement.id;
      if (id === 'segType') S.form.type = sg.dataset.v;
      else if (id === 'segWhen') S.form.later = sg.dataset.v === 'later';
      else if (id === 'segPay') { S.form.pay = sg.dataset.v; if (S.form.pay !== 'cash') S.form.cash = 0; }
      haptic('light'); saveForm(); syncForm(); return;
    }
    if (el.closest('[data-quote]')) { haptic('light'); calcDelivery(); return; }
    const zone = el.closest('[data-zone]'); if (zone) { S.form.zone = zone.dataset.zone; haptic('light'); saveForm(); syncForm(); calcDelivery(); return; }
    const dayBtn = el.closest('[data-day]'); if (dayBtn) { S.form.day = dayBtn.dataset.day; haptic('light'); syncForm(); return; }
    const cash = el.closest('[data-cash]'); if (cash) { S.form.cash = Number(cash.dataset.cash); haptic('light'); syncForm(); return; }
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'fAddr') S.form.address = t.value;
    else if (t.id === 'fPhone') S.form.phone = t.value;
    else if (t.id === 'fComment') S.form.comment = t.value;
    else if (t.id === 'fCash') S.form.cash = Math.min(Number(t.value.replace(/\D/g, '')) || 0, 999999);
    else if (t.id === 'q') { filter(t.value); return; }
    else if (t.id === 'fTime') { setTime(t.value); return; }
    else return;
    saveForm(); syncForm();
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'fAddr') calcDelivery();
    if (e.target.id === 'fTime') setTime(e.target.value);
  });
  document.addEventListener('focusout', e => {
    if (e.target.id === 'fPhone') { const p = normPhone(e.target.value); if (p) { e.target.value = fmtPhone(p); S.form.phone = e.target.value; saveForm(); } }
  });
  document.addEventListener('focusin', e => {
    if (e.target.matches && e.target.matches('#sheet input, #sheet textarea')) setTimeout(() => { try { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { /* ignore */ } }, 280);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => $('#cats').classList.toggle('stuck', !en.isIntersecting && en.boundingClientRect.top < 0)).observe($('#sentinel'));
  }

  // свайп вниз закрывает шторку
  const sheet = $('#sheet'); let y0 = null, dy = 0;
  sheet.addEventListener('pointerdown', e => {
    if (!S.sheet || e.target.closest('button, input, textarea, a')) return;
    if (!e.target.closest('#grab, .sh-head')) return;
    y0 = e.clientY; dy = 0; sheet.classList.add('dragging');
    try { sheet.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  sheet.addEventListener('pointermove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; $('#overlay').style.opacity = String(1 - Math.min(1, dy / 420));
  });
  const end = () => {
    if (y0 == null) return;
    y0 = null; sheet.classList.remove('dragging'); sheet.style.transform = ''; $('#overlay').style.opacity = '';
    if (dy > 110) closeSheet();
  };
  sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
}

function toggleSearch() {
  const box = $('#search'), open = !box.classList.contains('open');
  box.classList.toggle('open', open); $('#searchBtn').classList.toggle('on', open);
  if (open) setTimeout(() => $('#q').focus(), 200); else { $('#q').value = ''; filter(''); }
}
function filter(raw) {
  const q = raw.trim().toLowerCase(); let any = false;
  $$('.sec').forEach(sec => {
    let vis = 0;
    $$('.card', sec).forEach(c => {
      const it = S.menu.items[c.dataset.id];
      const hit = !q || (it.name + ' ' + it.description).toLowerCase().includes(q);
      c.hidden = !hit;
      if (hit) { vis++; if (q) c.classList.add('in'); }
    });
    sec.hidden = vis === 0 || (!q && sec.dataset.cat !== S.cat); if (!sec.hidden) any = true;
    const cnt = $('small', sec); if (cnt) cnt.textContent = `${vis} ${plural(vis, ['страва', 'страви', 'страв'])}`;
  });
  markTab(!!q);
  $('#empty').hidden = any;
}

function spawnEmbers() {
  if (reduce) return;
  const box = $('#embers'); let html = '';
  for (let i = 0; i < 16; i++) {
    const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
    html += `<i style="--x:${r(2, 98)}%;--s:${r(3, 7)}px;--t:${r(9, 19)}s;--d:-${r(0, 18)}s;--dx:${r(-50, 50)}px"></i>`;
  }
  box.innerHTML = html;
}

/* ───────── запуск ───────── */
async function init() {
  applyTheme(); initTelegram(); spawnEmbers(); bindGlobal();
  try {
    S.menu = await loadMenu();
  } catch (e) {
    $('#menu').innerHTML = `<div class="err-box">😕<b>Не вдалося завантажити меню</b><p>Перевірте інтернет і спробуйте ще раз.</p><button class="cta" onclick="location.reload()">Оновити</button></div>`;
    return;
  }
  if (!S.menu.delivery.zones.some(z => z.id === S.form.zone)) S.form.zone = null;
  pruneCart(); renderChips(); renderMenu(); renderFoot();
  const first = S.menu.categories[0]; if (first) showPage(first.id);
  updateBar(false);
  if (Q.get('view') === 'cart') { S.step = 'cart'; openSheet('cart'); }
  $('#acctBtn').hidden = !BONUS_ON;   // кнопка кабінету є лише коли діє бонусна програма
  if (Q.get('view') === 'info') openSheet('info');   // служебный параметр: открыть «Доставка й оплата» (для проверки вида)
  if (Q.get('view') === 'acct' && BONUS_ON) openSheet('acct');   // и кабінет
  if (justOrdered) setTimeout(() => toast(`✅ Замовлення №${justOrdered} надіслано. Стежте за статусом у чаті`), 500);
}
init();
})();
