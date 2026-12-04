/* Застосунок персоналу Mr.Grigof (кур'єр і адмін).
   Дані приходять у посиланні кнопки після «#» (на сервер сторінки вони не передаються). Дії йдуть боту через
   Telegram.WebApp.sendData: бот сам перевіряє права, стан замовлення й кожне значення.
   Усі тексти вставляються як звичайний текст (без innerHTML): в адресі чи коментарі клієнта може бути що завгодно.
   Мова перемикається без перемальовування: кожен напис — функція, яку relabel() викликає ще раз, тому набраний
   текст і відкриті розділи не губляться. */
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

/* ───────── мови: uk (типова), ru, en ─────────
   Між мітками — строгий JSON: тести перевіряють, що всі ключі є всіма мовами. */
const I18N = /*I18N-BEGIN*/{
 "uk": {
  "sub_admin": "Доставка · адмін",
  "sub_courier": "Доставка · кур'єр",
  "sub_plain": "Доставка",
  "as_of": "станом на {at}",
  "tab_orders": "Замовлення · {n}",
  "tab_couriers": "Кур'єри",
  "tab_calc": "Калькулятор",
  "tab_settings": "Налаштування",
  "tab_free": "Вільні · {n}",
  "tab_mine": "Мої · {n}",
  "tab_stats": "Підсумок",
  "open": "Відкрити ▾",
  "close": "Згорнути ▴",
  "too_long": "Занадто довгий текст",
  "open_from_bot": "Відкрийте застосунок кнопкою внизу чату з ботом",
  "send_failed": "Не вдалося надіслати",
  "not_sent": "Не надіслалось. Відкрийте застосунок кнопкою внизу чату ще раз.",
  "write_text": "Напишіть текст або виберіть готовий",
  "number_copied": "Номер скопійовано",
  "st_awaiting_payment": "⏳ Очікує оплати",
  "st_new": "🆕 Нове",
  "st_accepted": "✅ Прийнято",
  "st_cooking": "👨‍🍳 Готується",
  "st_on_the_way": "🛵 Кур'єр у дорозі",
  "st_ready": "🛍 Готове до видачі",
  "st_done": "🎉 Виконано",
  "st_canceled": "❌ Скасовано",
  "step_new": "Нове",
  "step_accepted": "Прийнято",
  "step_cooking": "Готується",
  "step_on_the_way": "В дорозі",
  "step_ready": "Готове",
  "step_done": "Виконано",
  "pay_paid": "💰 Оплачено онлайн",
  "pay_card": "💳 Переказ на картку (надходження перевіряє кафе)",
  "plus_delivery": " + доставка",
  "pay_cash_change": "💵 Готівка {total}: клієнт дасть {cash}, здача {change}",
  "pay_cash_from": "💵 Готівка {total}: клієнт дасть {cash}",
  "pay_cash_exact": "💵 Готівка {total}, без здачі",
  "pay_unknown": "уточнить кафе",
  "promo_line": "🔥 Знижка за акцією −{sum}: {name}",
  "min_one": "{lo} хв",
  "min_range": "{lo}–{hi} хв",
  "eta_at_ready": "⏱ Буде готово приблизно о {time} (час уточнило кафе{note})",
  "eta_at_way": "⏱ Орієнтовно доставимо о {time} (час уточнило кафе{note})",
  "eta_at_note": " · з них +{extra} хв додано пізніше",
  "eta_added": "⏱ Кафе додало до часу замовлення +{extra} хв",
  "eta_wait": "⏱ Приготування: {minutes} після підтвердження{note}",
  "eta_clock": "⏱ Буде готово приблизно о {clock} ({minutes} від прийняття{note})",
  "eta_extra_note": " · з них +{extra} хв додало кафе",
  "weekdays": "нд,пн,вт,ср,чт,пт,сб",
  "due_at": "{day} {date} о {time}",
  "leave_at": "Виїхати: {day} {date} о {time}",
  "client_waits": "клієнт чекає о {time}",
  "km": "км",
  "changed": "змінений склад",
  "items_cut": "Склад і коментар не вмістилися: дивіться повідомлення бота.",
  "more_orders": "Ще замовлень: {n}. Вони не вмістилися в застосунок.",
  "delivery_n": "Доставка №{n}",
  "order_n": "№{n} · {sum}",
  "your_pay": "💼 Ваша оплата: {pay}",
  "courier_pay": "💼 Кур'єру: {pay}",
  "area_unknown": "район уточнюється",
  "address_unknown": "Адресу уточніть у кафе",
  "no_address": "без адреси",
  "addr_entrance": "Парадна: {value}",
  "addr_floor": "Поверх: {value}",
  "addr_apartment": "Квартира: {value}",
  "no_free": "Вільних доставок зараз немає. Коли з'явиться нова, вона буде в групі кур'єрів.",
  "take": "✅ Забрати замовлення",
  "go": "🛵 Виїхав",
  "done": "🏁 Доставив",
  "drop": "↩️ Відмовитись",
  "confirm_delivered": "Замовлення №{n} доставлено?",
  "confirm_drop": "Відмовитись від замовлення №{n}?",
  "route": "🗺 Маршрут",
  "hint_new": "👉 Зачекайте, поки кафе підтвердить замовлення.",
  "hint_pickup": "👉 Заберіть замовлення в кафе й натисніть «🛵 Виїхав».",
  "hint_way": "👉 Доставте замовлення й натисніть «🏁 Доставив».",
  "write_cafe": "💬 Написати кафе",
  "your_message_cafe": "Ваше повідомлення кафе",
  "q_at_cafe": "Я біля кафе",
  "q_late": "Затримуюсь на 10 хв",
  "q_no_answer": "Клієнт не відповідає",
  "q_no_address": "Не можу знайти адресу",
  "q_shift_over": "Закінчив зміну",
  "q_soon": "Буду за 10 хв",
  "send_cafe": "Надіслати кафе",
  "no_mine": "У вас немає активних доставок. Заберіть замовлення на вкладці «Вільні».",
  "stat_earn_today": "мій заробіток сьогодні",
  "stat_done_today": "доставлено сьогодні",
  "stat_cash_today": "готівка за сьогодні",
  "stat_earn_week": "заробіток за 7 днів",
  "stat_done_week": "доставлено за 7 днів",
  "cash_note": "«Готівка» — сума доставлених сьогодні замовлень з оплатою готівкою: її треба здати в кафе.",
  "general_message": "Загальне повідомлення",
  "ready_in": "Буде готово через",
  "deliver_in": "Доставимо через",
  "own_minutes": "своє",
  "also_accept": "і одразу прийняти замовлення",
  "set_time": "⏱ Встановити час",
  "pick_minutes": "Виберіть хвилини: від 1 до 240",
  "plus_min": "+{n} хв",
  "minus_min": "−{n} хв",
  "sec_time": "⏱ Час",
  "sec_message": "💬 Повідомлення",
  "sec_more": "⋯ Ще",
  "time_none": "Час не вказано",
  "change_time": "Змінити час",
  "act_accepted": "✅ Прийняти замовлення",
  "act_cooking": "👨‍🍳 Почати готувати",
  "act_on_the_way": "🛵 Відправити: в дорозі",
  "act_ready": "🛍 Готове до видачі",
  "act_done": "🎉 Виконано",
  "act_canceled": "❌ Скасувати замовлення",
  "confirm_cancel": "Скасувати замовлення №{n}?",
  "confirm_done": "Замовлення №{n} виконано?",
  "courier_named": "🛵 {name}",
  "courier_none": "🛵 кур'єра ще немає",
  "pickup": "🛍 самовивіз",
  "to_client": "Клієнту",
  "to_courier": "Кур'єру",
  "unassign": "⛔ Зняти кур'єра з замовлення",
  "confirm_unassign": "Зняти кур'єра із замовлення №{n}? Воно знову стане вільним.",
  "message_text": "Текст повідомлення",
  "q_sorry": "Вибачте, трохи затримуємось 🙏",
  "q_call_back": "Не можемо додзвонитися, передзвоніть нам",
  "q_cooking": "Замовлення вже готується 👨‍🍳",
  "no_orders": "Активних замовлень немає.",
  "c_off": "вимкнений",
  "c_deleted": "Дані видалено",
  "c_registered": "📝 Зареєстрований {date}",
  "c_unregistered": "Не зареєстрований: нових доставок не бере",
  "forget": "🗑 Видалити дані кур'єра",
  "confirm_forget": "Видалити ім'я й телефон кур'єра «{name}»? Історія доставок лишиться без особистих даних, а кур'єр має зареєструватися знову.",
  "c_busy": "везе: {n}",
  "c_free": "вільний",
  "c_today": "Сьогодні: доставок {d} · заробіток {e} ₴ · готівка {cash} ₴",
  "c_week": "За 7 днів: доставок {w} · заробіток {ew} ₴",
  "write": "Написати",
  "message_courier": "Повідомлення кур'єру",
  "send": "Надіслати",
  "restore_access": "✅ Повернути доступ",
  "block_access": "🚫 Вимкнути доступ",
  "confirm_block": "Вимкнути доступ для «{name}»? Незабрані з кафе замовлення стануть вільними.",
  "no_group": "⚠️ Групу кур'єрів не налаштовано: власник має написати /couriers у групі.",
  "announce_title": "📣 Оголошення в групу кур'єрів",
  "announce_text": "Текст для всіх кур'єрів",
  "send_all": "Надіслати всім",
  "no_couriers": "Кур'єрів ще немає. Додайте людину в групу кур'єрів: вона з'явиться тут, коли натисне Start у боті.",
  "rate_title": "💼 Оплата кур'єру за доставку",
  "rate_full": "Уся вартість доставки, яку платить клієнт",
  "rate_own": "Свій тариф",
  "rate_base": "За виїзд, ₴",
  "rate_km": "За кожен розпочатий км, ₴",
  "rate_note": "Щоб платити однакову суму за будь-яку доставку, поставте 0 ₴ за км. Уже взятих замовлень зміна не чіпає.",
  "rate_save": "💾 Зберегти оплату",
  "nothing_changed": "Нічого не змінено",
  "rate_check": "Перевірте суми: база 0–5000, за км 0–500",
  "calc_title": "🧮 Порахувати доставку за адресою",
  "calc_area": "1. Район",
  "calc_address": "2. Адреса",
  "calc_placeholder": "Вулиця і номер будинку",
  "calc_button": "Порахувати",
  "calc_loading_areas": "Завантажую райони…",
  "calc_areas_failed": "Не вдалося завантажити райони. Спробувати ще",
  "calc_pick_area": "Виберіть район",
  "calc_write_address": "Напишіть вулицю і номер будинку",
  "calc_busy": "⏳ Рахую…",
  "calc_distance": "🛣 Відстань дорогою: {km} км",
  "calc_approx": " (приблизно, до вулиці)",
  "calc_client_fee": "🚚 Доставка для клієнта: {fee} ₴",
  "calc_outside": "⛔ За цією адресою кафе не доставляє.",
  "calc_map_error": "⚠️ Карта не відповіла. Спробуйте ще раз за кілька секунд.",
  "calc_no_house": "⚠️ Додайте номер будинку, наприклад: Паустовського 10.",
  "calc_not_found": "⚠️ Такої адреси на карті в цьому районі не знайшлося. Перевірте вулицю, номер і район.",
  "calc_privacy": "У карти передаються лише вулиця, номер будинку й населений пункт. Карти © OpenStreetMap.",
  "prep_title": "Стандартний час приготування, хв",
  "prep_note": "0 і 0 — не писати час для розділу. Якщо в замовленні кілька розділів, береться найдовший.",
  "prep_save": "💾 Зберегти",
  "prep_check": "Перевірте хвилини: «від» не більше «до», або обидва 0",
  "prep_one_order": "Час для одного конкретного замовлення задається на вкладці «Замовлення».",
  "no_data": "Дані не передалися. Поверніться в чат, натисніть «🔄 Оновити» й відкрийте застосунок кнопкою внизу. Якщо не допомагає, оновіть Telegram і телефон."
 },
 "ru": {
  "sub_admin": "Доставка · админ",
  "sub_courier": "Доставка · курьер",
  "sub_plain": "Доставка",
  "as_of": "на {at}",
  "tab_orders": "Заказы · {n}",
  "tab_couriers": "Курьеры",
  "tab_calc": "Калькулятор",
  "tab_settings": "Настройки",
  "tab_free": "Свободные · {n}",
  "tab_mine": "Мои · {n}",
  "tab_stats": "Итоги",
  "open": "Открыть ▾",
  "close": "Свернуть ▴",
  "too_long": "Слишком длинный текст",
  "open_from_bot": "Откройте приложение кнопкой внизу чата с ботом",
  "send_failed": "Не удалось отправить",
  "not_sent": "Не отправилось. Откройте приложение кнопкой внизу чата ещё раз.",
  "write_text": "Напишите текст или выберите готовый",
  "number_copied": "Номер скопирован",
  "st_awaiting_payment": "⏳ Ожидает оплаты",
  "st_new": "🆕 Новый",
  "st_accepted": "✅ Принят",
  "st_cooking": "👨‍🍳 Готовится",
  "st_on_the_way": "🛵 Курьер в пути",
  "st_ready": "🛍 Готов к выдаче",
  "st_done": "🎉 Выполнен",
  "st_canceled": "❌ Отменён",
  "step_new": "Новый",
  "step_accepted": "Принят",
  "step_cooking": "Готовится",
  "step_on_the_way": "В пути",
  "step_ready": "Готов",
  "step_done": "Выполнен",
  "pay_paid": "💰 Оплачено онлайн",
  "pay_card": "💳 Перевод на карту (поступление проверяет кафе)",
  "plus_delivery": " + доставка",
  "pay_cash_change": "💵 Наличные {total}: клиент даст {cash}, сдача {change}",
  "pay_cash_from": "💵 Наличные {total}: клиент даст {cash}",
  "pay_cash_exact": "💵 Наличные {total}, без сдачи",
  "pay_unknown": "уточнит кафе",
  "promo_line": "🔥 Скидка по акции −{sum}: {name}",
  "min_one": "{lo} мин",
  "min_range": "{lo}–{hi} мин",
  "eta_at_ready": "⏱ Будет готово примерно в {time} (время уточнило кафе{note})",
  "eta_at_way": "⏱ Ориентировочно доставим в {time} (время уточнило кафе{note})",
  "eta_at_note": " · из них +{extra} мин добавлено позже",
  "eta_added": "⏱ Кафе добавило ко времени заказа +{extra} мин",
  "eta_wait": "⏱ Приготовление: {minutes} после подтверждения{note}",
  "eta_clock": "⏱ Будет готово примерно в {clock} ({minutes} от принятия{note})",
  "eta_extra_note": " · из них +{extra} мин добавило кафе",
  "weekdays": "вс,пн,вт,ср,чт,пт,сб",
  "due_at": "{day} {date} в {time}",
  "leave_at": "Выехать: {day} {date} в {time}",
  "client_waits": "клиент ждёт в {time}",
  "km": "км",
  "changed": "изменён состав",
  "items_cut": "Состав и комментарий не поместились: смотрите сообщения бота.",
  "more_orders": "Ещё заказов: {n}. Они не поместились в приложение.",
  "delivery_n": "Доставка №{n}",
  "order_n": "№{n} · {sum}",
  "your_pay": "💼 Ваша оплата: {pay}",
  "courier_pay": "💼 Курьеру: {pay}",
  "area_unknown": "район уточняется",
  "address_unknown": "Адрес уточните в кафе",
  "no_address": "без адреса",
  "addr_entrance": "Парадная: {value}",
  "addr_floor": "Этаж: {value}",
  "addr_apartment": "Квартира: {value}",
  "no_free": "Свободных доставок сейчас нет. Когда появится новая, она будет в группе курьеров.",
  "take": "✅ Забрать заказ",
  "go": "🛵 Выехал",
  "done": "🏁 Доставил",
  "drop": "↩️ Отказаться",
  "confirm_delivered": "Заказ №{n} доставлен?",
  "confirm_drop": "Отказаться от заказа №{n}?",
  "route": "🗺 Маршрут",
  "hint_new": "👉 Подождите, пока кафе подтвердит заказ.",
  "hint_pickup": "👉 Заберите заказ в кафе и нажмите «🛵 Выехал».",
  "hint_way": "👉 Доставьте заказ и нажмите «🏁 Доставил».",
  "write_cafe": "💬 Написать в кафе",
  "your_message_cafe": "Ваше сообщение кафе",
  "q_at_cafe": "Я возле кафе",
  "q_late": "Задерживаюсь на 10 мин",
  "q_no_answer": "Клиент не отвечает",
  "q_no_address": "Не могу найти адрес",
  "q_shift_over": "Закончил смену",
  "q_soon": "Буду через 10 мин",
  "send_cafe": "Отправить в кафе",
  "no_mine": "У вас нет активных доставок. Заберите заказ на вкладке «Свободные».",
  "stat_earn_today": "мой заработок сегодня",
  "stat_done_today": "доставлено сегодня",
  "stat_cash_today": "наличные за сегодня",
  "stat_earn_week": "заработок за 7 дней",
  "stat_done_week": "доставлено за 7 дней",
  "cash_note": "«Наличные» — сумма доставленных сегодня заказов с оплатой наличными: их нужно сдать в кафе.",
  "general_message": "Общее сообщение",
  "ready_in": "Будет готово через",
  "deliver_in": "Доставим через",
  "own_minutes": "своё",
  "also_accept": "и сразу принять заказ",
  "set_time": "⏱ Установить время",
  "pick_minutes": "Выберите минуты: от 1 до 240",
  "plus_min": "+{n} мин",
  "minus_min": "−{n} мин",
  "sec_time": "⏱ Время",
  "sec_message": "💬 Сообщение",
  "sec_more": "⋯ Ещё",
  "time_none": "Время не указано",
  "change_time": "Изменить время",
  "act_accepted": "✅ Принять заказ",
  "act_cooking": "👨‍🍳 Начать готовить",
  "act_on_the_way": "🛵 Отправить: в пути",
  "act_ready": "🛍 Готов к выдаче",
  "act_done": "🎉 Выполнен",
  "act_canceled": "❌ Отменить заказ",
  "confirm_cancel": "Отменить заказ №{n}?",
  "confirm_done": "Заказ №{n} выполнен?",
  "courier_named": "🛵 {name}",
  "courier_none": "🛵 курьера ещё нет",
  "pickup": "🛍 самовывоз",
  "to_client": "Клиенту",
  "to_courier": "Курьеру",
  "unassign": "⛔ Снять курьера с заказа",
  "confirm_unassign": "Снять курьера с заказа №{n}? Он снова станет свободным.",
  "message_text": "Текст сообщения",
  "q_sorry": "Извините, немного задерживаемся 🙏",
  "q_call_back": "Не можем дозвониться, перезвоните нам",
  "q_cooking": "Заказ уже готовится 👨‍🍳",
  "no_orders": "Активных заказов нет.",
  "c_off": "отключён",
  "c_deleted": "Данные удалены",
  "c_registered": "📝 Зарегистрирован {date}",
  "c_unregistered": "Не зарегистрирован: новые доставки не берёт",
  "forget": "🗑 Удалить данные курьера",
  "confirm_forget": "Удалить имя и телефон курьера «{name}»? История доставок останется без личных данных, а курьер должен зарегистрироваться заново.",
  "c_busy": "везёт: {n}",
  "c_free": "свободен",
  "c_today": "Сегодня: доставок {d} · заработок {e} ₴ · наличные {cash} ₴",
  "c_week": "За 7 дней: доставок {w} · заработок {ew} ₴",
  "write": "Написать",
  "message_courier": "Сообщение курьеру",
  "send": "Отправить",
  "restore_access": "✅ Вернуть доступ",
  "block_access": "🚫 Отключить доступ",
  "confirm_block": "Отключить доступ для «{name}»? Не забранные из кафе заказы станут свободными.",
  "no_group": "⚠️ Группа курьеров не настроена: владелец должен написать /couriers в группе.",
  "announce_title": "📣 Объявление в группу курьеров",
  "announce_text": "Текст для всех курьеров",
  "send_all": "Отправить всем",
  "no_couriers": "Курьеров ещё нет. Добавьте человека в группу курьеров: он появится здесь, когда нажмёт Start в боте.",
  "rate_title": "💼 Оплата курьеру за доставку",
  "rate_full": "Вся стоимость доставки, которую платит клиент",
  "rate_own": "Свой тариф",
  "rate_base": "За выезд, ₴",
  "rate_km": "За каждый начатый км, ₴",
  "rate_note": "Чтобы платить одинаковую сумму за любую доставку, поставьте 0 ₴ за км. Уже взятых заказов изменение не касается.",
  "rate_save": "💾 Сохранить оплату",
  "nothing_changed": "Ничего не изменено",
  "rate_check": "Проверьте суммы: база 0–5000, за км 0–500",
  "calc_title": "🧮 Посчитать доставку по адресу",
  "calc_area": "1. Район",
  "calc_address": "2. Адрес",
  "calc_placeholder": "Улица и номер дома",
  "calc_button": "Посчитать",
  "calc_loading_areas": "Загружаю районы…",
  "calc_areas_failed": "Не удалось загрузить районы. Попробовать ещё",
  "calc_pick_area": "Выберите район",
  "calc_write_address": "Напишите улицу и номер дома",
  "calc_busy": "⏳ Считаю…",
  "calc_distance": "🛣 Расстояние по дороге: {km} км",
  "calc_approx": " (примерно, до улицы)",
  "calc_client_fee": "🚚 Доставка для клиента: {fee} ₴",
  "calc_outside": "⛔ По этому адресу кафе не доставляет.",
  "calc_map_error": "⚠️ Карта не ответила. Попробуйте ещё раз через несколько секунд.",
  "calc_no_house": "⚠️ Добавьте номер дома, например: Паустовского 10.",
  "calc_not_found": "⚠️ Такого адреса на карте в этом районе не нашлось. Проверьте улицу, номер и район.",
  "calc_privacy": "В карты передаются только улица, номер дома и населённый пункт. Карты © OpenStreetMap.",
  "prep_title": "Стандартное время приготовления, мин",
  "prep_note": "0 и 0 — не писать время для раздела. Если в заказе несколько разделов, берётся самый долгий.",
  "prep_save": "💾 Сохранить",
  "prep_check": "Проверьте минуты: «от» не больше «до», или оба 0",
  "prep_one_order": "Время для одного конкретного заказа задаётся на вкладке «Заказы».",
  "no_data": "Данные не передались. Вернитесь в чат, нажмите «🔄 Обновить» и откройте приложение кнопкой внизу. Если не помогает, обновите Telegram и телефон."
 },
 "en": {
  "sub_admin": "Delivery · admin",
  "sub_courier": "Delivery · courier",
  "sub_plain": "Delivery",
  "as_of": "as of {at}",
  "tab_orders": "Orders · {n}",
  "tab_couriers": "Couriers",
  "tab_calc": "Calculator",
  "tab_settings": "Settings",
  "tab_free": "Free · {n}",
  "tab_mine": "Mine · {n}",
  "tab_stats": "Summary",
  "open": "Open ▾",
  "close": "Close ▴",
  "too_long": "The text is too long",
  "open_from_bot": "Open the app with the button at the bottom of the bot chat",
  "send_failed": "Could not send",
  "not_sent": "Not sent. Open the app again with the button at the bottom of the chat.",
  "write_text": "Write a text or pick a ready one",
  "number_copied": "Number copied",
  "st_awaiting_payment": "⏳ Awaiting payment",
  "st_new": "🆕 New",
  "st_accepted": "✅ Accepted",
  "st_cooking": "👨‍🍳 Cooking",
  "st_on_the_way": "🛵 On the way",
  "st_ready": "🛍 Ready for pickup",
  "st_done": "🎉 Done",
  "st_canceled": "❌ Canceled",
  "step_new": "New",
  "step_accepted": "Accepted",
  "step_cooking": "Cooking",
  "step_on_the_way": "On the way",
  "step_ready": "Ready",
  "step_done": "Done",
  "pay_paid": "💰 Paid online",
  "pay_card": "💳 Card transfer (the cafe checks the payment)",
  "plus_delivery": " + delivery",
  "pay_cash_change": "💵 Cash {total}: client gives {cash}, change {change}",
  "pay_cash_from": "💵 Cash {total}: client gives {cash}",
  "pay_cash_exact": "💵 Cash {total}, exact amount",
  "pay_unknown": "the cafe will confirm",
  "promo_line": "🔥 Special offer −{sum}: {name}",
  "min_one": "{lo} min",
  "min_range": "{lo}–{hi} min",
  "eta_at_ready": "⏱ Ready at about {time} (time set by the cafe{note})",
  "eta_at_way": "⏱ Delivery at about {time} (time set by the cafe{note})",
  "eta_at_note": " · incl. +{extra} min added later",
  "eta_added": "⏱ The cafe added +{extra} min to the order time",
  "eta_wait": "⏱ Preparation: {minutes} after confirmation{note}",
  "eta_clock": "⏱ Ready at about {clock} ({minutes} from acceptance{note})",
  "eta_extra_note": " · incl. +{extra} min added by the cafe",
  "weekdays": "Sun,Mon,Tue,Wed,Thu,Fri,Sat",
  "due_at": "{day} {date} at {time}",
  "leave_at": "Leave: {day} {date} at {time}",
  "client_waits": "the client expects it at {time}",
  "km": "km",
  "changed": "changed ingredients",
  "items_cut": "Items and comment did not fit: see the bot messages.",
  "more_orders": "{n} more orders did not fit into the app.",
  "delivery_n": "Delivery #{n}",
  "order_n": "#{n} · {sum}",
  "your_pay": "💼 Your pay: {pay}",
  "courier_pay": "💼 Courier pay: {pay}",
  "area_unknown": "area to be confirmed",
  "address_unknown": "Ask the cafe for the address",
  "no_address": "no address",
  "addr_entrance": "Entrance: {value}",
  "addr_floor": "Floor: {value}",
  "addr_apartment": "Apartment: {value}",
  "no_free": "No free deliveries right now. A new one will show up in the courier group.",
  "take": "✅ Take the order",
  "go": "🛵 On the way",
  "done": "🏁 Delivered",
  "drop": "↩️ Give it up",
  "confirm_delivered": "Was order #{n} delivered?",
  "confirm_drop": "Give up order #{n}?",
  "route": "🗺 Route",
  "hint_new": "👉 Wait for the cafe to confirm the order.",
  "hint_pickup": "👉 Pick the order up at the cafe and press “🛵 On the way”.",
  "hint_way": "👉 Deliver the order and press “🏁 Delivered”.",
  "write_cafe": "💬 Message the cafe",
  "your_message_cafe": "Your message to the cafe",
  "q_at_cafe": "I am at the cafe",
  "q_late": "I am 10 min late",
  "q_no_answer": "The client does not answer",
  "q_no_address": "I cannot find the address",
  "q_shift_over": "My shift is over",
  "q_soon": "I will be there in 10 min",
  "send_cafe": "Send to the cafe",
  "no_mine": "You have no active deliveries. Take an order on the “Free” tab.",
  "stat_earn_today": "my earnings today",
  "stat_done_today": "delivered today",
  "stat_cash_today": "cash today",
  "stat_earn_week": "earnings in 7 days",
  "stat_done_week": "delivered in 7 days",
  "cash_note": "“Cash” is the total of today's delivered cash orders: hand it in at the cafe.",
  "general_message": "General message",
  "ready_in": "Ready in",
  "deliver_in": "Delivery in",
  "own_minutes": "other",
  "also_accept": "and accept the order right away",
  "set_time": "⏱ Set the time",
  "pick_minutes": "Pick minutes: from 1 to 240",
  "plus_min": "+{n} min",
  "minus_min": "−{n} min",
  "sec_time": "⏱ Time",
  "sec_message": "💬 Message",
  "sec_more": "⋯ More",
  "time_none": "No time set",
  "change_time": "Change time",
  "act_accepted": "✅ Accept the order",
  "act_cooking": "👨‍🍳 Start cooking",
  "act_on_the_way": "🛵 Send out: on the way",
  "act_ready": "🛍 Ready for pickup",
  "act_done": "🎉 Done",
  "act_canceled": "❌ Cancel the order",
  "confirm_cancel": "Cancel order #{n}?",
  "confirm_done": "Is order #{n} done?",
  "courier_named": "🛵 {name}",
  "courier_none": "🛵 no courier yet",
  "pickup": "🛍 pickup",
  "to_client": "To the client",
  "to_courier": "To the courier",
  "unassign": "⛔ Remove the courier",
  "confirm_unassign": "Remove the courier from order #{n}? It will be free again.",
  "message_text": "Message text",
  "q_sorry": "Sorry, we are running a bit late 🙏",
  "q_call_back": "We cannot reach you, please call us back",
  "q_cooking": "Your order is being cooked 👨‍🍳",
  "no_orders": "No active orders.",
  "c_off": "turned off",
  "c_deleted": "Details deleted",
  "c_registered": "📝 Signed up {date}",
  "c_unregistered": "Not signed up: takes no new deliveries",
  "forget": "🗑 Delete courier data",
  "confirm_forget": "Delete the name and phone of courier “{name}”? The delivery history stays without personal data, and the courier has to sign up again.",
  "c_busy": "carrying: {n}",
  "c_free": "free",
  "c_today": "Today: deliveries {d} · earned {e} ₴ · cash {cash} ₴",
  "c_week": "7 days: deliveries {w} · earned {ew} ₴",
  "write": "Message",
  "message_courier": "Message to the courier",
  "send": "Send",
  "restore_access": "✅ Restore access",
  "block_access": "🚫 Turn access off",
  "confirm_block": "Turn access off for “{name}”? Orders not yet picked up will become free.",
  "no_group": "⚠️ The courier group is not set up: the owner must send /couriers in the group.",
  "announce_title": "📣 Announcement to the courier group",
  "announce_text": "Text for all couriers",
  "send_all": "Send to everyone",
  "no_couriers": "No couriers yet. Add a person to the courier group: they appear here after pressing Start in the bot.",
  "rate_title": "💼 Courier pay per delivery",
  "rate_full": "The whole delivery fee the client pays",
  "rate_own": "Own rate",
  "rate_base": "Per trip, ₴",
  "rate_km": "Per started km, ₴",
  "rate_note": "For the same pay on every delivery set 0 ₴ per km. Orders already taken do not change.",
  "rate_save": "💾 Save the pay",
  "nothing_changed": "Nothing changed",
  "rate_check": "Check the amounts: base 0–5000, per km 0–500",
  "calc_title": "🧮 Calculate delivery by address",
  "calc_area": "1. Area",
  "calc_address": "2. Address",
  "calc_placeholder": "Street and house number",
  "calc_button": "Calculate",
  "calc_loading_areas": "Loading areas…",
  "calc_areas_failed": "Could not load the areas. Try again",
  "calc_pick_area": "Pick an area",
  "calc_write_address": "Write the street and house number",
  "calc_busy": "⏳ Calculating…",
  "calc_distance": "🛣 Road distance: {km} km",
  "calc_approx": " (approximate, to the street)",
  "calc_client_fee": "🚚 Delivery fee for the client: {fee} ₴",
  "calc_outside": "⛔ The cafe does not deliver to this address.",
  "calc_map_error": "⚠️ The map did not answer. Try again in a few seconds.",
  "calc_no_house": "⚠️ Add the house number, for example: Паустовського 10.",
  "calc_not_found": "⚠️ No such address on the map in this area. Check the street, number and area.",
  "calc_privacy": "Only the street, house number and town are sent to the maps. Maps © OpenStreetMap.",
  "prep_title": "Standard preparation time, min",
  "prep_note": "0 and 0 hides the time for a section. With several sections in an order the longest one counts.",
  "prep_save": "💾 Save",
  "prep_check": "Check the minutes: “from” not above “to”, or both 0",
  "prep_one_order": "The time of a single order is set on the “Orders” tab.",
  "no_data": "No data received. Go back to the chat, press “🔄 Refresh” and open the app with the button below. If that does not help, update Telegram and your phone."
 }
}/*I18N-END*/;

