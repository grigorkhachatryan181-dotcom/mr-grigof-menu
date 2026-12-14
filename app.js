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

/* ───────── мови: українська (типова) й англійська ─────────
   Усі написи застосунку — тут (tests/test_client_lang.py перевіряє, що кожен ключ є обома мовами).
   Назви страв, склад, розділи й райони — у menu_en.json (scripts/build_webapp.py робить його з bot/menu_en.json). */
const I18N = /*I18N-BEGIN*/{
 "uk": {
  "doc_title": "Mr.Grigof — меню",
  "subtitle": "Піца · Шаурма · Шашлик · Одеса",
  "lang_label": "Мова",
  "acct_aria": "Мій кабінет",
  "info_title": "Доставка й оплата",
  "search_aria": "Пошук страв",
  "search_ph": "Знайти страву…",
  "cats_aria": "Категорії",
  "not_found": "Нічого не знайшли. Спробуйте інше слово.",
  "cart_aria": "Відкрити кошик",
  "cart_bar": "Мій кошик",
  "sending": "Відправляємо замовлення…",
  "sending_sub": "Ще мить — і воно у боті",
  "pay_cash": "💵 Готівка",
  "pay_card": "💳 Переказ на картку",
  "pay_online": "💳 Онлайн",
  "mods_without": "без: {list}",
  "mods_add": "додати: {list}",
  "weekdays": "нд,пн,вт,ср,чт,пт,сб",
  "today": "Сьогодні",
  "tomorrow": "Завтра",
  "today_in": "сьогодні",
  "tomorrow_in": "завтра",
  "from_to": "з {from} до {to}",
  "less": "Менше",
  "more": "Додати",
  "tune": "✎ Склад",
  "details_aria": "{name} — докладніше",
  "open_until": "Приймаємо до {time}",
  "closed_preorder": "Зачинено · можна передзамовити",
  "closed_until": "Не працюємо · відкриємося о {time}",
  "tab_burgers": "Бургери",
  "tab_salads": "Салати",
  "dish_forms": "страва,страви,страв",
  "foot_delivery": "🛵 Доставка: {hours}",
  "info_button": "ℹ️ Доставка й оплата",
  "max_qty": "Максимум {n} шт.",
  "back": "Назад",
  "close": "Закрити",
  "composition": "Склад",
  "tap_to_remove": "натисніть, щоб прибрати",
  "extras": "Додати",
  "done_in_cart": "Готово · у кошику {n} шт. = {sum}",
  "add_to_cart": "Додати до кошика · {sum}",
  "fee": "Вартість",
  "distance_rule": "Відстань рахуємо дорогою від кафе, кожен розпочатий кілометр.",
  "only_areas": "🗺 Доставляємо лише: {areas}.",
  "maps_credit": "Карти © OpenStreetMap, маршрут OSRM.",
  "zone_operator": "ціну уточнить оператор",
  "info_cash": "💵 Готівка — кур'єру або при самовивозі (вкажіть, з якої суми підготувати здачу)",
  "info_card": "💳 Переказ на картку — номер картки й суму побачите в чаті одразу після замовлення",
  "info_online": "💳 Онлайн (Apple Pay / Google Pay) — бот надішле рахунок",
  "hours_head": "⏰ Години",
  "we_take_orders": "Приймаємо замовлення",
  "daily": "щодня {from}–{to}",
  "delivery": "Доставка",
  "preorder_info": "📅 Можна замовити на певний день і час, до {n} днів наперед.",
  "delivery_head": "🛵 Доставка",
  "time": "Час",
  "thermal": "🧳 Привозимо в термосумках",
  "pickup_head": "🛍 Самовивіз",
  "payment_head": "💳 Оплата",
  "contacts_head": "📞 Контакти",
  "got_it": "Зрозуміло",
  "action_stuck": "Не вдалося. Закрийте меню і відкрийте його кнопкою «Меню» внизу чату.",
  "send_error": "Не вдалося відправити. Спробуйте ще раз",
  "preview_action": "Перегляд у браузері: у Telegram бот продовжить у чаті ✅",
  "my_account": "Мій кабінет",
  "hello_name": "Привіт, {name}!",
  "registered": "Ви зареєстровані.",
  "delete_account": "Видалити акаунт",
  "account": "Акаунт",
  "why_head": "👤 Навіщо акаунт",
  "why_text": "Адресу доставки можна зберегти: вона сама підставлятиметься в замовленнях.",
  "signup_head": "📝 Як зареєструватися",
  "signup_how": "Це займе хвилину: натисніть кнопку, поділіться номером Telegram (одним дотиком), напишіть ім'я, прізвище й пошту та, якщо хочете, адресу доставки.",
  "signup_consent": "Номер, ім'я, прізвище, пошту та (якщо вкажете) адресу доставки ми зберігаємо для замовлень і сповіщень про них. Після видалення акаунта ці дані зберігаються, щоб відновити їх, коли ви повернетесь; стерти назавжди можна на ваше прохання.",
  "name_head": "Ім'я та прізвище",
  "first_name": "Ім'я",
  "last_name": "Прізвище",
  "last_name_missing": "Прізвища ще немає: допишіть його й збережіть.",
  "save_name": "Зберегти ім'я",
  "my_address": "🏠 Моя адреса",
  "my_address_saved": "Ця адреса сама підставляється в замовленнях.",
  "my_address_none": "Збережіть адресу, і вона сама підставлятиметься в замовленнях.",
  "save_address": "Зберегти адресу",
  "delete_address": "Видалити адресу",
  "confirm_delete_address": "Видалити збережену адресу?",
  "saved_address_used": "✅ Це ваша збережена адреса.",
  "save_as_mine": "Зберегти як мою адресу",
  "err_names": "Ім'я та прізвище: від 2 до 60 символів кожне.",
  "signup": "Зареєструватися",
  "not_now": "Пізніше",
  "cart_title": "Кошик",
  "cart_empty": "Кошик порожній",
  "cart_empty_text": "Додайте щось смачненьке з меню 😋",
  "to_menu": "До меню",
  "each": "{sum} / шт.",
  "your_cart": "🛒 Ваш кошик",
  "total": "Разом",
  "delivery_next_step": "Доставку врахуємо на наступному кроці",
  "closed_can_preorder": "🌙 Зараз зачинено, але можна оформити передзамовлення на зручний час.",
  "closed_keep_cart": "🌙 Зараз не працюємо. Кошик збережемо — оформити замовлення можна щодня {from}–{to}.",
  "checkout": "Оформити замовлення",
  "preorder": "Передзамовити",
  "tariff": "{base} + {perKm} за кожен км",
  "quote_button": "📍 Порахувати доставку",
  "quote_loading": "⏳ Рахуємо доставку…",
  "quote_ok": "📍 Доставка: <b>{fee}</b> · {km} км від кафе<br>Карта знайшла: <b>{found}</b>. Перевірте, що це ваша вулиця.",
  "quote_approx": "<br><i>Номера будинку на карті немає: пораховано до вулиці.</i>",
  "decimal": ",",
  "quote_outside": "🚫 <b>За цією адресою ми не доставляємо.</b> Перевірте район і адресу або оберіть самовивіз.",
  "quote_no_house": "📍 Не бачу номера будинку: напишіть вулицю і номер. Можна замовити й так: вартість доставки уточнить оператор.",
  "quote_unknown": "📍 Не вдалося точно знайти цю адресу на карті. Можна замовити й так: вартість доставки уточнить оператор.",
  "quote_error": "📍 Карта зараз не відповідає. Бот порахує доставку після відправки й покаже суму в чаті.",
  "pay_on_receipt": "{method} — кур'єру або при самовивозі",
  "form_title": "Оформлення",
  "seg_delivery": "🚚 Доставка",
  "seg_pickup": "🛍 Самовивіз",
  "area": "Район",
  "address": "Адреса",
  "address_ph": "Лише вулиця й номер будинку",
  "entrance": "Парадна",
  "floor": "Поверх",
  "apartment": "Квартира",
  "parts_hint": "Необов'язково: у приватному будинку цього немає.",
  "address_hint": "Спочатку вулиця й номер будинку: суму доставки порахуємо тут одразу ({tariff} дорогою від кафе). Лише вулиця, будинок і район передаються в карти © OpenStreetMap та OSRM.",
  "pickup_note": "📍 Самовивіз: <b>{address}</b>",
  "when_label": "Коли?",
  "asap": "⚡ Якнайшвидше",
  "at_time": "📅 На певний час",
  "your_time": "Ваш час",
  "phone": "Телефон",
  "comment": "Коментар",
  "optional": "(необов'язково)",
  "comment_ph": "Без цибулі, код домофону…",
  "payment": "Оплата",
  "change_question": "З якої суми підготувати здачу?",
  "other_sum": "Інша сума, ₴",
  "online_note": "💳 Після замовлення бот надішле рахунок: оплата через Apple Pay / Google Pay.",
  "card_note": "💳 Номер картки й суму до оплати побачите в чаті одразу після замовлення.",
  "no_change": "Без здачі",
  "change_ready": "Підготуємо здачу: <b>{sum}</b>",
  "change_later": "Здачу порахуємо з урахуванням доставки",
  "fee_pickup": "без доставки",
  "fee_outside": "не доставляємо",
  "fee_loading": "рахуємо…",
  "fee_by_address": "за адресою",
  "fee_operator": "уточнить оператор",
  "fee_no_area": "— оберіть район",
  "food": "Страви",
  "to_pay": "До сплати",
  "plus_delivery": " + доставка",
  "calculating": "Рахуємо доставку…",
  "next_delivery_price": "Далі: ціна доставки",
  "closed_now": "Зараз не працюємо",
  "when_chosen": "Замовлення на <b>{day} о {time}</b> (за київським часом).",
  "when_wrong": "⚠️ На цей час не встигнемо або ми зачинені. Можна <b>{range}</b>.",
  "when_pick": "Поставте будь-який зручний час <b>{range}</b>.",
  "err_zone": "Оберіть район доставки",
  "err_address": "Вкажіть вулицю і номер будинку",
  "err_phone": "Введіть номер, наприклад 098 123 45 67",
  "err_outside": "За цією адресою ми не доставляємо",
  "err_cash_only": "Для цього району доступна лише оплата готівкою",
  "err_zone_first": "Спочатку оберіть район доставки",
  "err_cash_big": "Занадто велика сума",
  "err_cash_small": "Сума менша за замовлення ({sum})",
  "err_when_range": "Оберіть час {range}",
  "err_when": "Вкажіть час",
  "err_closed": "Замовлення приймаємо щодня {from}–{to}",
  "check_again": "Рахуємо доставку: перевірте суму й натисніть ще раз",
  "too_big": "Замовлення завелике: приберіть кілька позицій або скоротіть коментар",
  "confirm_in_chat": "Підтвердіть замовлення в чаті з ботом",
  "order_stuck": "Не вдалося відправити замовлення. Закрийте меню і відкрийте його кнопкою «Меню» внизу чату.",
  "preview_order": "Перегляд у браузері: у Telegram замовлення піде боту ✅",
  "load_failed": "Не вдалося завантажити меню",
  "check_net": "Перевірте інтернет і спробуйте ще раз.",
  "reload": "Оновити",
  "order_sent": "✅ Замовлення №{n} надіслано. Стежте за статусом у чаті",
  "tab_promos": "Акції",
  "promos_title": "Акції",
  "promos_none": "Сьогодні акцій немає. Загляньте завтра 🙂",
  "promo_only_today": "Тільки сьогодні, {date}",
  "promo_from": "від",
  "promo_for_two": "за 2 шт.",
  "promo_for_one": "за 1 шт.",
  "promo_choose": "Обрати",
  "promos_rule": "Знижка рахується від ціни страви без добавок і не зменшує доставку. На один розділ діє одна акція, найвигідніша для вас.",
  "promo_note_second": "Знижку отримує кожна друга позиція: у парі — дешевша.",
  "promo_note_percent": "Знижка на кожну позицію.",
  "promo_flag": "🔥 Сьогодні: <b>{title}</b>",
  "promo_discount": "🔥 Знижка за акцією",
  "promo_second_pizza": "Друга піца −{percent}%",
  "promo_second_shaurma": "Друга шаурма −{percent}%",
  "promo_second_shashlik": "Другий шашлик −{percent}%",
  "promo_second_burgers": "Другий бургер −{percent}%",
  "promo_second_hotdogs": "Другий хот-дог −{percent}%",
  "promo_second_khachapuri": "Другий хачапурі −{percent}%",
  "promo_second_drinks": "Другий напій −{percent}%",
  "promo_second": "{category}: друга позиція −{percent}%",
  "promo_second_all": "Друга позиція в меню −{percent}%",
  "promo_percent": "{category} −{percent}%",
  "promo_fixed": "{name} — {price} ₴",
  "promo_note_fixed": "Лише ця страва за акційною ціною. На інші страви акція не діє.",
  "promo_fixed_card": "Сьогодні {name}: {price} ₴ замість {old} ₴",
  "promo_percent_all": "Усе меню −{percent}%"
 },
 "en": {
  "doc_title": "Mr.Grigof — menu",
  "subtitle": "Pizza · Shawarma · Shashlik · Odesa",
  "lang_label": "Language",
  "acct_aria": "My account",
  "info_title": "Delivery & payment",
  "search_aria": "Search dishes",
  "search_ph": "Find a dish…",
  "cats_aria": "Categories",
  "not_found": "Nothing found. Try another word.",
  "cart_aria": "Open cart",
  "cart_bar": "My cart",
  "sending": "Sending your order…",
  "sending_sub": "One moment and the bot will have it",
  "pay_cash": "💵 Cash",
  "pay_card": "💳 Card transfer",
  "pay_online": "💳 Online",
  "mods_without": "without: {list}",
  "mods_add": "add: {list}",
  "weekdays": "Sun,Mon,Tue,Wed,Thu,Fri,Sat",
  "today": "Today",
  "tomorrow": "Tomorrow",
  "today_in": "today",
  "tomorrow_in": "tomorrow",
  "from_to": "from {from} to {to}",
  "less": "Fewer",
  "more": "Add",
  "tune": "✎ Edit",
  "details_aria": "{name} — details",
  "open_until": "Open for orders until {time}",
  "closed_preorder": "Closed · pre-orders welcome",
  "closed_until": "Closed · opens at {time}",
  "tab_burgers": "Burgers",
  "tab_salads": "Salads",
  "dish_forms": "dish,dishes",
  "foot_delivery": "🛵 Delivery: {hours}",
  "info_button": "ℹ️ Delivery & payment",
  "max_qty": "Maximum {n} pcs",
  "back": "Back",
  "close": "Close",
  "composition": "Ingredients",
  "tap_to_remove": "tap to remove",
  "extras": "Extras",
  "done_in_cart": "Done · {n} pcs in cart = {sum}",
  "add_to_cart": "Add to cart · {sum}",
  "fee": "Fee",
  "distance_rule": "Distance is measured by road from the cafe; every started kilometer counts.",
  "only_areas": "🗺 We deliver only to: {areas}.",
  "maps_credit": "Maps © OpenStreetMap, routing by OSRM.",
  "zone_operator": "operator confirms the fee",
  "info_cash": "💵 Cash: to the courier or on pickup (tell us which amount to prepare change for)",
  "info_card": "💳 Card transfer: you will see the card number and amount in the chat right after ordering",
  "info_online": "💳 Online (Apple Pay / Google Pay): the bot will send an invoice",
  "hours_head": "⏰ Hours",
  "we_take_orders": "We take orders",
  "daily": "daily {from}–{to}",
  "delivery": "Delivery",
  "preorder_info": "📅 You can order for a set day and time, up to {n} days ahead.",
  "delivery_head": "🛵 Delivery",
  "time": "Time",
  "thermal": "🧳 Delivered in thermal bags",
  "pickup_head": "🛍 Pickup",
  "payment_head": "💳 Payment",
  "contacts_head": "📞 Contacts",
  "got_it": "Got it",
  "action_stuck": "That didn't work. Close the app and open it again with the “Menu” button at the bottom of the chat.",
  "send_error": "Couldn't send. Please try again",
  "preview_action": "Browser preview: in Telegram the bot would continue in the chat ✅",
  "my_account": "My account",
  "hello_name": "Hi, {name}!",
  "registered": "You are signed up.",
  "delete_account": "Delete account",
  "account": "Account",
  "why_head": "👤 Why sign up",
  "why_text": "You can save your delivery address: it will be filled in for your orders.",
  "signup_head": "📝 How to sign up",
  "signup_how": "It takes a minute: tap the button, share your Telegram number (one tap), then type your first and last name, email and, if you like, your delivery address.",
  "signup_consent": "We store your number, first and last name, email and, if you give it, your delivery address for your orders and notifications about them. If you delete the account, this data is kept so we can restore it when you come back; you can ask us to erase it permanently.",
  "name_head": "Your name",
  "first_name": "First name",
  "last_name": "Last name",
  "last_name_missing": "Your last name is missing: add it and save.",
  "save_name": "Save name",
  "my_address": "🏠 My address",
  "my_address_saved": "This address is filled in for your orders.",
  "my_address_none": "Save your address and it will be filled in for your orders.",
  "save_address": "Save address",
  "delete_address": "Delete address",
  "confirm_delete_address": "Delete the saved address?",
  "saved_address_used": "✅ This is your saved address.",
  "save_as_mine": "Save as my address",
  "err_names": "First and last name: 2 to 60 characters each.",
  "signup": "Sign up",
  "not_now": "Later",
  "cart_title": "Cart",
  "cart_empty": "Your cart is empty",
  "cart_empty_text": "Add something tasty from the menu 😋",
  "to_menu": "To the menu",
  "each": "{sum} each",
  "your_cart": "🛒 Your cart",
  "total": "Total",
  "delivery_next_step": "Delivery is added at the next step",
  "closed_can_preorder": "🌙 We are closed now, but you can pre-order for a time that suits you.",
  "closed_keep_cart": "🌙 We are closed now. We'll keep your cart: you can order daily {from}–{to}.",
  "checkout": "Place order",
  "preorder": "Pre-order",
  "tariff": "{base} + {perKm} per km",
  "quote_button": "📍 Calculate delivery",
  "quote_loading": "⏳ Calculating delivery…",
  "quote_ok": "📍 Delivery: <b>{fee}</b> · {km} km from the cafe<br>The map found: <b>{found}</b>. Please check that it is your street.",
  "quote_approx": "<br><i>The map has no house number: measured to the street.</i>",
  "decimal": ".",
  "quote_outside": "🚫 <b>We don't deliver to this address.</b> Check the area and address, or choose pickup.",
  "quote_no_house": "📍 There's no house number: type the street and number. You can still order: the operator will confirm the delivery fee.",
  "quote_unknown": "📍 We couldn't find this exact address on the map. You can still order: the operator will confirm the delivery fee.",
  "quote_error": "📍 The map isn't responding right now. The bot will calculate delivery after you send the order and show the amount in the chat.",
  "pay_on_receipt": "{method} to the courier or on pickup",
  "form_title": "Checkout",
  "seg_delivery": "🚚 Delivery",
  "seg_pickup": "🛍 Pickup",
  "area": "Area",
  "address": "Address",
  "address_ph": "Street and building number only",
  "entrance": "Entrance",
  "floor": "Floor",
  "apartment": "Apartment",
  "parts_hint": "Optional: private houses have none of these.",
  "address_hint": "Start with the street and building number: we calculate the delivery fee right here ({tariff} by road from the cafe). Only the street, building and area are sent to the © OpenStreetMap and OSRM map services.",
  "pickup_note": "📍 Pickup: <b>{address}</b>",
  "when_label": "When?",
  "asap": "⚡ As soon as possible",
  "at_time": "📅 For a set time",
  "your_time": "Your time",
  "phone": "Phone",
  "comment": "Comment",
  "optional": "(optional)",
  "comment_ph": "No onion, door code…",
  "payment": "Payment",
  "change_question": "Which amount should we prepare change for?",
  "other_sum": "Other amount, ₴",
  "online_note": "💳 After you order, the bot will send an invoice: pay with Apple Pay / Google Pay.",
  "card_note": "💳 You will see the card number and the amount to pay in the chat right after ordering.",
  "no_change": "No change needed",
  "change_ready": "We will prepare change: <b>{sum}</b>",
  "change_later": "Change will be calculated including delivery",
  "fee_pickup": "no delivery",
  "fee_outside": "we don't deliver",
  "fee_loading": "calculating…",
  "fee_by_address": "by address",
  "fee_operator": "operator will confirm",
  "fee_no_area": "— choose an area",
  "food": "Food",
  "to_pay": "To pay",
  "plus_delivery": " + delivery",
  "calculating": "Calculating delivery…",
  "next_delivery_price": "Next: delivery fee",
  "closed_now": "Closed now",
  "when_chosen": "Order for <b>{day} at {time}</b> (Kyiv time).",
  "when_wrong": "⚠️ We can't make it by then, or we are closed. You can choose <b>{range}</b>.",
  "when_pick": "Set any time that suits you <b>{range}</b>.",
  "err_zone": "Choose a delivery area",
  "err_address": "Enter the street and building number",
  "err_phone": "Enter a number, for example 098 123 45 67",
  "err_outside": "We don't deliver to this address",
  "err_cash_only": "Only cash is available for this area",
  "err_zone_first": "Choose a delivery area first",
  "err_cash_big": "The amount is too large",
  "err_cash_small": "The amount is less than the order ({sum})",
  "err_when_range": "Choose a time {range}",
  "err_when": "Enter a time",
  "err_closed": "We take orders daily {from}–{to}",
  "check_again": "Calculating delivery: check the total and tap again",
  "too_big": "The order is too large: remove a few items or shorten the comment",
  "confirm_in_chat": "Confirm your order in the chat with the bot",
  "order_stuck": "Couldn't send the order. Close the app and open it again with the “Menu” button at the bottom of the chat.",
  "preview_order": "Browser preview: in Telegram the order would go to the bot ✅",
  "load_failed": "Couldn't load the menu",
  "check_net": "Check your connection and try again.",
  "reload": "Reload",
  "order_sent": "✅ Order #{n} sent. Follow its status in the chat",
  "tab_promos": "Offers",
  "promos_title": "Special offers",
  "promos_none": "No offers today. Check back tomorrow 🙂",
  "promo_only_today": "Today only, {date}",
  "promo_from": "from",
  "promo_for_two": "for 2",
  "promo_for_one": "for 1",
  "promo_choose": "Choose",
  "promos_rule": "The discount is taken from the dish price without extras and does not reduce delivery. One offer applies to a category: the best one for you.",
  "promo_note_second": "Every second item is discounted: the cheaper one in a pair.",
  "promo_note_percent": "A discount on every item.",
  "promo_flag": "🔥 Today: <b>{title}</b>",
  "promo_discount": "🔥 Special offer",
  "promo_second_pizza": "Second pizza −{percent}%",
  "promo_second_shaurma": "Second shawarma −{percent}%",
  "promo_second_shashlik": "Second shashlik −{percent}%",
  "promo_second_burgers": "Second burger −{percent}%",
  "promo_second_hotdogs": "Second hot dog −{percent}%",
  "promo_second_khachapuri": "Second khachapuri −{percent}%",
  "promo_second_drinks": "Second drink −{percent}%",
  "promo_second": "{category}: second item −{percent}%",
  "promo_second_all": "Second item on the menu −{percent}%",
  "promo_percent": "{category} −{percent}%",
  "promo_fixed": "{name} — {price} ₴",
  "promo_note_fixed": "Only this dish at the special price. The offer does not apply to other dishes.",
  "promo_fixed_card": "Today {name}: {price} ₴ instead of {old} ₴",
  "promo_percent_all": "Whole menu −{percent}%"
 }
}/*I18N-END*/;

