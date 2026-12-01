/* Ціна доставки прямо в застосунку. Ті самі правила, що й у боті (bot/delivery.py): якщо міняєте там — міняйте й тут.
   Бот усе одно рахує сам: ця сума лише для показу клієнту до відправки замовлення.
   У карти (OpenStreetMap Nominatim і OSRM) передаємо ЛИШЕ вулицю, будинок і населений пункт. */
(() => {
'use strict';
const GEOCODER_URL = 'https://nominatim.openstreetmap.org/search';
const ROUTER_URL = 'https://router.project-osrm.org/route/v1/driving';
const SHORT_STREET_KM = 2.0;
const LOCAL_ROADS = ['residential', 'living_street'];

// квартира, під'їзд, парадна тощо — це вже не для карти (без lookbehind: старі айфони його не розуміють)
const TAIL = /(^|[^\p{L}\p{N}_])(?:кв|квартира|під['’ʼ]?їзд|подъезд|парадн(?:а|ая|ий|ый|е|ое)|під|поверх|этаж|эт|домофон|код|офіс|офис|корп(?:ус)?)(?![\p{L}\p{N}_]).*$/iu;
const HOUSE = /^(.*?\p{L}.*?)[\s,]+(?:буд(?:инок)?\.?\s*|дом\s*|д\.\s*|№\s*)?(\d+(?:\s?[/\-]\s?\d+)?\s?[а-яіїєa-z]?)(?![\p{L}\p{N}_])/iu;
const trimPunct = s => s.replace(/^[\s,.;]+|[\s,.;]+$/g, '');

function splitAddress(address) {
  const head = trimPunct(String(address || '').replace(TAIL, '$1'));
  const m = HOUSE.exec(head);
  if (!m) return null;
  const street = trimPunct(m[1]);
  return street.length >= 3 ? [street, m[2].replace(/ /g, '')] : null;
}

// база + ціна за кожен розпочатий кілометр; 50 м похибки карти цілий кілометр не додають
const distanceFee = (km, base, perKm) => base + perKm * Math.max(1, Math.ceil(km - 0.05));

function inZone(place, lat, lon, zones) {
  const labels = ['suburb', 'village', 'hamlet', 'neighbourhood', 'quarter'].map(k => String(place[k] || '').toLowerCase());
  if (zones.some(z => (z.names || []).some(n => labels.includes(n.toLowerCase())))) return true;
  return zones.some(z => z.bbox && z.bbox.length && z.bbox[0] <= lat && lat <= z.bbox[1] && z.bbox[2] <= lon && lon <= z.bbox[3]);
}
const placeInZone = (x, zones) => inZone(x.address || {}, Number(x.lat), Number(x.lon), zones);

// у селах на карті часто немає номерів будинків: коротку житлову вулицю вважаємо точкою
function shortStreet(found, zones) {
  const parts = found.filter(x => (LOCAL_ROADS.includes(x.type) || LOCAL_ROADS.includes(x.addresstype)) && x.boundingbox && placeInZone(x, zones));
  if (!parts.length || new Set(parts.map(x => (x.address || {}).road)).size !== 1) return [];
  const boxes = parts.map(x => x.boundingbox.map(Number));
  const col = i => boxes.map(b => b[i]);
  const height = (Math.max(...col(1)) - Math.min(...col(0))) * 111.0;
  const width = (Math.max(...col(3)) - Math.min(...col(2))) * 76.5;
  return Math.hypot(height, width) <= SHORT_STREET_KM ? parts : [];
}

// не частіше одного запиту на секунду (вимога сервісів) і з кешем
const cache = new Map();
let queue = Promise.resolve(), last = 0;
function getJSON(url) {
  if (cache.has(url)) return Promise.resolve(cache.get(url));
  const run = async () => {
    if (cache.has(url)) return cache.get(url);
    await new Promise(r => setTimeout(r, Math.max(0, 1100 - (Date.now() - last))));
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error('map ' + r.status);
      const data = await r.json();
      cache.set(url, data);
      return data;
    } finally { clearTimeout(timer); last = Date.now(); }
  };
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

// якщо карта не знає всю назву (люди пишуть перше слово по-своєму), пробуємо останнє слово — прізвище
const FALLBACK_MIN_WORD = 5;
function fallbackStreet(street) {
  const words = street.split(/\s+/);
  const last = words[words.length - 1];
  return words.length > 1 && last.length >= FALLBACK_MIN_WORD ? last : null;
}

/* status: ok — пораховано; unknown — уточнить оператор; outside — сюди не доставляємо;
   error — карта не відповіла (тоді порахує бот після відправки). Ніколи не кидає винятків. */
async function quote(delivery, zoneId, address) {
  const rules = delivery.distance, zones = delivery.zones;
  const zone = zones.find(z => z.id === zoneId), parts = splitAddress(address);
  if (!rules || !zone || !parts) return { status: 'unknown', noHouse: !parts };
  try {
    const geocode = street => getJSON(`${GEOCODER_URL}?${new URLSearchParams({ street: `${parts[1]} ${street}`, city: zone.city || 'Одеса', country: 'Україна', format: 'jsonv2', limit: '5', addressdetails: '1', 'accept-language': 'uk' })}`);
    let found = await geocode(parts[0]);
    const shortened = found.length ? null : fallbackStreet(parts[0]);
    if (shortened) found = await geocode(shortened);
    const houses = found.filter(x => x.address && x.address.house_number);
    const approx = !houses.length;
    let inside;
    if (shortened) {
      // неповній назві віримо, лише коли це точний будинок у наших районах і така вулиця одна
      inside = houses.filter(x => placeInZone(x, zones));
      if (!inside.length || new Set(found.map(x => (x.address || {}).road)).size !== 1) return { status: 'unknown' };
    } else if (approx) {
      inside = shortStreet(found, zones);
      if (!inside.length) return { status: 'unknown' };
    } else {
      inside = houses.filter(x => placeInZone(x, zones));
      if (!inside.length) return { status: 'outside' };
    }
    const best = inside[0], cafe = rules.cafe;
    const route = await getJSON(`${ROUTER_URL}/${cafe[1]},${cafe[0]};${Number(best.lon)},${Number(best.lat)}?overview=false`);
    if (!route.routes || !route.routes.length) return { status: 'unknown' };
    const km = route.routes[0].distance / 1000, a = best.address || {};
    const road = `${a.road || ''} ${a.house_number || ''}`.trim();
    return { status: 'ok', fee: distanceFee(km, rules.base, rules.per_km), km: Math.round(km * 10) / 10,
      found: [road, a.village || a.suburb || ''].filter(Boolean).join(', '), approx };
  } catch (e) { return { status: 'error' }; }
}

window.MGDelivery = { splitAddress, distanceFee, inZone, shortStreet, quote };
})();