const LANGS = ['uk', 'ru', 'en'];
const LANG_KEY = 'mg_staff_lang';
let LANG = 'uk';
const t = (key, vars) => {
  const text = I18N[LANG][key];
  return vars ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole)) : text;
};
const T = (key, vars) => () => t(key, vars); // напис, який перекладеться після зміни мови

// Мова з бота (D.lg) діє, доки людина не обрала іншу тут. Свій вибір живе, поки мову не змінять у боті (D.lv).
const botSide = () => (D && D.lg ? `${D.lg}:${D.lv}` : '');
function startLanguage() {
  let own = null;
  try { own = JSON.parse(localStorage.getItem(LANG_KEY)); } catch (e) { /* сховище недоступне */ }
  if (own && LANGS.includes(own.lang)) {
    if (!D || own.at === botSide()) return own.lang;
    try { localStorage.removeItem(LANG_KEY); } catch (e) { /* ignore */ }
  }
  return D && LANGS.includes(D.lg) ? D.lg : 'uk';
}
function relabel() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.currentNode; node; node = walker.nextNode()) {
    if (node.live) node.textContent = node.live();
    for (const [key, value] of Object.entries(node.liveAttrs || {})) node.setAttribute(key, value());
  }
  document.documentElement.lang = LANG;
  [...document.getElementById('langs').children].forEach((b) => b.setAttribute('aria-pressed', String(b.value === LANG)));
}
function setLanguage(lang) {
  LANG = lang;
  try { localStorage.setItem(LANG_KEY, JSON.stringify({ at: botSide(), lang })); } catch (e) { /* ignore */ }
  relabel();
}