const LANGS = ['uk', 'en'];
// Мова з бота (lg і lv у посиланні кнопки; немає — українська) діє, доки людина не обрала іншу тут.
// Свій вибір живе, поки мову не змінять у боті: тоді lg чи lv у посиланні інші.
const BOT_LANG = LANGS.includes(Q.get('lg')) ? Q.get('lg') : 'uk';
const BOT_SIDE = `${BOT_LANG}:${Math.max(0, parseInt(Q.get('lv') || '0', 10) || 0)}`;
function startLanguage() {
  const own = store.get('lang', null);
  if (own && own.at === BOT_SIDE && LANGS.includes(own.lang)) return own.lang;
  if (own) store.set('lang', null);
  return BOT_LANG;
}
let LANG = startLanguage();
const L = (key, vars) => {
  const text = I18N[LANG][key];
  return vars ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole)) : text;
};
// рядок меню мовою клієнта; немає перекладу (чи страву змінили, а переклад ще ні) — показуємо український
const mt = text => (LANG !== 'uk' && Object.prototype.hasOwnProperty.call(S.words, text) ? S.words[text] : text);
const dishWord = n => { const f = L('dish_forms').split(','); return f.length === 2 ? f[n === 1 ? 0 : 1] : plural(n, f); };

/* ───────── параметры запуска (их задаёт бот в ссылке кнопки) ───────── */
const PAY = (Q.get('pm') || 'cash').split(',').filter(x => ['cash', 'card', 'online'].includes(x));
if (!PAY.length) PAY.push('cash');
const payLabel = p => L(`pay_${p}`);