function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (typeof value === 'function') {
      node.liveAttrs = { ...node.liveAttrs, [key]: value };
      node.setAttribute(key, value());
    } else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false || kid === '') continue;
    if (typeof kid === 'function') {
      const text = document.createTextNode(kid());
      text.live = kid;
      node.append(text);
    } else node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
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
  if (new TextEncoder().encode(json).length > 4096) { toast(t('too_long')); return; }
  if (!tg || !tg.sendData) { toast(t('open_from_bot')); return; }
  sending = true;
  haptic('medium');
  try { tg.sendData(json); } catch (e) { sending = false; toast(t('send_failed')); return; }
  // Telegram закриває застосунок одразу після sendData; якщо вікно живе — надсилання не пройшло
  setTimeout(() => { sending = false; toast(t('not_sent')); }, 4000);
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
// quick — ключі готових фраз: у поле потрапляє фраза тією мовою, яка зараз на екрані
function messageBox(placeholder, quick, targets) {
  const area = el('textarea', { rows: '2', maxlength: '500', placeholder: T(placeholder) });
  const text = () => {
    const value = area.value.trim();
    if (!value) toast(t('write_text'));
    return value;
  };
  return el('div', { class: 'msg' },
    quick.length ? el('div', { class: 'chips' }, quick.map((key) =>
      el('button', { type: 'button', class: 'chip', onclick: () => { area.value = t(key); haptic(); } }, T(key)))) : null,
    area,
    el('div', { class: 'row' }, targets.map(([label, make]) =>
      button(T(label), '', () => { const value = text(); if (value) send(make(value)); }))));
}
const grn = (amount) => (amount === null || amount === undefined ? t('pay_unknown') : `${amount} ₴`);
// оплата, час і дата приходять без слів (bot/staff_data.py, bot/prep.py eta_info): речення складаємо тут
function payText(p) {
  if (p[0] !== 'cash') return t(`pay_${p[0]}`);
  const [, payable, noFee, from] = p;
  const total = `${payable} ₴${noFee ? t('plus_delivery') : ''}`;
  if (from && !noFee) return t('pay_cash_change', { total, cash: `${from} ₴`, change: `${from - payable} ₴` });
  return from ? t('pay_cash_from', { total, cash: `${from} ₴` }) : t('pay_cash_exact', { total });
}
const minutes = (lo, hi) => t(lo === hi ? 'min_one' : 'min_range', { lo, hi });
function timeText(info) {
  const kind = info[0];
  const extra = info[info.length - 1];
  if (kind === 'added') return t('eta_added', { extra });
  if (kind === 'at') {
    return t(info[1] ? 'eta_at_way' : 'eta_at_ready', { time: info[2], note: extra ? t('eta_at_note', { extra }) : '' });
  }
  const note = extra ? t('eta_extra_note', { extra }) : '';
  if (kind === 'wait') return t('eta_wait', { minutes: minutes(info[1], info[2]), note });
  return t('eta_clock', { clock: info[1], minutes: minutes(info[2], info[3]), note });
}
function dueText(due, key = 'due_at') {
  const [date, time] = due.split(' ');
  const [year, month, day] = date.split('-');
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `⏰ ${t(key, { day: t('weekdays').split(',')[weekday], date: `${day}.${month}`, time })}`;
}
const payLine = (o, kind) => line(() => payText(o.pay), kind);
const dueLine = (o) => line(o.due && (() => dueText(o.due)), 'warn');
// кур'єрові важливо, коли виїхати (рахує бот: leave); час клієнта — дрібніше під ним
const leaveLines = (o) => (o.leave ? [line(() => dueText(o.leave, 'leave_at'), 'warn'),
  line(() => t('client_waits', { time: o.due.split(' ')[1] }), 'muted')] : dueLine(o));
const timeLine = (o, kind) => line(o.t && (() => timeText(o.t)), kind || 'muted');
const badge = (o) => el('span', { class: `badge s-${o.st}` }, T(`st_${o.st}`));
const line = (text, kind) => (text ? el('div', { class: `line ${kind || ''}` }, text) : null);
const empty = (icon, text) => el('div', { class: 'empty' }, el('div', { class: 'big' }, icon), el('p', {}, text));
const section = (title, ...kids) => el('div', { class: 'section' }, el('h3', {}, title), ...kids);
const fold = (title, ...kids) => el('details', { class: 'fold' }, el('summary', {}, title), el('div', {}, ...kids));
// смужка кроків: де зараз замовлення (у самовивозу замість «в дорозі» — «готове»)
function progress(o) {
  const steps = ['new', 'accepted', 'cooking', o.d === 0 ? 'ready' : 'on_the_way', 'done'];
  const now = steps.indexOf(o.st);
  return el('ol', { class: 'steps' }, steps.map((step, i) => el('li', {
    class: i < now ? 'past' : i === now ? 'now' : '', 'aria-current': i === now ? 'step' : false,
  }, T(`step_${step}`))));
}
// знижка за акцією: [сума, назва] (назва акції, як і страв, лишається українською)
const promoLine = (o) => line(o.promo && (() => t('promo_line', { sum: `${o.promo[0]} ₴`, name: o.promo[1] })), 'strong');
function itemsList(o) {
  if (o.cut) return line(T('items_cut'), 'muted');
  if (!o.items || !o.items.length) return null;
  return el('ul', { class: 'items' }, o.items.map(([name, qty, changed]) =>
    el('li', {}, () => `${name}${changed ? ` (${t('changed')})` : ''} × ${qty}`)));
}
function phoneRow(tel) {
  const clean = String(tel).replace(/[^\d+]/g, '');
  return el('div', { class: 'row' },
    el('a', { class: 'btn', href: `tel:${clean}` }, `📞 ${tel}`),
    button('📋', 'narrow', () => {
      if (!navigator.clipboard) { toast(tel); return; }
      navigator.clipboard.writeText(clean).then(() => toast(t('number_copied')), () => toast(tel));
    }));
}
// парадна, поверх і квартира — одним рядком під адресою (їх отримують лише адмін і кур'єр, який забрав)
const flatText = (parts) => ['entrance', 'floor', 'apartment']
  .map((key, i) => (parts[i] ? t(`addr_${key}`, { value: parts[i] }) : '')).filter(Boolean).join(' · ');