// Акаунт. Параметри кладе бот у ссылку кнопки: це лише підказка для показу.
const ACC = { reg: Q.get('reg') === '1', name: (Q.get('nm') || '').slice(0, 40) };

/* ───────── акції: той самий розрахунок, що в bot/promos.py (змінювати разом; суму замовлення рахує бот) ───────── */
/*PROMO-BEGIN*/
// параметр pr посилання: «вид.розділ.відсоток.дні» через кому; дні — бітова маска, понеділок = біт 0
function readPromos(raw) {
  const kinds = { s: 'second', p: 'percent', f: 'fixed' };
  return String(raw || '').split(',').map(part => {
    const [k, category, percent, days, d8] = part.split('.');
    const date = /^\d{8}$/.test(d8 || '') ? `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6)}` : '';
    return { kind: kinds[k], category, percent: Number(percent), days: Number(days), date };
  }).filter(p => p.kind && p.category && Number.isInteger(p.percent) && p.percent >= 1
    && p.percent <= (p.kind === 'fixed' ? 5000 : 90) && (p.kind !== 'fixed' || p.date)
    && Number.isInteger(p.days) && p.days >= 1 && p.days <= 127);
}
const weekdayOf = date => (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7;   // понеділок = 0
const worksOn = (p, weekday, date) => !!((p.days >> weekday) & 1) && (!p.date || p.date === date);   // акція «на дату» — лише в цей день
const roundPrice = v => Math.floor((v + 5) / 10) * 10;   // сума зі знижкою — кругла: до 10 ₴, половина вгору
function saving(p, prices) {
  const list = p.kind === 'second' ? prices.slice().sort((a, b) => b - a).filter((x, i) => i % 2 === 1) : prices;
  return list.reduce((s, x) => s + Math.floor(x * p.percent / 100), 0);
}
function bestPromo(promos, prices) {   // найвигідніша клієнту; за рівної вигоди — перша
  let found = null;
  promos.forEach(p => { const amount = saving(p, prices); if (amount > 0 && (!found || amount > found.amount)) found = { amount, promo: p }; });
  return found;
}
// units — [[id страви, ціна порції без добавок, кількість]], categories — розділи меню
function promoDeal(promos, units, categories, weekday, date) {
  const active = promos.filter(p => worksOn(p, weekday, date));
  const fixedPrice = new Map();   // страва з «фіксованою ціною» отримує лише її, інші акції на неї не діють
  active.filter(p => p.kind === 'fixed').forEach(p => { if (!fixedPrice.has(p.category) || p.percent < fixedPrice.get(p.category).percent) fixedPrice.set(p.category, p); });
  const today = active.filter(p => p.kind !== 'fixed');
  const wanted = new Set(today.map(p => p.category));
  const groups = new Map(), every = [], fixedUsed = new Map();
  let full = 0, fixedSaved = 0;
  units.forEach(([id, price, qty]) => {
    full += price * qty;
    const cheap = fixedPrice.get(id);
    if (cheap && cheap.percent < price) { fixedSaved += (price - cheap.percent) * qty; fixedUsed.set(id, cheap); return; }
    const homes = categories.filter(c => c.items.includes(id));
    const home = homes.find(c => wanted.has(c.id)) || homes[0];
    for (let i = 0; i < qty; i++) {
      every.push(price);
      if (home) { if (!groups.has(home.id)) groups.set(home.id, []); groups.get(home.id).push(price); }
    }
  });
  const byCategory = categories.map(c => bestPromo(today.filter(p => p.category === c.id), groups.get(c.id) || [])).filter(Boolean);
  const whole = bestPromo(today.filter(p => p.category === 'all'), every);
  const sum = list => list.reduce((s, x) => s + x.amount, 0);
  const chosen = whole && whole.amount > sum(byCategory) ? [whole] : byCategory;
  const amount = chosen.length || fixedSaved ? full - roundPrice(full - sum(chosen) - fixedSaved) : 0;
  return amount > 0 ? { amount, applied: chosen.map(x => x.promo).concat([...fixedUsed.values()]) } : { amount: 0, applied: [] };
}
/*PROMO-END*/
let PROMOS = readPromos(Q.get('pd'));   // з посилання кнопки бота; menu.json

// Ім'я, прізвище й збережену адресу бот кладе в частину посилання після «#» (me=…): на сервер сторінки вона не
// передається. Це лише для показу: все, що клієнт змінює, бот перевіряє сам.
function readProfile() {
  const part = location.hash.replace(/^#/, '').split(/[&?]/).find(p => p.startsWith('me='));
  if (!part) return null;
  try {
    let b = part.slice(3).replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
    const a = Array.isArray(data.a) ? data.a.map(v => String(v || '')) : null;
    const saved = a && a[0] && a[1]
      ? { zone: a[0], address: a[1], entrance: a[2] || '', floor: a[3] || '', apartment: a[4] || '' } : null;
    return { name: String(data.n || ''), lastName: String(data.l || ''), saved };
  } catch (e) { return null; }
}
const PROFILE = ACC.reg ? readProfile() : null;
const SAVED = PROFILE ? PROFILE.saved : null;

/* ───────── состояние ───────── */
const S = {
  menu: null,
  words: {},   // переклади меню з menu_en.json
  cart: store.get('cart', {}),
  form: Object.assign({ type: 'delivery', zone: null, address: '', entrance: '', floor: '', apartment: '', phone: '', comment: '', pay: 'cash', cash: 0, later: false, day: '', time: '' }, store.get('form', {})),
  sheet: null, step: 'cart', dishId: null, tried: false, shownSum: 0, cat: null,
  opts: { r: [], a: [] },   // зміни складу у відкритій картці страви: r — прибрати, a — додати
  saveAddress: false,   // «зберегти як мою адресу»: лише коли клієнт сам позначив, не запам'ятовується
  cab: null,   // те, що клієнт редагує в кабінеті
};
// збережена адреса підставляється щоразу; іншу клієнт вводить лише для цього замовлення
if (SAVED) Object.assign(S.form, SAVED);
S.form.cash = 0;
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
// переклади назв меню; файла немає — меню буде українською, а решта написів обраною мовою
async function loadWords() {
  try {
    const r = await fetch('menu_en.json', { cache: 'no-cache' });
    return r.ok ? (await r.json()).texts || {} : {};
  } catch (e) { return {}; }
}
function splitTitle(t) {
  const m = String(t).match(/^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)\s*(.*)$/u);
  return m ? { emoji: m[1], name: m[2] } : { emoji: '🍽', name: String(t) };
}
/* ───────── позиції кошика: ключ = страва + зміни складу. Ціни тут лише для показу: бот рахує їх сам ───────── */
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ingName = x => mt((S.menu.ingredients && S.menu.ingredients[x]) || x);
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
  if (p.r.length) out.push(L('mods_without', { list: p.r.map(ingName).join(', ') }));
  if (p.a.length) out.push(L('mods_add', { list: p.a.map(ingName).join(', ') }));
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
  if (Q.get('anytime') === '1') return true;   // бот не перевіряє години (ENFORCE_HOURS=0) або перевірка вигляду
  if (Q.get('anytime') === '0') return false;
  const [a, b] = S.menu.delivery.order_hours; const h = kyivHour();
  return h >= a && h < b;
}
const hh = n => String(n).padStart(2, '0') + ':00';