const flatLine = (o) => line(o.flat && (() => `🏢 ${flatText(o.flat)}`), 'strong');
function openMap(o) {
  const street = o.adr.split(/,\s*(?=кв|під|парадн|поверх|домофон)/i)[0];
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${street}, ${o.city}`)}`;
  if (tg && tg.openLink) tg.openLink(url); else window.open(url, '_blank', 'noopener');
}
const place = (o) => (o.z || o.km ? () => [o.z, o.km ? `${o.km} ${t('km')}` : ''].filter(Boolean).join(' · ') : '');
const hidden = () => (D.more ? line(T('more_orders', { n: D.more }), 'warn') : null);

/* ───────── кур'єр ───────── */
function freeView() {
  if (!D.free.length) return [empty('☕', T('no_free')), hidden()];
  return [D.free.map((o) => el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, T('delivery_n', { n: o.id })), badge(o)),
    line(() => `📍 ${o.z || o.km ? place(o)() : t('area_unknown')}`, 'strong'),
    line(() => t('your_pay', { pay: grn(o.earn) }), 'earn'),
    payLine(o), leaveLines(o), timeLine(o),
    button(T('take'), 'primary wide', () => send({ a: 'take', o: o.id })))), hidden()];
}

const HINTS = { new: 'hint_new', accepted: 'hint_pickup', cooking: 'hint_pickup', on_the_way: 'hint_way' };

function myOrder(o) {
  const actions = [];
  if (o.st === 'accepted' || o.st === 'cooking') {
    actions.push(button(T('go'), 'primary', () => send({ a: 'go', o: o.id })));
  }
  if (o.st === 'on_the_way') {
    actions.push(button(T('done'), 'primary', () =>
      ask(t('confirm_delivered', { n: o.id }), () => send({ a: 'done', o: o.id }))));
  } else {
    actions.push(button(T('drop'), 'ghost', () =>
      ask(t('confirm_drop', { n: o.id }), () => send({ a: 'drop', o: o.id }))));
  }
  return el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, T('delivery_n', { n: o.id })), badge(o)),
    progress(o),
    HINTS[o.st] ? el('div', { class: 'hint' }, T(HINTS[o.st])) : null,
    el('div', { class: 'address' }, o.adr || T('address_unknown')),
    flatLine(o),
    line(place(o), 'muted'),
    line(() => t('your_pay', { pay: grn(o.earn) }), 'earn'),
    el('div', { class: 'row' }, o.adr ? button(T('route'), '', () => openMap(o)) : null),
    phoneRow(o.tel),
    payLine(o, 'pay'), leaveLines(o), timeLine(o),
    itemsList(o), promoLine(o), line(o.c && `💬 ${o.c}`, 'note'),
    el('div', { class: 'row actions' }, actions),
    el('details', { class: 'sub' }, el('summary', {}, T('write_cafe')),
      messageBox('your_message_cafe', ['q_at_cafe', 'q_late', 'q_no_answer', 'q_no_address'],
        [['send_cafe', (text) => ({ a: 'msg_cafe', o: o.id, t: text })]])));
}
const mineView = () => (D.mine.length ? [D.mine.map(myOrder), hidden()] : [empty('🛵', T('no_mine')), hidden()]);