/* ── передзамовлення: доступні дні й час. Той самий розрахунок, що в bot/preorders.py (остаточно перевіряє бот) ── */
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
  if (plus === 0) return L('today');
  if (plus === 1) return L('tomorrow');
  const d = new Date(date + 'T12:00:00Z');
  return `${L('weekdays').split(',')[d.getUTCDay()]} ${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}`;
}
// та сама назва дня посеред речення: «сьогодні», «завтра», «сб 28.11»
const dayInline = (label, plus) => (plus === 0 ? L('today_in') : plus === 1 ? L('tomorrow_in') : label);
const clock = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const toMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
function preSlots() {
  const r = S.menu.delivery.preorder;
  if (!r || (!isOpen() && !S.menu.delivery.preorder_when_closed)) return [];   // зачинено — нічого не замовити
  const [a, b] = S.menu.delivery.order_hours, now = kyivNow(), days = [];
  const from0 = S.form.type === 'delivery' ? toMin(S.menu.delivery.delivery_from) : -1;   // доставка починається пізніше
  const first = Math.max(a * 60, from0), last = Math.min(b * 60, 24 * 60 - 1);
  for (let plus = 0; plus <= r.days_ahead; plus++) {
    const from = Math.max(first, now.min + r.lead_min - plus * 1440);   // найраніший час цього дня
    const date = dayAt(now.date, plus).toISOString().slice(0, 10);
    const label = dayLabel(date, plus);
    if (from <= last) days.push({ date, label, inline: dayInline(label, plus), from, to: last });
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
  const range = day ? L('from_to', { from: clock(day.from), to: clock(day.to) }) : '';
  return { days, open, later, day, time, wrong, range, can: open || days.length > 0 };
}

/* ── акції на сторінці й у кошику ── */
// на який день замовлення: обраний день передзамовлення, інакше сьогодні за Києвом
function orderDate() { const w = whenState(); return w.day ? w.day.date : kyivNow().date; }
function cartDeal() {
  const units = Object.entries(S.cart).filter(([k]) => itemOf(k)).map(([k, q]) => { const { id } = parseKey(k); return [id, S.menu.items[id].price, q]; });
  return promoDeal(PROMOS, units, S.menu.categories, weekdayOf(orderDate()), orderDate());
}
const payFood = () => totals().sum - cartDeal().amount;   // страви вже зі знижкою
const knownPromos = () => PROMOS.filter(p => (p.kind === 'fixed' ? !!S.menu.items[p.category] : p.category === 'all' || S.menu.categories.some(c => c.id === p.category)));
const todayPromos = () => knownPromos().filter(p => worksOn(p, weekdayOf(kyivNow().date), kyivNow().date));
const catName = id => { const c = S.menu.categories.find(x => x.id === id); return c ? splitTitle(mt(c.title)).name : id; };
function promoTitle(p) {
  if (p.kind === 'fixed') { const it = S.menu.items[p.category]; return L('promo_fixed', { name: it ? mt(it.name) : p.category, price: p.percent }); }
  const vars = { percent: p.percent, category: catName(p.category) };
  if (p.category === 'all') return L(p.kind === 'second' ? 'promo_second_all' : 'promo_percent_all', vars);
  if (p.kind === 'percent') return L('promo_percent', vars);
  const own = `promo_second_${p.category}`;
  return L(own in I18N[LANG] ? own : 'promo_second', vars);
}
const dealRow = deal => (deal.amount
  ? `<div class="sr deal"><span>${L('promo_discount')}<small>${esc(deal.applied.map(promoTitle).join(' · '))}</small></span><b>−${money(deal.amount)}</b></div>` : '');
// картка акції: фото страв, цінник «від …» (найдешевший набір, що отримує знижку) і сьогоднішня дата
function fixedCardHTML(p) {
  const it = S.menu.items[p.category];
  if (!it) return '';
  const home = S.menu.categories.find(c => c.items.includes(it.id));
  const off = Math.max(1, Math.round((1 - p.percent / it.price) * 100));
  const pic = it.photo ? `<span class="pim${packCls(it.photo)}"><img src="${esc(it.photo)}" alt="" loading="lazy" decoding="async"></span>`
    : `<span class="pim fb">${home ? splitTitle(mt(home.title)).emoji : '🔥'}</span>`;
  const date = kyivNow().date.split('-').reverse().join('.');
  return `<button type="button" class="promo" data-goto="${esc(home ? home.id : S.menu.categories[0].id)}">
    <span class="pimgs">${pic}<span class="poff">−${off}%</span>
      <span class="ptag"><b>${p.percent}</b><i>₴</i><s>${money(it.price)}</s><em>${L('promo_for_one')}</em></span></span>
    <span class="pbody"><b>${esc(L('promo_fixed_card', { name: mt(it.name), price: p.percent, old: it.price }))}</b><span>${L('promo_note_fixed')}</span>
      <span class="pfoot"><small>${L('promo_only_today', { date })}</small><span class="pgo">${L('promo_choose')}</span></span></span>
  </button>`;
}
function promoCardHTML(p) {
  if (p.kind === 'fixed') return fixedCardHTML(p);
  const all = p.category === 'all';
  const cats = all ? S.menu.categories : S.menu.categories.filter(c => c.id === p.category);
  const items = cats.reduce((list, c) => list.concat(c.items.map(id => S.menu.items[id]).filter(Boolean)), []);
  if (!items.length) return '';
  const qty = p.kind === 'second' ? 2 : 1;
  const low = Math.min(...items.map(it => it.price));
  const full = low * qty, price = Math.min(full, roundPrice(full - Math.floor(low * p.percent / 100)));
  const shown = items.filter(it => it.photo).slice(0, qty === 2 ? 2 : 1);
  const emoji = splitTitle(mt(cats[0].title)).emoji;
  const pics = shown.length
    ? shown.map(it => `<span class="pim${packCls(it.photo)}"><img src="${esc(it.photo)}" alt="" loading="lazy" decoding="async"></span>`).join('')
    : `<span class="pim fb">${emoji.repeat(qty)}</span>`;
  const date = kyivNow().date.split('-').reverse().join('.');
  return `<button type="button" class="promo" data-goto="${esc(all ? S.menu.categories[0].id : p.category)}">
    <span class="pimgs">${pics}<span class="poff">−${p.percent}%</span>
      <span class="ptag"><small>${L('promo_from')}</small><b>${price}</b><i>₴</i><s>${money(full)}</s><em>${L(qty === 2 ? 'promo_for_two' : 'promo_for_one')}</em></span></span>
    <span class="pbody"><b>${esc(promoTitle(p))}</b><span>${L(p.kind === 'second' ? 'promo_note_second' : 'promo_note_percent')}</span>
      <span class="pfoot"><small>${L('promo_only_today', { date })}</small><span class="pgo">${L('promo_choose')}</span></span></span>
  </button>`;
}
// розділ «Акції»: лише те, що діє сьогодні (майбутні акції клієнтам не показуємо)
function promoSectionHTML() {
  const cards = todayPromos().map(promoCardHTML).join('');
  const body = cards ? `${cards}<div class="hint">${L('promos_rule')}</div>` : `<div class="empty">🏷<p>${L('promos_none')}</p></div>`;
  return `<section class="sec promos" id="sec-promos" data-cat="promos"><h2><span class="se">🔥</span>${L('promos_title')}</h2>${body}</section>`;
}
// помітна плашка в розділі, на який сьогодні є акція
const flagsHTML = id => todayPromos().filter(p => p.category === id || p.category === 'all')
  .map(p => `<div class="pflag">${L('promo_flag', { title: esc(promoTitle(p)) })}</div>`).join('');

/* ───────── отрисовка страницы ───────── */
function qtyHTML(id, size = '') {
  const n = S.cart[id] || 0;
  return `<div class="qty${n ? ' has' : ''}${size ? ' ' + size : ''}" data-id="${id}">
    <button class="qb minus" data-d="-1" aria-label="${L('less')}" tabindex="${n ? 0 : -1}">${I.minus}</button>
    <span class="qn" aria-live="polite">${n || ''}</span>
    <button class="qb plus" data-d="1" aria-label="${L('more')}">${I.plus}</button>
  </div>`;
}
const modsCount = id => { const n = qtyOfItem(id) - (S.cart[id] || 0); return n > 0 ? ` · ${n}` : ''; };
function cardHTML(it, emoji) {
  const photo = it.photo ? `<img src="${esc(it.photo)}" alt="" loading="lazy" decoding="async">` : '';
  const tune = (it.parts || []).length || extraIds(it).length
    ? `<button type="button" class="tune" data-open="${it.id}">${L('tune')}<i data-mb="${it.id}">${modsCount(it.id)}</i></button>` : '';
  const name = mt(it.name);
  return `<article class="card${qtyOfItem(it.id) ? ' picked' : ''}" data-id="${it.id}">
    <div class="pw">
      <button class="ph${it.photo ? '' : ' ld'}${packCls(it.photo)}" data-open="${it.id}" aria-label="${esc(L('details_aria', { name }))}"><span class="ph-fb">${emoji}</span>${photo}</button>
      ${qtyHTML(it.id)}
    </div>
    <div class="cb">
      <h3 data-open="${it.id}">${esc(name)}</h3>
      <p class="desc">${esc(mt(it.description))}</p>
      <div class="row"><span class="price">${money(it.price)}</span>${tune}</div>
    </div>
  </article>`;
}
function renderChips() {
  const d = S.menu.delivery, open = isOpen(), [a, b] = d.order_hours;
  const street = String(mt(S.menu.cafe.address)).replace(/^(?:Одеса|Odesa),\s*/, '');
  const state = open ? L('open_until', { time: hh(b) }) : canPreorder() ? L('closed_preorder') : L('closed_until', { time: hh(a) });
  $('#chips').innerHTML =
    `<span class="chip ${open ? 'ok' : 'off'}"><i class="dot"></i>${state}</span>` +
    `<span class="chip">🛵 <b>${esc(mt(d.delivery_time))}</b></span>` +
    `<span class="chip">📍 ${esc(street)}</span>`;
}
// фото пляшок на білому тлі з магазинів показуємо цілими, без обрізання
const packCls = url => (/\.zakaz\.ua\/|\.vtexassets\.com\//.test(url || '') ? ' pack' : '');
const SHORT_TABS = { burgers: 'tab_burgers', salads: 'tab_salads' };   // короткі підписи кнопок; на сторінці розділу назва повна
function renderMenu(instant) {
  const m = S.menu;
  $('#cats').innerHTML = `<button class="pill${todayPromos().length ? ' hot' : ''}" data-cat="promos"><span class="pe">🔥</span><span class="pt">${L('tab_promos')}</span></button>` + m.categories.map(c => {
    const t = splitTitle(mt(c.title));
    return `<button class="pill" data-cat="${c.id}"><span class="pe">${t.emoji}</span><span class="pt">${esc(SHORT_TABS[c.id] ? L(SHORT_TABS[c.id]) : t.name)}</span></button>`;
  }).join('');
  $('#menu').innerHTML = promoSectionHTML() + m.categories.map(c => {
    const t = splitTitle(mt(c.title));
    const ids = c.items.filter(id => m.items[id]);
    return `<section class="sec" id="sec-${c.id}" data-cat="${c.id}">
      <h2><span class="se">${t.emoji}</span>${esc(t.name)}<small>${ids.length} ${dishWord(ids.length)}</small></h2>
      ${flagsHTML(c.id)}
      <div class="grid">${ids.map(id => cardHTML(m.items[id], t.emoji)).join('')}</div>
    </section>`;
  }).join('');
  observeCards(instant);
}
function renderFoot() {
  const c = S.menu.cafe;
  $('#foot').innerHTML = `<div class="foot-card"><b>${esc(c.name)}</b>
    <p>📍 ${esc(mt(c.address))}</p>
    <p>${c.phones.map(p => `<a href="tel:${esc(p.replace(/\s/g, ''))}">📞 ${esc(p)}</a>`).join('<br>')}</p>
    <p>${L('foot_delivery', { hours: esc(mt(S.menu.delivery.delivery_hours)) })}</p></div>
    <button class="cta ghost" data-info>${L('info_button')}</button>`;
}

/* появление карточек и переключение страниц-разделов; instant — після зміни мови, без анімації появи */
let cardIO = null;
function observeCards(instant) {
  const cards = $$('.card');
  if (cardIO) { cardIO.disconnect(); cardIO = null; }
  if (instant) $$('.card img').forEach(i => { if (i.complete && i.naturalWidth) i.classList.add('ok'); });
  if (instant || reduce || !('IntersectionObserver' in window)) { cards.forEach(c => c.classList.add('in')); return; }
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
  if (next === cur) { if (d > 0) toast(L('max_qty', { n: MAX_QTY })); return; }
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
  const { n } = totals(), sum = payFood();
  const off = !isOpen() && !canPreorder();   // зачинено: кнопка сіра й каже про це одразу
  $('#cartbar').classList.toggle('off', off);
  $('#cartbar').classList.toggle('show', n > 0 || off);   // зачинено — сіру кнопку видно одразу
  $('#cartbar .cb-sum').hidden = off && !n;
  $('#cartbar .cb-t').textContent = L(off ? 'closed_now' : 'cart_bar');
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
  if (kind === 'acct') S.cab = null;   // кабінет щоразу відкривається зі збереженими даними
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
  `<div class="sh-head">${back ? `<button class="back" data-back aria-label="${L('back')}">${I.back}</button>` : ''}<h2>${title}</h2><button class="x" data-close aria-label="${L('close')}">${I.x}</button></div>`;

/* карточка блюда */
const emojiOf = id => { const c = S.menu.categories.find(x => x.items.includes(id)); return c ? splitTitle(c.title).emoji : '🍽'; };
function openDish(id) { S.dishId = id; S.opts = { r: [], a: [] }; openSheet('dish'); haptic('light'); }
const dishKey = () => makeKey(S.dishId, S.opts.r, S.opts.a);
function dishHTML() {
  const it = S.menu.items[S.dishId];
  // опис, який просто повторює склад, не дублюємо: лишаємо тільки примітку після нього (якщо є)
  const comp = [...(it.base || []), ...(it.parts || [])];
  const compText = comp.length ? cap(comp.map(ingName).join(', ')) : '';
  const about = mt(it.description);
  const note = compText && about.startsWith(compText) ? about.slice(compText.length).replace(/^[.\s]+/, '') : about;
  return `<div class="sh-body dish">
    <div class="dh${packCls(it.photo)}"><span class="ph-fb">${emojiOf(it.id)}</span>${it.photo ? `<img src="${esc(it.photo)}" alt="${esc(mt(it.name))}">` : ''}
      <button class="x" data-close aria-label="${L('close')}">${I.x}</button></div>
    <h2>${esc(mt(it.name))}</h2>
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
    html += `<div class="lbl">${L('composition')}${parts.length ? ` <small>${L('tap_to_remove')}</small>` : ''}</div><div class="chips2 comp">` +
      base.map(x => `<span class="chip2 base">${esc(cap(ingName(x)))}</span>`).join('') +
      parts.map(x => `<button type="button" class="chip2 part${S.opts.r.includes(x) ? ' off' : ''}" data-part="${x}" aria-pressed="${!S.opts.r.includes(x)}">${esc(cap(ingName(x)))}</button>`).join('') +
      '</div>';
  }
  if (extras.length) {
    html += `<div class="lbl">${L('extras')}</div><div class="chips2">` +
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
    (n ? `<button class="cta" data-close>${L('done_in_cart', { n, sum: money(unit * n) })}</button>`
       : `<button class="cta" data-addone="${key}">${L('add_to_cart', { sum: money(unit) })}</button>`);
}

/* «Доставка й оплата»: условия и контакты кафе (раньше это были отдельные кнопки в чате) */
function openLink(url) {
  try { if (tg && tg.openLink) { tg.openLink(url); return; } } catch (e) { /* ignore */ }
  window.open(url, '_blank', 'noopener');
}
function infoHTML() {
  const m = S.menu, d = m.delivery, c = m.cafe, [a, b] = d.order_hours;
  const zoneName = z => esc(mt(z.title));
  const zones = d.distance
    ? `<div class="irow"><span>${L('fee')}</span><b>${tariffText()}</b></div>
      <p class="ip">${L('distance_rule')}</p>
      <p class="ip">${L('only_areas', { areas: d.zones.map(zoneName).join(', ') })}</p>
      <p class="ip">${L('maps_credit')}</p>`
    : d.zones.map(z => `<div class="irow"><span>${zoneName(z)}</span><b>${z.fee === null ? L('zone_operator') : '+' + money(z.fee)}</b></div>`).join('');
  const pays = [L('info_cash')];
  if (PAY.includes('card')) pays.push(L('info_card'));
  if (PAY.includes('online')) pays.push(L('info_online'));
  const phones = c.phones.map(p => `<p class="ip"><a href="tel:${esc(p.replace(/\s/g, ''))}">📞 ${esc(p)}</a></p>`).join('');
  const site = /^https?:\/\//.test(c.site || '') ? `<p class="ip"><a href="${esc(c.site)}" data-ext>🌐 ${esc(String(c.site).replace(/^https?:\/\//, ''))}</a></p>` : '';
  return head(L('info_title')) + `<div class="sh-body info">
    <div class="icard"><div class="ih">${L('hours_head')}</div>
      <div class="irow"><span>${L('we_take_orders')}</span><b>${L('daily', { from: hh(a), to: hh(b) })}</b></div>
      <div class="irow"><span>${L('delivery')}</span><b>${esc(mt(d.delivery_hours))}</b></div>
      ${d.preorder ? `<p class="ip">${L('preorder_info', { n: d.preorder.days_ahead })}</p>` : ''}</div>
    <div class="icard"><div class="ih">${L('delivery_head')}</div>
      <div class="irow"><span>${L('time')}</span><b>${esc(mt(d.delivery_time))}</b></div>${zones}
      <p class="ip">${L('thermal')}</p></div>
    <div class="icard"><div class="ih">${L('pickup_head')}</div><p class="ip">${esc(mt(c.address))}</p></div>
    <div class="icard"><div class="ih">${L('payment_head')}</div>${pays.map(p => `<p class="ip">${esc(p)}</p>`).join('')}</div>
    <div class="icard"><div class="ih">${L('contacts_head')}</div>${phones}${site}</div>
    <button class="cta" data-close>${L('got_it')}</button>
  </div>`;
}

/* кабінет і акаунт (реєстрація відбувається в чаті з ботом: лише там Telegram дає номер телефону) */
function sendAction(action) {
  sendJSON(JSON.stringify({ v: 1, action, lang: LANG }));   // lang — щоб бот відповів тією ж мовою
}
function sendProfile(action, data) {   // зміни з кабінету: бот перевіряє все сам
  sendJSON(JSON.stringify(Object.assign({}, data, { v: 1, action, lang: LANG })));
}
function sendJSON(json) {
  haptic('light');
  if (inTG) {
    try {
      tg.sendData(json);
      // Telegram закриває застосунок одразу після sendData; якщо вікно живе — відправка не пройшла
      setTimeout(() => toast(L('action_stuck')), 6000);
    } catch (e) { toast(L('send_error')); }
  } else {
    console.info('[browser preview] action:', JSON.parse(json));
    toast(L('preview_action') + (tg ? ` [${tg.platform}]` : ''));
  }
}
/* ім'я, прізвище та збережена адреса: змінюються тут, а зберігає їх бот (застосунок при цьому закривається) */
function cabinetHTML() {
  const c = S.cab || (S.cab = Object.assign({ zone: null, address: '', entrance: '', floor: '', apartment: '' }, SAVED || {},
    { name: PROFILE.name, lastName: PROFILE.lastName }));
  const zones = S.menu.delivery.zones.map(z => `<button type="button" class="zone${z.id === c.zone ? ' on' : ''}" data-cab-zone="${z.id}"><span class="rd"></span><span class="zt">${esc(mt(z.title))}</span></button>`).join('');
  return `<div class="icard"><div class="ih">${L('name_head')}</div>
      <label class="lbl" for="cName">${L('first_name')}</label>
      <input id="cName" data-cab="name" type="text" maxlength="60" autocomplete="given-name" value="${esc(c.name)}">
      <label class="lbl" for="cLast">${L('last_name')}</label>
      <input id="cLast" data-cab="lastName" type="text" maxlength="60" autocomplete="family-name" value="${esc(c.lastName)}">
      ${PROFILE.lastName ? '' : `<div class="hint">${L('last_name_missing')}</div>`}
      <div class="ferr" data-cab-err="name"></div>
      <button class="cta ghost" data-save-name>${L('save_name')}</button></div>
    <div class="icard"><div class="ih">${L('my_address')}</div>
      <p class="ip">${L(SAVED ? 'my_address_saved' : 'my_address_none')}</p>
      <label class="lbl">${L('area')}</label><div class="zones">${zones}</div>
      <label class="lbl" for="cAddr">${L('address')}</label>
      <textarea id="cAddr" data-cab="address" rows="2" maxlength="200" placeholder="${L('address_ph')}">${esc(c.address)}</textarea>
      ${partsHTML(c, 'data-cab')}
      <div class="ferr" data-cab-err="address"></div>
      <button class="cta" data-save-address>${L('save_address')}</button>
      ${SAVED ? `<button class="cta ghost" data-delete-address>${L('delete_address')}</button>` : ''}</div>`;
}
function cabError(kind, text) {
  const box = $(`[data-cab-err="${kind}"]`);
  if (box) box.textContent = text;
  haptic('warning');
}
function saveName() {
  const tidy = v => String(v || '').trim().replace(/\s+/g, ' ');
  const name = tidy(S.cab.name), lastName = tidy(S.cab.lastName);
  if (name.length < 2 || lastName.length < 2) { cabError('name', L('err_names')); return; }
  sendProfile('save_name', { name, last_name: lastName });
}
function saveCabAddress() {
  const c = S.cab, address = String(c.address || '').trim();
  if (!S.menu.delivery.zones.some(z => z.id === c.zone)) { cabError('address', L('err_zone')); return; }
  if (address.length < 5) { cabError('address', L('err_address')); return; }
  const data = { zone: c.zone, address };
  PARTS.forEach(name => { const value = String(c[name] || '').trim(); if (value) data[name] = value; });
  Object.assign(S.form, { entrance: '', floor: '', apartment: '' }, data);
  saveForm();
  sendProfile('save_address', data);
}
function deleteAddress() {
  const remove = () => {
    Object.assign(S.form, { address: '', entrance: '', floor: '', apartment: '' });   // і на цьому телефоні не лишаємо
    saveForm();
    sendProfile('delete_address', {});
  };
  const text = L('confirm_delete_address');
  try {
    if (tg && tg.showConfirm && tg.isVersionAtLeast && tg.isVersionAtLeast('6.2')) {
      tg.showConfirm(text, ok => { if (ok) remove(); });
      return;
    }
  } catch (e) { /* впадемо на звичайне вікно */ }
  if (window.confirm(text)) remove();
}
function acctHTML() {
  if (ACC.reg) {
    return head(L('my_account')) + `<div class="sh-body info">
      <div class="icard"><p class="ip">${ACC.name ? L('hello_name', { name: esc(ACC.name) }) : L('registered')}</p></div>
      ${PROFILE ? cabinetHTML() : ''}
      <button class="cta" data-close>${L('got_it')}</button>
      <button class="cta ghost" data-acct-delete>${L('delete_account')}</button>
    </div>`;
  }
  return head(L('account')) + `<div class="sh-body info">
    <div class="icard"><div class="ih">${L('why_head')}</div><p class="ip">${L('why_text')}</p></div>
    <div class="icard"><div class="ih">${L('signup_head')}</div>
      <p class="ip">${L('signup_how')}</p>
      <p class="ip"><small>${L('signup_consent')}</small></p></div>
    <button class="cta" data-acct-register>${L('signup')}</button>
    <button class="cta ghost" data-close>${L('not_now')}</button>
  </div>`;
}

/* крок 1: корзина */
function cartHTML() {
  const keys = Object.keys(S.cart).filter(itemOf);
  if (!keys.length) {
    return head(L('cart_title')) + `<div class="sh-body"><div class="empty-cart"><div class="big">🛒</div><b>${L('cart_empty')}</b>
      <p>${L('cart_empty_text')}</p><button class="cta" data-close>${L('to_menu')}</button></div></div>`;
  }
  const rows = keys.map(key => {
    const it = itemOf(key), n = S.cart[key], unit = unitPrice(key), changed = modsText(key);
    const photo = it.photo ? `<img src="${esc(it.photo)}" alt="" loading="lazy">` : `<span class="ph-fb">${emojiOf(it.id)}</span>`;
    return `<div class="line" data-id="${key}"><div class="lt${it.photo ? '' : ' ld'}${packCls(it.photo)}">${photo}</div>
      <div class="li"><b>${esc(mt(it.name))}</b>${changed ? `<em class="mods">${esc(cap(changed))}</em>` : ''}<span><i data-ls="${key}">${money(unit * n)}</i> · ${L('each', { sum: money(unit) })}</span></div>${qtyHTML(key, 'sm')}</div>`;
  }).join('');
  const open = isOpen(), can = open || canPreorder();
  const [from, to] = S.menu.delivery.order_hours;
  return head(L('your_cart')) + `<div class="sh-body">
    <div class="lines">${rows}</div>
    <div class="sumbox" id="cartSum">${cartSumHTML()}</div>
    ${open ? '' : `<div class="note">${can ? L('closed_can_preorder') : L('closed_keep_cart', { from: hh(from), to: hh(to) })}</div>`}
    <button class="cta" data-next ${can ? '' : 'disabled'}>${can ? (open ? L('checkout') : L('preorder')) : L('closed_now')} · <span data-sum>${money(payFood())}</span></button>
  </div>`;
}
function cartSumHTML() {
  const { sum } = totals(), deal = cartDeal();
  return (deal.amount ? `<div class="sr"><span>${L('food')}</span><b>${money(sum)}</b></div>${dealRow(deal)}` : '') +
    `<div class="sr t"><span>${L('total')}</span><span data-sum>${money(sum - deal.amount)}</span></div>
    <div class="sr"><span>${L('delivery_next_step')}</span></div>`;
}
function cartChanged(key, next) {
  const row = $(`.line[data-id="${key}"]`);
  const { n } = totals();
  const box = $('#cartSum'); if (box) box.innerHTML = cartSumHTML();
  $$('[data-sum]').forEach(el => { el.textContent = money(payFood()); });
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
  return r ? L('tariff', { base: money(r.base), perKm: money(r.per_km) }) : '';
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
  if (!q) return `<button type="button" class="chip2" data-quote>${L('quote_button')}</button>`;
  const note = html => `<div class="note">${html}</div>`;
  if (q.status === 'loading') return note(L('quote_loading'));
  if (q.status === 'ok') {
    // знайдену картою назву не перекладаємо: клієнт звіряє її зі своєю адресою
    const km = String(q.km.toFixed(1)).replace('.', L('decimal'));
    return note(L('quote_ok', { fee: money(q.fee), km, found: esc(q.found) }) + (q.approx ? L('quote_approx') : ''));
  }
  if (q.status === 'outside') return note(L('quote_outside'));
  if (q.status === 'unknown') return note(L(q.noHouse ? 'quote_no_house' : 'quote_unknown'));
  return note(L('quote_error'));
}
function formTotals() {
  const f = S.form, sub = totals().sum;
  const zone = f.type === 'delivery' ? S.menu.delivery.zones.find(z => z.id === f.zone) || null : null;
  const q = currentQuote(), status = q ? q.status : null;
  const operator = status === 'unknown';   // адресу порахувати не можна: ціну назве оператор
  let fee = f.type === 'pickup' ? 0 : (zone ? zone.fee : undefined); // undefined — район не выбран, null — цену уточнит оператор
  if (status === 'ok') fee = q.fee;
  const known = fee !== undefined && fee !== null;
  const later = !!(S.menu.delivery.distance && zone && !known && !operator);   // суми ще немає, але вона буде
  const deal = cartDeal();   // знижка за акцією на обраний день; доставку вона не зменшує
  return { sub, zone, fee, known, later, operator, quote: q, status, deal, payable: sub - deal.amount + (known ? fee : 0) };
}
function seg(id, items, active) {
  const i = Math.max(0, items.findIndex(x => x[0] === active));
  return `<div class="seg" id="${id}" style="--n:${items.length};--i:${i}"><i class="thumb"></i>${items.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === active ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
/* парадна, поверх і квартира: необов'язкові, до 10 знаків, у них бувають літери («5а»), тому цифрова
   клавіатура лише в поверху. У карти вони не передаються. */
const PARTS = ['entrance', 'floor', 'apartment'];
function partsHTML(f, attr = 'data-flat') {   // data-flat — форма замовлення, data-cab — кабінет (data-part зайняте стравою)
  const fields = PARTS.map(name => `<label><span>${L(name)}</span><input ${attr}="${name}" type="text" maxlength="10" autocomplete="off"${name === 'floor' ? ' inputmode="numeric"' : ''} value="${esc(f[name] || '')}"></label>`).join('');
  return `<div class="parts">${fields}</div><div class="hint">${L('parts_hint')}</div>`;
}
/* збережена адреса: чи саме вона зараз у формі і чи можна запропонувати зберегти введену */
const addressId = a => ['zone', 'address', ...PARTS].map(k => String(a[k] || '').trim()).join('\n');
const usesSaved = () => !!SAVED && addressId(S.form) === addressId(SAVED);
const canSaveAddress = () => !!PROFILE && S.form.type === 'delivery' && !!S.form.zone
  && String(S.form.address || '').trim().length >= 5 && !usesSaved();
function formHTML() {
  const f = S.form, d = S.menu.delivery;
  const zones = d.zones.map(z => `<button type="button" class="zone" data-zone="${z.id}"><span class="rd"></span><span class="zt">${esc(mt(z.title))}</span>
      ${d.distance ? '' : `<small>${z.fee === null ? L('zone_operator') : '+' + money(z.fee)}</small>`}</button>`).join('');
  const payBlock = PAY.length > 1
    ? seg('segPay', PAY.map(p => [p, payLabel(p)]), f.pay)
    : `<div class="note" style="margin-top:0">${L('pay_on_receipt', { method: payLabel(PAY[0]) })}</div>`;
  return head(L('form_title'), true) + `<div class="sh-body">
    ${seg('segType', [['delivery', L('seg_delivery')], ['pickup', L('seg_pickup')]], f.type)}

    <div class="fold" id="foldDelivery"><div>
      <label class="lbl">${L('area')}</label><div class="zones" id="zones">${zones}</div><div class="ferr" data-err="zone"></div>
      <label class="lbl" for="fAddr">${L('address')}</label>
      <textarea id="fAddr" rows="2" maxlength="200" placeholder="${L('address_ph')}" autocomplete="street-address">${esc(f.address)}</textarea>
      <div class="ferr" data-err="address"></div>
      ${partsHTML(f)}
      <div class="hint" id="savedNote" hidden>${L('saved_address_used')}</div>
      <label class="savebox" id="saveRow" hidden><input type="checkbox" id="fSaveAddr"><span>${L('save_as_mine')}</span></label>
      ${d.distance ? `<div id="dqBox"></div>
      <div class="hint">${L('address_hint', { tariff: tariffText() })}</div>` : ''}
    </div></div>
    <div class="fold" id="foldPickup"><div><div class="note">${L('pickup_note', { address: esc(mt(S.menu.cafe.address)) })}</div></div></div>

    ${d.preorder ? `<label class="lbl">${L('when_label')}</label>
    ${seg('segWhen', [['now', L('asap')], ['later', L('at_time')]], 'now')}
    <div class="fold closed" id="foldWhen"><div>
      <div class="chips2 days" id="dayChips"></div>
      <label class="lbl" for="fTime">${L('your_time')}</label>
      <input id="fTime" type="time">
      <div class="hint" id="whenHint"></div>
    </div></div>
    <div class="ferr" data-err="when"></div>` : ''}

    <label class="lbl" for="fPhone">${L('phone')}</label>
    <input id="fPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="098 123 45 67" value="${esc(f.phone)}">
    <div class="ferr" data-err="phone"></div>

    <label class="lbl" for="fComment">${L('comment')} <small>${L('optional')}</small></label>
    <input id="fComment" type="text" maxlength="300" placeholder="${L('comment_ph')}" value="${esc(f.comment)}">

    <label class="lbl">${L('payment')}</label>
    ${payBlock}
    <div class="ferr" data-err="pay"></div>
    <div class="fold" id="foldCash"><div>
      <label class="lbl">${L('change_question')}</label>
      <div class="chips2" id="cashChips"></div>
      <input id="fCash" type="text" inputmode="numeric" placeholder="${L('other_sum')}" autocomplete="off">
      <div class="hint" id="cashHint"></div><div class="ferr" data-err="cash"></div>
    </div></div>
    <div class="fold" id="foldCard"><div><div class="note" id="cardNote"></div></div></div>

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
  if ($('#saveRow', root)) {
    $('#saveRow').hidden = !canSaveAddress();
    $('#fSaveAddr').checked = S.saveAddress;
    $('#savedNote').hidden = !(f.type === 'delivery' && usesSaved());
  }
  const w = whenState();
  if ($('#segWhen', root)) syncWhen(w, root, setSeg);
  // оплата картой/онлайн недоступна, если цена доставки неизвестна
  const payBtns = $$('#segPay button', root);
  const cardOk = t.known || t.later;
  payBtns.forEach(b => { b.disabled = b.dataset.v !== 'cash' && !cardOk; });
  if (f.pay !== 'cash' && !cardOk) { f.pay = 'cash'; setSeg('segPay', 'cash', PAY); }
  $('#foldCash').classList.toggle('closed', f.pay !== 'cash');
  $('#foldCard').classList.toggle('closed', f.pay === 'cash');
  $('#cardNote').innerHTML = L(f.pay === 'online' ? 'online_note' : 'card_note');
  // здача
  const chips = [200, 500, 1000, 2000].filter(x => x >= t.payable).slice(0, 3);
  const custom = f.cash > 0 && !chips.includes(f.cash);
  $('#cashChips').innerHTML = [`<button type="button" class="chip2${f.cash === 0 ? ' on' : ''}" data-cash="0">${L('no_change')}</button>`]
    .concat(chips.map(c => `<button type="button" class="chip2${f.cash === c ? ' on' : ''}" data-cash="${c}">${c} ₴</button>`)).join('');
  const inp = $('#fCash'); if (document.activeElement !== inp) inp.value = custom ? String(f.cash) : '';
  $('#cashHint').innerHTML = f.cash > 0 && t.known && f.cash >= t.payable ? L('change_ready', { sum: money(f.cash - t.payable) }) : (f.cash > 0 && !t.known ? L('change_later') : '');
  // итоги
  const feeText = f.type === 'pickup' ? L('fee_pickup') : (t.zone ? (t.status === 'outside' ? L('fee_outside') : t.status === 'loading' ? L('fee_loading') : t.later ? L('fee_by_address') : (t.operator || t.fee === null ? L('fee_operator') : money(t.fee))) : L('fee_no_area'));
  const box = $('#dqBox');
  if (box) { const html = quoteBoxHTML(t.quote); if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; } }
  const plus = t.known ? '' : L('plus_delivery');
  $('#sumbox').innerHTML = `<div class="sr"><span>${L('food')}</span><b>${money(t.sub)}</b></div>
    <div class="sr"><span>${L('delivery')}</span><b>${feeText}</b></div>
    ${dealRow(t.deal)}
    <div class="sr t"><span>${L('to_pay')}</span><span>${money(t.payable)}${plus}</span></div>`;
  updateBar(false);   // інший день передзамовлення — інша знижка
  const btn = $('#submit');
  btn.disabled = !w.can || !totals().n;
  const label = L(t.status === 'loading' ? 'calculating' : t.status === 'error' ? 'next_delivery_price' : 'checkout');
  const action = w.later && t.status !== 'loading' && t.status !== 'error' ? L('preorder') : label;
  btn.textContent = w.can ? `${action} · ${money(t.payable)}${plus}` : L('closed_now');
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
    : w.time ? L('when_chosen', { day: w.day.inline, time: w.time })
    : L(w.wrong ? 'when_wrong' : 'when_pick', { range: w.range });
}
function validate() {
  const f = S.form, t = formTotals(), e = {};
  if (f.type === 'delivery') {
    if (!f.zone) e.zone = L('err_zone');
    if ((f.address || '').trim().length < 5) e.address = L('err_address');
  }
  if (!normPhone(f.phone || '')) e.phone = L('err_phone');
  if (t.status === 'outside') e.address = L('err_outside');
  if (f.pay !== 'cash' && !t.known && !t.later) e.pay = L(f.zone ? 'err_cash_only' : 'err_zone_first');
  if (f.pay === 'cash' && f.cash > 0) {
    if (f.cash > 50000) e.cash = L('err_cash_big');
    else if (f.cash < t.payable) e.cash = L('err_cash_small', { sum: money(t.payable) });
  }
  const w = whenState();
  if (w.later && !w.time) e.when = w.wrong ? L('err_when_range', { range: w.range }) : L('err_when');
  if (!w.can) e.closed = L('err_closed', { from: hh(S.menu.delivery.order_hours[0]), to: hh(S.menu.delivery.order_hours[1]) });
  return e;
}
function showErrs(errs) {
  $$('[data-err]').forEach(el => { el.textContent = errs[el.dataset.err] || ''; });
  const map = { zone: '#zones', address: '#fAddr', when: '#fTime', phone: '#fPhone', cash: '#fCash' };
  Object.entries(map).forEach(([k, sel]) => { const el = $(sel); if (el) el.classList.toggle('invalid', !!errs[k]); });
}
function saveForm() { const { cash, later, day, time, ...rest } = S.form; store.set('form', rest); }
function seenFee() {
  const q = currentQuote();
  if (!q) return undefined;
  return q.status === 'ok' ? q.fee : (q.status === 'unknown' ? 'operator' : undefined);
}
function buildPayload() {
  const f = S.form, phone = normPhone(f.phone), disc = formTotals().deal.amount, w = whenState();
  const part = name => (f.type === 'delivery' && String(f[name] || '').trim()) || undefined;   // порожні не надсилаємо
  return {
    v: 1, mv: S.menu.version || '',
    items: Object.entries(S.cart).filter(([k]) => itemOf(k)).map(([k, q]) => {
      const p = parseKey(k);   // зміни складу — лише id інгредієнтів; ціни добавок бот рахує сам
      return p.r.length || p.a.length ? [p.id, q, { r: p.r, a: p.a }] : [p.id, q];
    }),
    type: f.type, zone: f.type === 'delivery' ? f.zone : null,
    address: f.type === 'delivery' ? f.address.trim() : '',
    entrance: part('entrance'), floor: part('floor'), apartment: part('apartment'),
    save_address: canSaveAddress() && S.saveAddress ? true : undefined,   // лише за явним вибором клієнта
    phone, comment: (f.comment || '').trim(),
    pay: f.pay, cash: f.pay === 'cash' && f.cash > 0 ? f.cash : null,
    seen: seenFee(),   // яку доставку показав застосунок: бот порівняє зі своєю
    when: w.later && w.time ? `${w.day.date} ${w.time}` : undefined,   // передзамовлення (київський час); бот перевірить
    disc: disc > 0 ? disc : undefined,   // яку знижку показав застосунок: бот рахує свою й порівнює
    lang: LANG,   // мова застосунку: бот відповість нею (приймає лише "uk" чи "en")
  };
}
function submit() {
  S.tried = true;
  if (needsQuote() && (S.form.address || '').trim().length >= 5) {
    const q = currentQuote();
    if (!q || q.status === 'loading') {
      calcDelivery();
      toast(L('check_again'));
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
  if (new TextEncoder().encode(json).length > 3800) { toast(L('too_big')); return; }
  haptic('success');
  const done = $('#done'), confirmInChat = formTotals().later;   // true лише коли застосунок не зміг показати суму
  $('b', done).textContent = L(confirmInChat ? 'calculating' : 'sending');
  $('span', done).textContent = L(confirmInChat ? 'confirm_in_chat' : 'sending_sub');
  done.classList.add('show');
  setTimeout(() => {
    if (inTG) {
      try {
        tg.sendData(json);
        // Telegram закрывает приложение сразу после sendData. Если окно живо через несколько секунд — отправка не прошла,
        // и мы честно говорим об этом, а не показываем «успех».
        setTimeout(() => {
          done.classList.remove('show');
          toast(L('order_stuck'));
        }, 6000);
      } catch (e) { done.classList.remove('show'); toast(L('send_error')); }
    } else {
      console.info('[browser preview] order:', JSON.parse(json));
      done.classList.remove('show');
      toast(L('preview_order') + (tg ? ` [${tg.platform}]` : ''));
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
    const lb = el.closest('[data-lang]');
    if (lb) { setLanguage(lb.dataset.lang); return; }
    const qb = el.closest('.qb');
    if (qb) { change(qb.closest('.qty').dataset.id, Number(qb.dataset.d), qb); return; }
    const add = el.closest('[data-addone]'); if (add) { change(add.dataset.addone, 1, add); return; }
    const part = el.closest('[data-part]'); if (part) { toggleOpt('r', part.dataset.part); return; }
    const extra = el.closest('[data-extra]'); if (extra) { toggleOpt('a', extra.dataset.extra); return; }
    const op = el.closest('[data-open]'); if (op) { openDish(op.dataset.open); return; }
    const pill = el.closest('.pill') || el.closest('[data-goto]');   // кнопка розділу чи «до розділу» під акцією
    if (pill) { showPage(pill.dataset.cat || pill.dataset.goto); toPageStart(); haptic('light'); return; }
    if (el.closest('[data-close]') || el.id === 'overlay') { closeSheet(); return; }
    if (el.closest('[data-back]')) { goStep('cart', -1); return; }
    if (el.closest('[data-next]')) { goStep('form', 1); return; }
    if (el.closest('#cartbar')) { S.step = 'cart'; openSheet('cart'); haptic('light'); return; }
    if (el.closest('#infoBtn') || el.closest('[data-info]')) { openSheet('info'); haptic('light'); return; }
    if (el.closest('#acctBtn')) { openSheet('acct'); haptic('light'); return; }
    if (el.closest('[data-acct-register]')) { sendAction('register'); return; }
    if (el.closest('[data-acct-delete]')) { sendAction('delete_account'); return; }
    const cabZone = el.closest('[data-cab-zone]');
    if (cabZone) {
      S.cab.zone = cabZone.dataset.cabZone;
      $$('[data-cab-zone]').forEach(b => b.classList.toggle('on', b === cabZone));
      haptic('light'); return;
    }
    if (el.closest('[data-save-name]')) { saveName(); return; }
    if (el.closest('[data-save-address]')) { saveCabAddress(); return; }
    if (el.closest('[data-delete-address]')) { deleteAddress(); return; }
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
    else if (t.dataset && t.dataset.flat) S.form[t.dataset.flat] = t.value;
    else if (t.dataset && t.dataset.cab) { if (S.cab) S.cab[t.dataset.cab] = t.value; return; }
    else if (t.id === 'fCash') S.form.cash = Math.min(Number(t.value.replace(/\D/g, '')) || 0, 999999);
    else if (t.id === 'q') { filter(t.value); return; }
    else if (t.id === 'fTime') { setTime(t.value); return; }
    else return;
    saveForm(); syncForm();
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'fAddr') calcDelivery();
    if (e.target.id === 'fSaveAddr') { S.saveAddress = e.target.checked; haptic('light'); }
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
    if (sec.dataset.cat === 'promos') {   // на сторінці акцій немає страв, тож пошук її ховає
      sec.hidden = !!q || S.cat !== 'promos'; if (!sec.hidden) any = true;
      return;
    }
    let vis = 0;
    $$('.card', sec).forEach(c => {
      const it = S.menu.items[c.dataset.id];
      const own = `${it.name} ${it.description}`;   // іншою мовою шукаємо і за перекладом, і за українською назвою
      const text = LANG === 'uk' ? own : `${mt(it.name)} ${mt(it.description)} ${own}`;
      const hit = !q || text.toLowerCase().includes(q);
      c.hidden = !hit;
      if (hit) { vis++; if (q) c.classList.add('in'); }
    });
    sec.hidden = vis === 0 || (!q && sec.dataset.cat !== S.cat); if (!sec.hidden) any = true;
    const cnt = $('small', sec); if (cnt) cnt.textContent = `${vis} ${dishWord(vis)}`;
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

/* ───────── зміна мови ───────── */
function applyStatic() {   // написи з index.html: data-i18n (текст), data-i18n-aria і data-i18n-ph (атрибути)
  document.documentElement.lang = LANG;
  document.title = L('doc_title');
  $$('[data-i18n]').forEach(el => { el.textContent = L(el.dataset.i18n); });
  $$('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', L(el.dataset.i18nAria)); });
  $$('[data-i18n-ph]').forEach(el => { el.setAttribute('placeholder', L(el.dataset.i18nPh)); });
  $$('#lang button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)); });
}
function showLoadError() {
  $('#menu').innerHTML = `<div class="err-box">😕<b>${L('load_failed')}</b><p>${L('check_net')}</p><button class="cta" onclick="location.reload()">${L('reload')}</button></div>`;
}
function setLanguage(lang) {   // перемикач UK / EN: діє одразу й запам'ятовується
  if (!LANGS.includes(lang) || lang === LANG) return;
  LANG = lang;
  store.set('lang', { lang, at: BOT_SIDE });
  haptic('light');
  applyStatic();
  if (!S.menu) { if (S.failed) showLoadError(); return; }
  renderChips(); renderMenu(true); renderFoot();
  filter($('#q').value);
  updateBar(false);
  if (S.sheet) renderSheet(0);
}

function watchHours() {
  let was = null;
  setInterval(() => {
    if (!S.menu) return;
    if (was === null) was = isOpen();
    if (isOpen() === was) return;
    was = isOpen(); renderChips(); updateBar(false);
    if (S.sheet === 'cart') { if (S.step === 'form') syncForm(); else renderSheet(0); }
  }, 20000);
}

/* ───────── запуск ───────── */
async function init() {
  applyTheme(); initTelegram(); spawnEmbers(); applyStatic(); bindGlobal(); watchHours();
  try {
    const [menu, words] = await Promise.all([loadMenu(), loadWords()]);
    S.menu = menu; S.words = words;
  } catch (e) {
    S.failed = true;
    showLoadError();
    return;
  }
  if (!S.menu.delivery.zones.some(z => z.id === S.form.zone)) S.form.zone = null;
  pruneCart(); renderChips(); renderMenu(); renderFoot();
  const first = S.menu.categories[0]; if (first) showPage(first.id);
  updateBar(false);
  if (Q.get('view') === 'cart') { S.step = 'cart'; openSheet('cart'); }
  if (Q.get('view') === 'info') openSheet('info');   // служебный параметр: открыть «Доставка й оплата» (для проверки вида)
  if (Q.get('view') === 'acct') openSheet('acct');   // и кабінет
  if (Q.get('view') === 'promos') showPage('promos');   // и розділ «Акції»
  if (justOrdered) setTimeout(() => toast(L('order_sent', { n: justOrdered })), 500);
}
init();
})();