const statCard = (value, label) => el('div', { class: 'stat' }, el('b', {}, value), el('span', {}, label));
function statsView() {
  return [
    el('div', { class: 'stats' },
      statCard(`${D.stat.e} ₴`, T('stat_earn_today')),
      statCard(D.stat.d, T('stat_done_today')),
      statCard(`${D.stat.cash} ₴`, T('stat_cash_today')),
      statCard(`${D.stat.ew} ₴`, T('stat_earn_week')),
      statCard(D.stat.w, T('stat_done_week'))),
    line(T('cash_note'), 'muted'),
    el('article', { class: 'card' }, el('div', { class: 'head' }, el('b', {}, T('write_cafe'))),
      messageBox('general_message', ['q_at_cafe', 'q_shift_over', 'q_soon'],
        [['send_cafe', (text) => ({ a: 'msg_cafe', t: text })]])),
  ];
}

/* ───────── адмін ───────── */
function minutePicker(o) {
  let picked = 0;
  const own = el('input', { type: 'number', inputmode: 'numeric', min: '1', max: '240', placeholder: T('own_minutes') });
  const chips = MINUTES.map((m) => el('button', { type: 'button', class: 'chip', onclick: (e) => {
    picked = m;
    own.value = '';
    chips.forEach((c) => c.classList.toggle('on', c === e.currentTarget));
    haptic();
  } }, T('min_one', { lo: m })));
  own.addEventListener('input', () => chips.forEach((c) => c.classList.remove('on')));
  const accept = o.st === 'new' ? el('input', { type: 'checkbox', checked: true }) : null;
  const set = button(T('set_time'), 'primary wide', () => {
    const value = own.value !== '' ? Number(own.value) : picked;
    if (!Number.isInteger(value) || value < 1 || value > 240) { toast(t('pick_minutes')); return; }
    send({ a: 'ready', o: o.id, v: value, acc: Boolean(accept && accept.checked) });
  });
  return [el('h3', {}, T(o.st === 'on_the_way' ? 'deliver_in' : 'ready_in')),
    el('div', { class: 'chips' }, chips, own),
    accept ? el('label', { class: 'check' }, accept, el('span', {}, T('also_accept'))) : null,
    set,
    el('div', { class: 'row' }, [-5, 5, 10, 15].map((d) =>
      button(T(d > 0 ? 'plus_min' : 'minus_min', { n: Math.abs(d) }), '', () => send({ a: 'extra', o: o.id, v: d }))))];
}

// один рядок із поточним часом і кнопка; вибір хвилин з'являється лише після неї
function timeSection(o) {
  const picker = el('div', { class: 'picker', hidden: true }, minutePicker(o));
  const change = button(T('change_time'), 'wide', () => { picker.hidden = false; change.hidden = true; haptic(); });
  return fold(T('sec_time'), o.t ? timeLine(o, 'strong') : line(T('time_none'), 'muted'), change, picker);
}

// одна велика кнопка наступного кроку; скасування — окремо, непомітніше й з підтвердженням
function statusButtons(o) {
  return o.next.map((value) => {
    const run = () => send({ a: 'status', o: o.id, v: value });
    if (value === 'canceled') {
      return button(T('act_canceled'), 'cancel', () => ask(t('confirm_cancel', { n: o.id }), run));
    }
    return button(T(`act_${value}`), 'primary wide big', value === 'done'
      ? () => ask(t('confirm_done', { n: o.id }), run) : run);
  });
}

function adminOrder(o, opened) {
  const courier = o.d ? (o.cour ? `🛵 ${o.cour}` : T('courier_none')) : T('pickup');
  const targets = [['to_client', (text) => ({ a: 'msg_client', o: o.id, t: text })]];
  if (o.cid) targets.push(['to_courier', (text) => ({ a: 'msg_courier', o: o.id, t: text })]);
  const more = [
    o.d ? line(() => t('courier_pay', { pay: grn(o.earn) }), 'muted') : null,
    o.cid && o.open ? button(T('unassign'), 'danger wide', () =>
      ask(t('confirm_unassign', { n: o.id }), () => send({ a: 'unassign', o: o.id }))) : null,
  ].filter(Boolean);
  return el('details', { class: `card order s-${o.st}`, open: opened },
    el('summary', { 'data-open': T('open'), 'data-close': T('close') },
      el('div', { class: 'head' }, el('b', {}, T('order_n', { n: o.id, sum: o.sum })), badge(o)),
      line(courier, o.d && !o.cour ? 'warn' : 'muted'),
      dueLine(o),
      o.t ? el('div', { class: 'when-closed' }, timeLine(o)) : null,
      progress(o)),
    el('div', { class: 'what' },
      itemsList(o), promoLine(o), line(o.c && `💬 ${o.c}`, 'note'),
      o.d ? el('div', { class: 'address' }, o.adr || T('no_address')) : null,
      o.d ? flatLine(o) : null,
      line(o.d && place(o), 'muted'),
      payLine(o, 'pay'),
      line(o.who && `👤 ${o.who}`),
      phoneRow(o.tel)),
    statusButtons(o),
    o.eta ? timeSection(o) : null,
    fold(T('sec_message'), messageBox('message_text', ['q_sorry', 'q_call_back', 'q_cooking'], targets)),
    more.length ? fold(T('sec_more'), more) : null);
}
const ordersView = () => (D.orders.length
  ? [D.orders.map((o) => adminOrder(o, D.orders.length === 1)), hidden()]
  : [empty('✨', T('no_orders')), hidden()]);

// c.n порожнє — дані кур'єра видалено, лишилась лише заборона доступу
function courierCard(c) {
  const name = c.n || T('c_deleted');
  const asked = () => c.n || t('c_deleted');
  return el('details', { class: 'card' },
    el('summary', { 'data-open': T('open'), 'data-close': T('close') },
      el('div', { class: 'head' }, el('b', {}, name), c.off ? el('span', { class: 'badge s-canceled' }, T('c_off'))
        : el('span', { class: 'badge' }, c.a ? T('c_busy', { n: c.a }) : T('c_free'))),
      line(T('c_today', c), 'muted'),
      line(T('c_week', c), 'muted')),
    c.n ? line(c.reg ? T('c_registered', { date: c.reg }) : T('c_unregistered'), c.reg ? 'muted' : 'warn') : null,
    c.tel ? phoneRow(c.tel) : null,
    section(T('write'), messageBox('message_courier', [], [['send', (text) => ({ a: 'msg_courier', u: c.id, t: text })]])),
    c.off
      ? button(T('restore_access'), 'primary wide', () => send({ a: 'block', u: c.id, v: false }))
      : button(T('block_access'), 'danger wide', () =>
        ask(t('confirm_block', { name: asked() }), () => send({ a: 'block', u: c.id, v: true }))),
    c.n ? button(T('forget'), 'cancel', () =>
      ask(t('confirm_forget', { name: c.n }), () => send({ a: 'forget', u: c.id }))) : null);
}
function couriersView() {
  return [
    D.grp ? null : line(T('no_group'), 'warn'),
    el('article', { class: 'card' }, el('div', { class: 'head' }, el('b', {}, T('announce_title'))),
      messageBox('announce_text', [], [['send_all', (text) => ({ a: 'announce', t: text })]])),
    D.couriers.length ? D.couriers.map(courierCard) : empty('🛵', T('no_couriers')),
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
  const save = button(T('rate_save'), 'primary wide', () => {
    if (full.checked) {
      if (!D.rate) { toast(t('nothing_changed')); return; }
      send({ a: 'payrate', v: null });
      return;
    }
    const a = base.value === '' ? NaN : Number(base.value);
    const b = perKm.value === '' ? NaN : Number(perKm.value);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a > 5000 || b < 0 || b > 500) {
      toast(t('rate_check')); return;
    }
    send({ a: 'payrate', v: { base: a, per_km: b } });
  });
  return el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, T('rate_title'))),
    el('label', { class: 'check' }, full, el('span', {}, T('rate_full'))),
    el('label', { class: 'check' }, own, el('span', {}, T('rate_own'))),
    el('div', { class: 'prep' }, el('span', {}, T('rate_base')), base),
    el('div', { class: 'prep' }, el('span', {}, T('rate_km')), perKm),
    line(T('rate_note'), 'muted'),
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
  const zones = el('div', { class: 'chips' }, line(T('calc_loading_areas'), 'muted'));
  const address = el('input', { type: 'text', class: 'full', maxlength: '200', autocomplete: 'off', enterkeyhint: 'search', placeholder: T('calc_placeholder') });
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
      zones.replaceChildren(button(T('calc_areas_failed'), '', loadZones));
    }
  };
  let busy = false;
  const run = async () => {
    if (busy) return;
    if (!zone) { toast(t('calc_pick_area')); return; }
    if (!address.value.trim()) { toast(t('calc_write_address')); return; }
    busy = true;
    address.blur();
    say(line(T('calc_busy'), 'muted'));
    const rules = await loadDeliveryRules();
    const found = await window.MGDelivery.quote(rules, zone, address.value);
    busy = false;
    if (found.status === 'ok') {
      const z = rules.zones.find((x) => x.id === zone);
      const typed = address.value;
      const share = courierShare(found.fee, found.km);
      say(
        line(`📍 ${found.found || typed}`, 'strong'),
        line(() => t('calc_distance', { km: found.km }) + (found.approx ? t('calc_approx') : '')),
        line(T('calc_client_fee', { fee: found.fee }), 'pay'),
        line(() => t(D.r === 'a' ? 'courier_pay' : 'your_pay', { pay: grn(share) }), 'earn'),
        button(T('route'), 'wide', () => openMap({ adr: typed, city: z.city || 'Одеса' })));
    } else if (found.status === 'outside') {
      say(line(T('calc_outside'), 'warn'));
    } else if (found.status === 'error') {
      say(line(T('calc_map_error'), 'warn'));
    } else {
      say(line(T(found.noHouse ? 'calc_no_house' : 'calc_not_found'), 'warn'));
    }
  };
  address.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  loadZones();
  return [el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, T('calc_title'))),
    line(T('calc_area'), 'muted'), zones,
    line(T('calc_address'), 'muted'), address,
    button(T('calc_button'), 'primary wide', run), result),
  line(T('calc_privacy'), 'muted')];
}

function prepView() {
  const rows = D.prep.map(([id, title, low, high]) => {
    const input = (value) => el('input', { type: 'number', inputmode: 'numeric', min: '0', max: '180', value: String(value) });
    const from = input(low);
    const to = input(high);
    return { id, low, high, from, to, node: el('div', { class: 'prep' }, el('span', {}, title), from, el('i', {}, '–'), to) };
  });
  const save = button(T('prep_save'), 'primary wide', () => {
    const changed = {};
    for (const r of rows) {
      const a = r.from.value === '' ? NaN : Number(r.from.value);
      const b = r.to.value === '' ? NaN : Number(r.to.value);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b > 180 || a > b || (a === 0) !== (b === 0)) {
        toast(t('prep_check')); return;
      }
      if (a !== r.low || b !== r.high) changed[r.id] = [a, b];
    }
    if (!Object.keys(changed).length) { toast(t('nothing_changed')); return; }
    send({ a: 'prep', v: changed });
  });
  return [payCard(), el('article', { class: 'card' },
    el('div', { class: 'head' }, el('b', {}, T('prep_title'))),
    line(T('prep_note'), 'muted'),
    rows.map((r) => r.node), save),
  line(T('prep_one_order'), 'muted')];
}

/* ───────── сторінка ───────── */
function tabsFor() {
  if (D.r === 'a') {
    return [['orders', T('tab_orders', { n: D.orders.length + (D.more || 0) }), ordersView],
      ['couriers', T('tab_couriers'), couriersView], ['calc', T('tab_calc'), calcView],
      ['prep', T('tab_settings'), prepView]];
  }
  return [['free', T('tab_free', { n: D.free.length }), freeView], ['mine', T('tab_mine', { n: D.mine.length }), mineView],
    ['calc', T('tab_calc'), calcView], ['stats', T('tab_stats'), statsView]];
}

async function start() {
  D = await readData();
  LANG = startLanguage();
  document.documentElement.dataset.theme = tg && tg.colorScheme === 'light' ? 'light' : 'dark';
  try { if (tg) { tg.ready(); tg.expand(); } } catch (e) { /* ignore */ }
  const main = document.getElementById('main');
  document.getElementById('langs').replaceChildren(...LANGS.map((lang) => el('button', {
    type: 'button', value: lang, onclick: () => { haptic(); setLanguage(lang); },
  }, lang.toUpperCase())));
  const known = D && (D.r === 'a' || D.r === 'c');
  document.getElementById('sub').replaceChildren(el('span', {}, known
    ? () => `${t(D.r === 'a' ? 'sub_admin' : 'sub_courier')} · ${t('as_of', { at: D.at })}` : T('sub_plain')));
  if (!known) {
    main.replaceChildren(empty('📭', T('no_data')));
    relabel();
    return;
  }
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
  relabel();
}

start();
