/* PrepPlanner 3 — one bilingual (NL/EN) offline app for PC, iPad and iPhone.
   Plain ES2017 on purpose (no ?., ??, <dialog>), so older iPads still run it. */
(function () {
  'use strict';

  var VERSION = '3.30';
  var LIST_VERSION = 13; // version of the default list; see STEPS in normalize()
  // Pet presets per kind and size: [food g/day, water L/day]; cat litter in kg per cat per day.
  var PET_DEF = { cat: { small: [50, 0.2], large: [80, 0.3] }, dog: { small: [180, 0.6], large: [450, 1.5] }, other: { small: [50, 0.2], large: [80, 0.3] } }, CAT_LITTER = 0.25;
  var RECH_TYPES = ['AA', 'AAA', 'C', 'D']; // battery types with a rechargeable (NiMH) choice
  // Website: show the short address (…/prepplanner/) also when an old link to PrepPlanner.html was used.
  try { if (/^https?:$/.test(location.protocol) && /\/PrepPlanner\.html$/i.test(location.pathname) && window.history && history.replaceState) history.replaceState(null, '', location.pathname.replace(/PrepPlanner\.html$/i, '') + location.search + location.hash); } catch (e) { /* ignore */ }
  var STORE = 'prepplanner3_data', LANGKEY = 'prepplanner3_lang', EXPKEY = 'prepplanner3_exported',
    WELCOMEKEY = 'prepplanner3_welcome_closed', SHOPSORTKEY = 'prepplanner3_shop_sort', SETUPKEY = 'prepplanner3_setup_done', DONATEASKKEY = 'prepplanner3_donate_ask', THEMEKEY = 'prepplanner3_theme', UNITSKEY = 'prepplanner3_units';
  var OLD_KEYS = ['prepplanner_project_en_v1_1', 'noodvoorraad_project_v2', 'prepplanner_legacy_en_1', 'noodvoorraad_v15_proto_1'];
  var BTC_ADDR = 'bc1qs8d6mhplwzv8szsrhllatgjqgh8yg34qfqh7q9';
  var DONATE_URL = 'https://donate.stripe.com/cNi4gz4O6dqu4uqeYdcZa01'; // Stripe Payment Link (iDEAL | Wero, card, Apple Pay)
  var PALETTE = [['#FAEEDA', '#633806', '#BA7517'], ['#E1F5EE', '#085041', '#1D9E75'], ['#FBEAF0', '#72243E', '#D4537E'], ['#E6F1FB', '#0C447C', '#378ADD'],
    ['#FAECE7', '#712B13', '#D85A30'], ['#EEEDFE', '#3C3489', '#7F77DD'], ['#EAF3DE', '#27500A', '#639922'], ['#FCEBEB', '#791F1F', '#E24B4A'], ['#EFEFEF', '#444444', '#878787']];

  // Snapshot of this page before anything is rendered (used to publish a new default list).
  var PAGE_SOURCE = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
  var DEFAULTS = JSON.parse(document.getElementById('pp-default-data').textContent);
  var LEGACY = JSON.parse(document.getElementById('pp-legacy-data').textContent);
  var I18N = window.PP_I18N;
  var UNITS = window.PP_UNITS; // en -> nl

  // ---------------------------------------------------------------- helpers
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function ceil(n) { return Math.max(0, Math.ceil(n - 1e-9)); }
  function esc(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function storeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function byId(id) { return document.getElementById(id); }
  function find(arr, fn) { for (var i = 0; i < arr.length; i++) if (fn(arr[i])) return arr[i]; return null; }
  function uniq(arr) { var o = []; arr.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }
  function collator() { return lang === 'nl' ? 'nl' : 'en'; }
  function cmp(a, b) { return String(a).localeCompare(String(b), collator(), { sensitivity: 'base' }); }

  // ---------------------------------------------------------------- language
  var lang = storeGet(LANGKEY);
  if (lang !== 'nl' && lang !== 'en') {
    // 3.23: new visitors start in English (switch with the flags). Existing users who never picked a
    // language keep the old behaviour (device language), so their app does not suddenly change.
    var nav0 = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
    if (storeGet(STORE)) lang = /^nl\b|^nl-/i.test(nav0) ? 'nl' : 'en';
    else { lang = 'en'; storeSet(LANGKEY, 'en'); }
  }
  function t(key, p) {
    var s = I18N[lang][key];
    if (s === undefined) { (window.__ppMissing = window.__ppMissing || []).push(lang + ':' + key); s = I18N.en[key]; if (s === undefined) s = key; }
    if (p) s = s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] !== undefined ? p[k] : m; });
    return s;
  }
  // Text that may be bilingual: plain string (user text) or {nl, en}
  function tx(v) {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'object') return String(v);
    return v[lang] || v.nl || v.en || '';
  }
  function setTx(obj, field, value) {
    var cur = obj[field];
    if (cur && typeof cur === 'object') {
      if (tx(cur) === value) return;
      var copy = {}; for (var k in cur) copy[k] = cur[k];
      copy[lang] = value; obj[field] = copy;
    } else obj[field] = value;
  }
  function nfmt(n, d) {
    return Number(n || 0).toLocaleString(lang === 'nl' ? 'nl-NL' : 'en-GB', { maximumFractionDigits: d || 0 });
  }
  function unitTx(u) { return tx(u); }
  // 3.26: display units. Everything is stored and calculated in metric; "imperial" (US) only changes what is shown.
  var unitSys = storeGet(UNITSKEY) === 'imperial' ? 'imperial' : 'metric';
  function imp() { return unitSys === 'imperial'; }
  function mkey(u) { // metric unit of an item/line: g, kg, ml, L, Lgas, m, or '' (not convertible)
    var s = String(u && typeof u === 'object' ? (u.en || u.nl) : u || '').trim().toLowerCase();
    if (s === 'g') return 'g'; if (s === 'kg') return 'kg'; if (s === 'ml') return 'ml';
    if (/liquid gas|vloeibaar gas/.test(s)) return 'Lgas';
    if (/^(l|liter|liters|litre|litres)$/.test(s)) return 'L';
    if (/^(m|meter|meters|metre|metres)$/.test(s)) return 'm';
    return '';
  }
  // metric amount -> [value, unit] in US units; small = keep oz / fl oz (no lb / gal)
  function toImp(n, k, small) {
    n = num(n);
    if (k === 'g') return !small && n >= 453.592 ? [n / 453.592, 'lb'] : [n / 28.3495, 'oz'];
    if (k === 'kg') return [n * 2.20462, 'lb'];
    if (k === 'ml') return !small && n >= 3785.41 ? [n / 3785.41, 'gal'] : [n / 29.5735, 'fl oz'];
    if (k === 'L') return [n / 3.78541, 'gal'];
    if (k === 'Lgas') return [n / 3.78541, t('unit.galGas')];
    if (k === 'm') return [n * 3.28084, 'ft'];
    return null;
  }
  function ifmt(v) { var a = Math.abs(v); return nfmt(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 1 : a >= 0.1 ? 2 : 3); }
  function quParts(n, u) { // [number, unit] for a required quantity
    var c = imp() && toImp(n, mkey(u));
    return c ? [ifmt(c[0]), c[1]] : [qtyFmt(n, u), unitTx(u)];
  }
  function volL(litres, d) { var c = imp() && toImp(litres, 'L'); return c ? ifmt(c[0]) + ' gal' : nfmt(litres, d) + ' L'; }
  function packFmt(size, u) {
    var c = imp() && toImp(size, mkey(u));
    if (c) return ifmt(c[0]) + ' ' + c[1];
    var unit = String(tx(u)).trim(), lu = unit.toLowerCase();
    if (lu === 'g' && size >= 1000) return nfmt(size / 1000, 2) + ' kg';
    if (lu === 'ml' && size >= 1000) return nfmt(size / 1000, 2) + ' L';
    return nfmt(size, 2) + ' ' + unit;
  }
  function buyFmt(n, size, u) {
    var lu = String(tx(u)).trim().toLowerCase();
    if (num(size) === 1 && lu !== 'g' && lu !== 'ml') {
      var c = imp() && toImp(n, mkey(u));
      return c ? ifmt(c[0]) + ' ' + c[1] : nfmt(n) + ' ' + tx(u);
    }
    return nfmt(n) + ' × ' + packFmt(num(size), u);
  }
  function qtyFmt(n, u) {
    var unit = String(tx(u)).trim().toLowerCase();
    return unit === 'g' || unit === 'ml' ? nfmt(ceil(n)) : nfmt(n, 1);
  }
  // Settings that hold a metric quantity: factor metric -> US and the US unit.
  var SET_CONV = { 20: 'L', 21: 'floz', 23: 'floz', 52: 'L', 53: 'L', 54: 'Lgas', 55: 'Lgas', 56: 'L', 58: 'L', 121: 'Lgas', 22: 'ozgal' };
  function setFactor(k) { var c = SET_CONV[k]; return !imp() || !c ? 1 : c === 'floz' ? 1000 / 29.5735 : c === 'ozgal' ? 3.78541 / 28.3495 : 1 / 3.78541; }
  function setUnit(k) {
    var u = t('u.' + k), c = SET_CONV[k];
    if (!imp() || !c) return u;
    if (c === 'ozgal') return 'oz/gal';
    return u.replace(/liters?|litres?/i, c === 'floz' ? 'fl oz' : 'gal');
  }
  function setShow(k, v) { var f = setFactor(k); return f === 1 ? v : Math.round(num(v) * f * 1000) / 1000; }

  // ---------------------------------------------------------------- data + migration
  var data;
  var PERIOD_IN = { 'regular': 'regular', 'normaal': 'regular', 'long shelf life': 'long', 'lang houdbaar': 'long', 'extra lang houdbaar': 'long',
    'emergency rations': 'ration', 'noodrantsoen': 'ration', 'noodrantsoenen': 'ration', 'long': 'long', 'ration': 'ration' };
  var KIND_IN = { 'one-time': 'once', 'eenmalig': 'once', 'consumable': 'consumable', 'verbruik': 'consumable', 'once': 'once' };
  var BASIS_IN = { 'manual': 'manual', 'handmatig': 'manual', 'household': 'household', 'huishouden': 'household',
    'person': 'person', 'persoon': 'person', 'person (including babies)': 'person', 'persoon (inclusief baby’s)': 'person', "persoon (inclusief baby's)": 'person',
    'adult': 'adult', 'volwassene': 'adult', 'vehicle': 'vehicle', 'auto': 'vehicle', 'per day': 'perDay', 'per dag': 'perDay',
    'per baby per day': 'babyPerDay', 'baby per dag': 'babyPerDay', 'women per 30 days': 'women30', 'vrouwen per 30 dagen': 'women30',
    'batteries': 'batteries', 'batterijen': 'batteries' };
  var BASES = ['manual', 'household', 'person', 'adult', 'vehicle', 'perDay', 'personPerDay', 'adultPerDay', 'babyPerDay', 'women30', 'baby'];
  var BATTERY_TYPES = ['', 'AA', 'AAA', 'C', 'D', '9V', 'CR2032', 'CR123A', '18650', 'LR44'];

  function defaultItem(type, id) { return find(DEFAULTS[type], function (x) { return x.id === id; }); }
  // Category of a default item, also for items removed from the default list in 3.5.
  function defaultCat(type, id) { var d = defaultItem(type, id); return d ? d.cat : (LEGACY.removedCat || {})[id]; }
  function sameText(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }
  function matchLText(str, candidates) {
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c && typeof c === 'object' && (sameText(c.nl, str) || sameText(c.en, str))) return clone(c);
    }
    return null;
  }
  function unitIn(u, oldLang) {
    var s = String(u || '').trim();
    for (var en in UNITS) if (sameText(en, s) || sameText(UNITS[en], s)) return en === UNITS[en] ? en : { nl: UNITS[en], en: en };
    if (s === 'euros per person' || s === 'euro per persoon') return 'euro';
    var o = {}; o[oldLang] = s; return s ? o : '';
  }

  function ensureCategory(type, str, oldLang) {
    if (/^ge\s*vriesdroogd$/i.test(str)) str = 'Gevriesdroogd';
    if (/^nood\s*rantsoe(n|nen)(\s*blokken)?$/i.test(str)) str = 'Noodrantsoenen';
    if (str === 'Pro Gear') str = 'Safety and specialist equipment';
    var list = data.categories[type];
    var hit = find(list, function (c) { return sameText(c.label.nl, str) || sameText(c.label.en, str) || c.id === str; });
    if (hit) return hit.id;
    var label = {}; label[oldLang] = str || 'Other';
    var id = 'cat-' + uid('');
    var counts = PALETTE.map(function () { return 0; });
    list.forEach(function (c) { if (typeof c.color === 'number') counts[c.color % PALETTE.length]++; });
    var best = 0; counts.forEach(function (n, k) { if (k < PALETTE.length - 1 && n < counts[best]) best = k; });
    list.push({ id: id, label: label, color: best });
    return id;
  }

  // Convert a project from PrepPlanner 1.x/2.x or Noodvoorraad 1.x to schema 3.
  function migrateOld(old) {
    var isNl = old.food.some(function (f) { return /^(normaal|lang houdbaar|noodrantsoen)/i.test(f.period || ''); });
    var oldLang = isNl ? 'nl' : 'en';
    data = clone(DEFAULTS);
    data.food = []; data.gear = []; data.trash = []; data.listVersion = 1;
    data.settings = Object.assign({}, DEFAULTS.settings);
    Object.keys(old.settings || {}).forEach(function (k) { if (old.settings[k] !== null && old.settings[k] !== '') data.settings[k] = num(old.settings[k]); });
    data.proGearEnabled = !!old.proGearEnabled;

    function catFor(type, id, label, oldLang2) {
      var o = (LEGACY.cat || {})[id], dc = defaultCat(type, id);
      if (dc && (oldDefaultCatLabel(label) || (o && (sameLoose(o[1], label) || sameLoose(o[2], label))))) return dc;
      return ensureCategory(type, label, oldLang2);
    }
    function convFood(f) {
      var def = defaultItem('food', f.id);
      var x = {
        id: String(f.id || uid('f')), active: f.active !== false, owned: !!f.owned,
        period: PERIOD_IN[String(f.period || '').toLowerCase()] || 'regular',
        cat: catFor('food', f.id, f.category, oldLang), unit: unitIn(f.unit, oldLang),
        daily: num(f.daily), kcal: (f.kcal === null || f.kcal === '' || f.kcal === undefined) ? null : num(f.kcal),
        pack: num(f.pack) || 1, link: f.link || '', note: '', name: ''
      };
      if (def) {
        x.name = sameText(def.name.nl, f.name) || sameText(def.name.en, f.name) || (def.alias || []).some(function (al) { return sameText(al, f.name); }) ? clone(def.name) : f.name;
        if (LEGACY.food[f.id] !== undefined && num(f.daily) === LEGACY.food[f.id]) x.daily = def.daily; // untouched norm -> corrected norm
        x.note = def.note && (sameText(def.note.nl, f.note) || sameText(def.note.en, f.note) || !f.note) ? clone(def.note) : (f.note || '');
      } else { x.name = String(f.name || ''); x.note = f.note || ''; }
      return x;
    }
    function convGear(g) {
      var def = defaultItem('gear', g.id);
      var pro = !!g.proGear || g.category === 'Pro Gear';
      var group = g.mainGroup === 'consumables' || g.mainGroup === 'gear' ? g.mainGroup : (KIND_IN[String(g.kind || '').toLowerCase()] === 'consumable' ? 'consumables' : 'gear');
      var x = {
        id: String(g.id || uid('g')), active: g.active !== false, owned: !!g.owned, group: group,
        cat: catFor('gear', g.id, g.category, oldLang), kind: KIND_IN[String(g.kind || '').toLowerCase()] || 'once',
        basis: BASIS_IN[String(g.basis || '').toLowerCase()] || 'manual', norm: num(g.norm),
        unit: unitIn(g.unit, oldLang), pack: num(g.pack) || 1, battery: String(g.battery || '').toUpperCase(),
        cells: num(g.cells), link: g.link || '', proGear: pro, note: '', name: ''
      };
      if (def) {
        x.name = sameText(def.name.nl, g.name) || sameText(def.name.en, g.name) ? clone(def.name) : g.name;
        x.note = def.note && (sameText(def.note.nl, g.note) || sameText(def.note.en, g.note) || !g.note) ? clone(def.note) : (g.note || '');
        var leg = LEGACY.gear[g.id];
        var untouched = leg && (BASIS_IN[String(leg[0]).toLowerCase()] === x.basis) && num(leg[1]) === x.norm;
        if (untouched || def.calc) { x.basis = def.basis; x.norm = def.norm; }
        if (def.calc) { x.calc = def.calc; x.battery = def.battery || x.battery; }
        if (def.calcRole) x.calcRole = def.calcRole;
        if (def.proGear) x.proGear = true;
        if (g.id === 'g28' || g.id === 'g85') x.group = def.group;
        x.unit = def.unit;
      } else { x.name = String(g.name || ''); x.note = g.note || ''; }
      return x;
    }
    (old.food || []).forEach(function (f) { data.food.push(convFood(f)); });
    (old.gear || []).forEach(function (g) { data.gear.push(convGear(g)); });
    (old.categories && old.categories.food || []).forEach(function (c) { if (!oldDefaultCatLabel(c)) ensureCategory('food', c, oldLang); });
    (old.categories && old.categories.gear || []).forEach(function (c) { if (!oldDefaultCatLabel(c)) ensureCategory('gear', c, oldLang); });

    var seedsP = DEFAULTS.planning, seedsC = DEFAULTS.contacts;
    if (Array.isArray(old.planning)) {
      data.planning = old.planning.filter(function (p) { return p.active !== false; }).map(function (p) {
        var name = /noodradio|nood\s*radio|rampenzender|noodzender|emergency radio/i.test(p.name || '') ? clone(seedsP[8].name) : (matchLText(p.name, seedsP.map(function (s) { return s.name; })) || p.name || '');
        return { id: String(p.id || uid('p')), cat: matchLText(p.category, seedsP.map(function (s) { return s.cat; })) || p.category || '',
          name: name, note: p.note || '', review: p.review || '', done: !!p.done };
      });
    }
    if (Array.isArray(old.contacts)) {
      var iceFromList = find(old.contacts, function (c) { return c.ice && !/^ICE\s*[–-]/i.test(c.name || ''); });
      data.contacts = old.contacts.filter(function (c) { return !/^ICE\s*[–-]/i.test(c.name || ''); }).map(function (c) {
        return { id: String(c.id || uid('c')), name: matchLText(c.name, seedsC.map(function (s) { return s.name; })) || c.name || '',
          phone: c.phone || '', cat: matchLText(c.category, seedsC.map(function (s) { return s.cat; })) || c.category || '',
          address: c.address || '', note: matchLText(c.note, seedsC.map(function (s) { return s.note; })) || c.note || '' };
      });
      if (iceFromList) data.iceContact = { name: iceFromList.name || '', phone: iceFromList.phone || '' };
    }
    if (old.iceContact && typeof old.iceContact === 'object') data.iceContact = { name: old.iceContact.name || '', phone: old.iceContact.phone || '' };

    (old.trash || []).forEach(function (x) {
      var type = x.trashType, item;
      if (type === 'food') item = convFood(x); else if (type === 'gear') item = convGear(x);
      else if (type === 'planning') item = { id: String(x.id || uid('p')), cat: x.category || '', name: x.name || '', note: x.note || '', review: x.review || '', done: !!x.done };
      if (item) data.trash.push({ type: type, item: item, deletedAt: x.deletedAt || new Date().toISOString() });
    });
    var so = old.specialOwned || {}, map = { 'water-drink': 'water-drink', 'water-huishoud': 'water-household', 'gas-verwarming': 'gas-heating' };
    data.specialOwned = {};
    Object.keys(so).forEach(function (k) { if (so[k]) data.specialOwned[map[k] || k] = true; });
    // New default items that never existed in older versions
    var inTrash = function (id) { return (old.trash || []).some(function (x) { return x.id === id; }); };
    ['f-ration', 'f-rtf', 'f-formula'].forEach(function (id) {
      if (!find(data.food, function (f) { return f.id === id; })) data.food.push(clone(defaultItem('food', id)));
    });
    DEFAULTS.gear.forEach(function (g) { // items added in PrepPlanner/Noodvoorraad 2.6
      if (/^v26gear/.test(g.id) && !inTrash(g.id) && !find(data.gear, function (x) { return x.id === g.id || sameText(tx(x.name), g.name.nl) || sameText(tx(x.name), g.name.en); })) data.gear.push(clone(g));
    });
    var heater = find(data.gear, function (g) { return g.id === 'v26gear8'; });
    if (heater) heater.calcRole = 'heater';
    return data;
  }

  function sameLoose(a, b) { return String(a || '').replace(/\s+/g, '').toLowerCase() === String(b || '').replace(/\s+/g, '').toLowerCase(); }
  function oldDefaultCatLabel(str) {
    var oc = LEGACY.cat || {};
    return Object.keys(oc).some(function (id) { return sameLoose(oc[id][1], str) || sameLoose(oc[id][2], str); }) || str === 'Pro Gear' ||
      /^nood\s*rantsoe|^emergency ration|^long-life energy bars|^lang houdbare energierepen/i.test(String(str || '').trim());
  }
  // 3.3: simpler categories. Items still in their old default category move to the new one.
  function migrateCats(d) {
    var oc = LEGACY.cat || {}, oldIds = {};
    Object.keys(oc).forEach(function (id) { oldIds[oc[id][0]] = true; });
    var move = function (type, x) {
      var o = oc[x.id], dc = defaultCat(type, x.id);
      if (!o || !dc || x.cat !== o[0]) return;
      if (!find(d.categories[type], function (c) { return c.id === dc; })) d.categories[type].push(clone(find(DEFAULTS.categories[type], function (c) { return c.id === dc; })));
      x.cat = dc;
    };
    ['food', 'gear'].forEach(function (type) { (d[type] || []).forEach(function (x) { move(type, x); }); });
    (d.trash || []).forEach(function (tr) { if (tr.type === 'food' || tr.type === 'gear') move(tr.type, tr.item); });
    (d.gear || []).forEach(function (g) { if ((g.id === 'g28' || g.id === 'g85') && g.group === 'consumables') g.group = 'gear'; });
    ['food', 'gear'].forEach(function (type) {
      d.categories[type] = d.categories[type].filter(function (c) {
        if (!oldIds[c.id] || find(DEFAULTS.categories[type], function (x) { return x.id === c.id; })) return true;
        return (d[type] || []).some(function (x) { return x.cat === c.id; }) || (d.trash || []).some(function (tr) { return tr.item && tr.item.cat === c.id; });
      });
    });
    d.catVersion = 2;
  }
  // 3.5: content review of the default list. Values the user never changed follow the new list;
  // new items are added; removed items go to the trash only when untouched and not in stock.
  function fp(v) { var s = v === undefined ? '~' : JSON.stringify(v), x = 2166136261; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }
  function addDefCat(d, type, id) {
    if (find(d.categories[type], function (c) { return c.id === id; })) return;
    var dc = find(DEFAULTS.categories[type], function (c) { return c.id === id; });
    if (dc) d.categories[type].push(clone(dc));
  }
  function updateList(d) {
    var V = LEGACY.v34, FF = LEGACY.v34fields;
    if (!V || !FF) { d.listVersion = 2; return; }
    var now = new Date().toISOString();
    ['food', 'gear'].forEach(function (type) {
      var keep = [];
      (d[type] || []).forEach(function (x) {
        var hs = V[type][x.id] ? V[type][x.id].split(',') : null, def = defaultItem(type, x.id);
        var same = function (f, i) { return hs && fp(x[f]) === hs[i]; };
        if (!def) {
          if (!hs) { keep.push(x); return; }
          var untouched = FF[type].every(function (f, i) { return same(f, i); }) ||
            (type === 'food' && LEGACY.food[x.id] !== undefined && num(x.daily) === LEGACY.food[x.id]) ||
            (type === 'gear' && LEGACY.gear[x.id] && num(x.norm) === num(LEGACY.gear[x.id][1]));
          if (untouched && !x.owned) d.trash.push({ type: type, item: x, deletedAt: now });
          else keep.push(x);
          return;
        }
        if (hs) FF[type].forEach(function (f, i) {
          if (same(f, i) && JSON.stringify(x[f]) !== JSON.stringify(def[f])) { if (def[f] === undefined) delete x[f]; else x[f] = clone(def[f]); }
        });
        ['shelf', 'seal'].forEach(function (f) { if (x[f] === undefined && def[f] !== undefined) x[f] = clone(def[f]); });
        addDefCat(d, type, x.cat);
        keep.push(x);
      });
      d[type] = keep;
      var gone = {};
      d.trash.forEach(function (tr) { if (tr.item && tr.item.id) gone[tr.item.id] = true; });
      DEFAULTS[type].forEach(function (def) {
        if (V[type][def.id] || gone[def.id] || find(d[type], function (x) { return x.id === def.id; })) return;
        d[type].push(clone(def)); addDefCat(d, type, def.cat);
      });
      d.categories[type].forEach(function (c) {
        var h = V.cats[type][c.id], dc = find(DEFAULTS.categories[type], function (x) { return x.id === c.id; });
        if (h && dc && fp(c.label) === h) c.label = clone(dc.label);
      });
    });
    d.listVersion = 2;
  }
  // Add default items introduced in list version v, unless the user already has or deleted them.
  function addSince(d, v) {
    var gone = {};
    d.trash.forEach(function (tr) { if (tr.item && tr.item.id) gone[tr.item.id] = true; });
    ['food', 'gear'].forEach(function (type) {
      DEFAULTS[type].forEach(function (def) {
        if (def.since !== v || gone[def.id] || find(d[type], function (x) { return x.id === def.id; })) return;
        d[type].push(clone(def)); addDefCat(d, type, def.cat);
      });
    });
  }
  // Apply recorded default changes of list version v ([type, id, field, oldValue]) where the user still has the old value.
  function applyChanges(d, v) {
    var norm = function (x) { return x === undefined || x === '' ? null : x; };
    ((LEGACY.changes || {})[v] || []).forEach(function (c) {
      var x = find(d[c[0]], function (y) { return y.id === c[1]; }), def = defaultItem(c[0], c[1]);
      if (!x || !def || JSON.stringify(norm(x[c[2]])) !== JSON.stringify(norm(c[3]))) return;
      if (def[c[2]] === undefined) delete x[c[2]]; else x[c[2]] = clone(def[c[2]]);
      if (c[2] === 'cat') addDefCat(d, c[0], x.cat);
    });
  }
  function normalize(d) {
    d.schema = 3;
    d.categories = d.categories || { food: [], gear: [] };
    d.categories.food = d.categories.food || []; d.categories.gear = d.categories.gear || [];
    if ((d.catVersion || 1) < 2) migrateCats(d);
    d.settings = d.settings || {};
    Object.keys(DEFAULTS.settings).forEach(function (k) { if (d.settings[k] === undefined || d.settings[k] === null) d.settings[k] = DEFAULTS.settings[k]; });
    d.categories = d.categories || { food: [], gear: [] };
    ['food', 'gear'].forEach(function (type) {
      d.categories[type] = d.categories[type] || [];
      if (!find(d.categories[type], function (c) { return c.id === 'other'; })) d.categories[type].push({ id: 'other', label: { nl: 'Overig', en: 'Other' } });
      d[type] = (d[type] || []).filter(function (x) { return x && typeof x === 'object'; });
      d[type].forEach(function (x) {
        if (!find(d.categories[type], function (c) { return c.id === x.cat; })) x.cat = 'other';
        if (x.active === undefined) x.active = true;
        x.owned = !!x.owned;
        if (type === 'gear' && x.group !== 'consumables') x.group = 'gear';
        if (type === 'gear') { x.proGear = !!x.proGear; if (BASES.indexOf(x.basis) < 0) x.basis = 'manual'; }
      });
    });
    d.planning = Array.isArray(d.planning) ? d.planning : clone(DEFAULTS.planning);
    d.contacts = Array.isArray(d.contacts) ? d.contacts : clone(DEFAULTS.contacts);
    d.pets = Array.isArray(d.pets) ? d.pets.filter(function (p) { return p && typeof p === 'object'; }).map(function (p) {
      var kind = PET_DEF[p.kind] ? p.kind : 'other', size = p.size === 'large' ? 'large' : 'small';
      return { id: String(p.id || uid('pet')), kind: kind, size: size,
        food: p.food === undefined ? PET_DEF[kind][size][0] : Math.max(0, num(p.food)), water: p.water === undefined ? PET_DEF[kind][size][1] : Math.max(0, num(p.water)) };
    }) : [];
    d.iceContact = d.iceContact && typeof d.iceContact === 'object' ? d.iceContact : { name: '', phone: '' };
    d.specialOwned = d.specialOwned || {};
    d.specialHave = d.specialHave || {}; // 3.29: amount at home for automatic lines (litres / pieces)
    d.trash = Array.isArray(d.trash) ? d.trash : [];
    if ((d.listVersion || 1) < 2) updateList(d);
    // One-off updates of the default list for existing users, in order. Each step runs once (d.listVersion).
    var STEPS = {
      3: function () { // 3.6: calorie needs per Voedingscentrum (2500 men, 2000 women) if never changed
        if (num(d.settings['85']) === 2400) d.settings['85'] = 2500;
        if (num(d.settings['86']) === 1900) d.settings['86'] = 2000;
      },
      4: function () { addSince(d, 4); }, // 3.7: extra Pro Gear
      5: function () { addSince(d, 5); applyChanges(d, 5); }, // 3.8: new items, explanations in notes
      6: function () { applyChanges(d, 6); }, // 3.9: calculation review
      7: function () { // 3.10: baby milk 1 litre/day (La Leche League max); names without "drained"
        if (num(d.settings['21']) === 0.75) d.settings['21'] = 1;
        applyChanges(d, 7);
      },
      8: function () { addSince(d, 8); applyChanges(d, 8); }, // 3.12: battery names/notes, charger, dehydrator
      9: function () { // 3.14: rechargeable chosen per device instead of one setting
        addSince(d, 9);
        var wasRech = num(d.settings['132']) > 0;
        d.gear.forEach(function (g) {
          var ty = String(g.battery || '').toUpperCase();
          if (RECH_TYPES.indexOf(ty) < 0) return;
          if (g.calc === 'batteries' && !g.rech && JSON.stringify(g.name) === JSON.stringify({ nl: 'Oplaadbare batterijen ' + ty + ' (NiMH)', en: 'Rechargeable batteries ' + ty + ' (NiMH)' })) g.name = { nl: 'Batterijen ' + ty, en: 'Batteries ' + ty };
          if (wasRech && g.calc !== 'batteries') g.rech = true;
        });
        delete d.settings['132'];
        applyChanges(d, 9);
      },
      13: function () { applyChanges(d, 13); }, // 3.30: EN "deep storage" -> "long-term storage"
      12: function () { addSince(d, 12); }, // 3.25: bank statements + backup drive
      11: function () { applyChanges(d, 11); }, // 3.24: "diepe voorraad" -> "langetermijnvoorraad" in notes/names
      10: function () { // 3.19: pets per animal; the old "number of pets" becomes small dogs
        var n = Math.round(num(d.settings['130']));
        if (!d.pets.length) for (var i = 0; i < n; i++) d.pets.push(newPet());
        delete d.settings['130']; delete d.settings['131'];
        d.gear = d.gear.filter(function (g) { return ['g-petfood', 'g-petwaste', 'g-petcarrier'].indexOf(g.id) < 0 || g.owned; });
        addSince(d, 10);
      }
    };
    for (var v = 3; v <= LIST_VERSION; v++) if ((d.listVersion || 1) < v) { STEPS[v](); d.listVersion = v; }
    d.proGearEnabled = !!d.proGearEnabled;
    assignColors(d);
    return d;
  }
  function isOldProject(o) { return o && Array.isArray(o.food) && Array.isArray(o.gear) && o.schema !== 3; }
  function isNewProject(o) { return o && o.schema === 3 && Array.isArray(o.food) && Array.isArray(o.gear); }

  function loadInitial() {
    var raw = storeGet(STORE), obj = null;
    if (raw) { try { obj = JSON.parse(raw); } catch (e) { obj = null; } }
    if (isNewProject(obj)) return normalize(obj);
    for (var i = 0; i < OLD_KEYS.length; i++) {
      var o = null; try { o = JSON.parse(storeGet(OLD_KEYS[i]) || 'null'); } catch (e) { o = null; }
      if (isOldProject(o)) return normalize(migrateOld(o));
    }
    return normalize(clone(DEFAULTS));
  }
  data = loadInitial();

  // ---------------------------------------------------------------- saving / project state
  var storageOk = true;
  function signature() {
    var s = JSON.stringify(data), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return s.length + ':' + (h >>> 0).toString(16);
  }
  function isDirty() { return storeGet(EXPKEY) !== signature(); }
  function save() {
    storageOk = storeSet(STORE, JSON.stringify(data));
    syncStatus();
  }
  function markExported() { storeSet(EXPKEY, signature()); syncStatus(); }
  function syncStatus() {
    var el = byId('saveIndicator'); if (!el) return;
    var dirty = isDirty();
    el.className = dirty ? 'status-dirty' : 'status-ok';
    el.textContent = !storageOk ? t('status.noStorage') : dirty ? t('status.dirty') : t('status.clean');
    el.title = dirty ? t('status.dirtyTip') : t('status.cleanTip');
  }
  window.addEventListener('beforeunload', function (e) { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------- calculations
  function S(k) { return num(data.settings[k]); }
  function T() {
    var men = S('6'), women = S('7'), babies = S('8'), adults = men + women, people = adults + babies;
    var dReg = S('12'), dLong = S('13'), dRation = S('14');
    return { men: men, women: women, babies: babies, adults: adults, people: people, dReg: dReg, dLong: dLong, dRation: dRation,
      days: dReg + dLong + dRation, reserve: 1 + S('15') / 100, ae: (men * S('85') + women * S('86')) / REF_KCAL,
      kcalDay: men * S('85') + women * S('86') };
  }
  function periodDays(p, tt) { return p === 'long' ? tt.dLong : p === 'ration' ? tt.dRation : tt.dReg; }
  function proVisible(g) { return data.proGearEnabled || !g.proGear; }
  function activeGear() { return data.gear.filter(function (g) { return g.active && proVisible(g); }); }

  function foodCalc(f) {
    var tt = T(), pack = Math.max(1e-6, num(f.pack) || 1), qty;
    if (f.calc === 'formula') qty = tt.babies * S('21') * S('22') * (tt.dReg + tt.dLong) * tt.reserve;
    else if (f.calc === 'rtf') qty = tt.babies * S('21') * 1000 * tt.dRation;
    else if (f.calc === 'rationBlocks') {
      var perPack = num(f.kcal) * pack / 100;
      var packsR = tt.dRation <= 0 || tt.adults <= 0 ? 0 : Math.max(ceil(tt.adults * tt.dRation), perPack > 0 ? ceil(tt.kcalDay * tt.dRation / perPack) : 0);
      return { qty: packsR * pack, pack: packsR, kcal: packsR * perPack };
    } else qty = Math.max(0, num(f.daily)) * tt.ae * periodDays(f.period, tt) * (f.period === 'ration' ? 1 : tt.reserve);
    var packs = ceil(qty / pack);
    return { qty: qty, pack: packs, kcal: qty / 100 * num(f.kcal) };
  }
  function gearById(id) { return find(data.gear, function (g) { return g.id === id; }); }
  function gearQty(g, depth) {
    depth = depth || 0; if (depth > 5) return 0;
    var tt = T(), n = num(g.norm), q = 0;
    var dep = function (id) { var o = gearById(id); return o && o.active && proVisible(o) ? gearQty(o, depth + 1) : 0; };
    switch (g.calc) {
      case 'cookingGas': return dep('g8') > 0 ? tt.people * tt.days * S('54') : 0;
      case 'maskFilters': return dep('g84') * (1 + S('42'));
      case 'waterFilters': return dep('g6') > 0 ? dep('g6') * S('59') * (S('61') + ceil(tt.days / Math.max(1, S('60')))) : 0;
      case 'fuel': return dep('g19') * tt.days * S('56') * S('57');
      case 'fuelCans': var fuel = dep('g104'); return fuel > 0 ? ceil(fuel / Math.max(1, S('58'))) : 0;
      case 'batteries': return batteryCells(g.battery, RECH_TYPES.indexOf(String(g.battery || '').toUpperCase()) >= 0 && !!g.rech);
      case 'cash': return tt.adults * 70 + tt.babies * 30;
      case 'mylarBags': return mylarBags();
      case 'diaperBags': return diaperCount();
      case 'charger': return anyRech() ? 1 : 0;
      case 'petFood': return petSum(g.petKind, 'food') * T().days * T().reserve;
      case 'poopBags': return petCount('dog') * T().days * T().reserve;
      case 'catLitter': return petCount('cat') * CAT_LITTER * T().days * T().reserve;
    }
    switch (g.basis) {
      case 'household': q = n * S('36'); break;
      case 'person': q = n * tt.people; break;
      case 'adult': q = n * tt.adults; break;
      case 'vehicle': q = n * S('40'); break;
      case 'perDay': q = n * tt.days; break;
      case 'personPerDay': q = n * tt.people * tt.days; break;
      case 'adultPerDay': q = n * tt.adults * tt.days; break;
      case 'babyPerDay': q = n * tt.babies * tt.days; break;
      case 'women30': q = n * tt.women * tt.days / 30; break;
      case 'baby': q = n * tt.babies; break;
      default: q = n;
    }
    return Math.max(0, q);
  }
  // About 1 mylar bag per 3 kg of sealable dry goods in long-term storage.
  function diaperCount() {
    var n = find(data.gear, function (x) { return x.id === 'g72'; });
    var tt = T(); return n && n.active ? gearCalc(n).qty : tt.babies * 8 * tt.days;
  }
  // Rechargeable (NiMH) is chosen per device (x.rech) for these types; 9V, CR123A and 18650 have no choice.
  function usesRech(g) { return !!g.rech && RECH_TYPES.indexOf(String(g.battery || '').toUpperCase()) >= 0; }
  function batteryLineFor(type, rech) {
    return find(data.gear, function (x) { return x.calc === 'batteries' && String(x.battery || '').toUpperCase() === type && !!x.rech === !!rech; });
  }
  // Changing kind or size resets food and water to the preset for that combination.
  function petSet(id, field, val) {
    var p = find(data.pets, function (x) { return x.id === id; }); if (!p) return;
    p[field] = val; p.food = PET_DEF[p.kind][p.size][0]; p.water = PET_DEF[p.kind][p.size][1];
    save(); render();
  }
  function newPet() { return { id: uid('pet'), kind: 'dog', size: 'small', food: PET_DEF.dog.small[0], water: PET_DEF.dog.small[1] }; }
  function petCount(kind) { return (data.pets || []).filter(function (p) { return p.kind === kind; }).length; }
  function petSum(kind, field) { return (data.pets || []).reduce(function (a, p) { return a + (!kind || p.kind === kind ? num(p[field]) : 0); }, 0); }
  function anyRech() { return activeGear().some(function (g) { return g.calc !== 'batteries' && usesRech(g) && num(g.cells) > 0 && gearQty(g) > 0; }); }
  function mylarBags() {
    var grams = 0;
    data.food.forEach(function (f) { if (f.active && f.seal && f.period === 'long' && String(tx(f.unit)).toLowerCase() === 'g') grams += foodCalc(f).qty; });
    return ceil(grams / 3000);
  }
  // Food rates are defined per 'reference person' of 2250 kcal; fixed since 3.9.
  var REF_KCAL = 2250;
  function batteryCells(type, rech) {
    type = String(type || '').toUpperCase(); if (!type) return 0;
    var sum = 0;
    activeGear().forEach(function (g) {
      if (g.calc === 'batteries' || String(g.battery || '').toUpperCase() !== type || num(g.cells) <= 0 || usesRech(g) !== !!rech) return;
      sum += num(g.cells) * ceil(gearQty(g));
    });
    return sum * (1 + S('38'));
  }
  function gearCalc(g) {
    var q = gearQty(g), pack = g.calc === 'cookingGas' ? Math.max(1e-6, S('55')) : Math.max(1e-6, num(g.pack) || 1);
    if (g.calc === 'cookingGas' || g.calc === 'fuel') return { qty: q, pack: ceil(q / pack), packSize: pack };
    q = ceil(q);
    return { qty: q, pack: ceil(q / pack), packSize: pack };
  }
  function heating() {
    var h = find(data.gear, function (g) { return g.calcRole === 'heater'; });
    var on = !!(h && h.active && proVisible(h) && gearQty(h) > 0);
    var hourly = S('121'), hours = S('122');
    return { on: on, missing: on && (!hourly || !hours), litres: on ? ceil(gearQty(h)) * T().days * hourly * hours : 0 };
  }
  function water() {
    var tt = T();
    return {
      drink: (tt.adults * S('20') + tt.babies * (S('21') + S('23')) + petSum('', 'water')) * tt.days * tt.reserve, // pets' water counts as drinking water
      household: (tt.adults * S('52') + tt.babies * S('53')) * tt.days * tt.reserve
    };
  }
  function cookingGasLitres() { var g = find(data.gear, function (x) { return x.calc === 'cookingGas'; }); return g && g.active ? gearQty(g) : 0; }
  function fuelLitres() { var g = find(data.gear, function (x) { return x.calc === 'fuel'; }); return g && g.active ? gearQty(g) : 0; }

  // System lines: water, heating gas, and battery types without their own battery item
  function systemLines() {
    var w = water(), h = heating(), lines = [];
    lines.push({ id: 'water-drink', name: t('sys.drinkWater'), qty: ceil(w.drink), unit: t('unit.litres'), packSize: 1, pack: ceil(w.drink) });
    lines.push({ id: 'water-household', name: t('sys.householdWater'), qty: ceil(w.household), unit: t('unit.litres'), packSize: 1, pack: ceil(w.household) });
    if (h.on && h.litres > 0) lines.push({ id: 'gas-heating', name: t('sys.heatingGas'), qty: h.litres, unit: t('unit.litresGas'), packSize: 1, pack: ceil(h.litres) });
    var covered = {};
    activeGear().forEach(function (g) { if (g.calc === 'batteries') covered[String(g.battery).toUpperCase()] = true; });
    var types = uniq(activeGear().map(function (g) { return g.calc === 'batteries' ? '' : String(g.battery || '').toUpperCase(); }).filter(Boolean));
    types.forEach(function (ty) {
      if (covered[ty]) return;
      var c = ceil(batteryCells(ty)); if (c <= 0) return;
      lines.push({ id: 'battery:' + ty, name: t('sys.batteries', { type: ty }), qty: c, unit: t('unit.pcs'), packSize: 1, pack: c });
    });
    lines.forEach(function (l) { l.system = true; l.owned = !!data.specialOwned[l.id]; l.group = 'consumables'; l.catLabel = l.id.indexOf('battery') === 0 ? t('cat.batteries') : l.id === 'gas-heating' ? t('cat.fuel') : t('cat.water'); });
    return lines.filter(function (l) { return l.qty > 0; });
  }

  // ---------------------------------------------------------------- category helpers
  function catLabel(type, id) { var c = find(data.categories[type], function (x) { return x.id === id; }); return c ? tx(c.label) : tx({ nl: 'Overig', en: 'Other' }); }
  // Fixed, clearly different colours (background, text). Each category keeps its own colour.
  function hashIndex(s) { var h = 0; String(s).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 9973; }); return h % PALETTE.length; }
  function catColor(type, id) {
    var c = find(data.categories[type] || [], function (x) { return x.id === id; });
    return PALETTE[c && typeof c.color === 'number' ? c.color % PALETTE.length : hashIndex(id)];
  }
  function catPill(type, id, labelOverride) {
    var col = labelOverride ? PALETTE[hashIndex(labelOverride)] : catColor(type, id);
    return '<span class="pill" style="background:' + col[0] + ';color:' + col[1] + '">' + esc(labelOverride || catLabel(type, id)) + '</span>';
  }
  function catHeading(type, id, label, n, cols) {
    var col = label === t('items.autoGroup') ? PALETTE[PALETTE.length - 1] : label ? PALETTE[hashIndex(label)] : catColor(type, id);
    return '<tr class="grouprow"><td colspan="' + cols + '" style="border-bottom-color:' + col[2] + '"><span class="grp-bar" style="background:' + col[2] + '"></span>' +
      '<span class="grp-title">' + esc(label || catLabel(type, id)) + '</span>' + (n !== null ? ' <span class="grp-count">· ' + esc(t(n === 1 ? 'items.groupOne' : 'items.groupCount', { n: n })) + '</span>' : '') + '</td></tr>';
  }
  function periodHeading(p, n, cols) {
    return '<tr class="grouprow periodrow period-row-' + ({ regular: 0, long: 1, ration: 2 }[p] || 0) + '"><td colspan="' + cols + '"><div class="period-title">' + esc(t('period.' + p)) +
      (n !== null ? ' <span class="grp-count">· ' + esc(t(n === 1 ? 'items.groupOne' : 'items.groupCount', { n: n })) + '</span>' : '') + '</div><div class="period-expl">' + esc(t('periodx.' + p)) + '</div></td></tr>';
  }
  function proHeading(pro, n, cols) {
    return '<tr class="grouprow periodrow ' + (pro ? 'pro-row' : 'period-row-0') + '"><td colspan="' + cols + '"><div class="period-title">' + esc(pro ? '◆ Pro Gear' : t('pro.regular')) +
      ' <span class="grp-count">· ' + esc(t(n === 1 ? 'items.groupOne' : 'items.groupCount', { n: n })) + '</span></div><div class="period-expl">' + esc(t(pro ? 'pro.blockPro' : 'pro.blockRegular')) + '</div></td></tr>';
  }
  // "In stock" toggle: a round tick; the hidden checkbox inside keeps keyboard and screen-reader support.
  function haveBtn(act, attrs, on, label, part) {
    return '<label class="hbtn' + (on ? ' on' : part ? ' part' : '') + '" title="' + esc(t('have.on')) + '"><input type="checkbox" data-act="' + act + '"' + attrs + (on ? ' checked' : '') + ' aria-label="' + esc(t('have.on') + ': ' + label) + '"></label>';
  }
  function shelfTag(x) { var s = tx(x.shelf); return s ? ' <span class="shelf" title="' + esc(t('f.shelf')) + '">⏳ ' + esc(s) + '</span>' : ''; }
  function periodPill(p) { var i = { regular: 0, long: 1, ration: 2 }[p] || 0; return '<span class="pill period period-' + i + '">' + esc(t('period.' + p)) + '</span>'; }
  function assignColors(d) {
    ['food', 'gear'].forEach(function (type) {
      var list = d.categories[type].slice().sort(function (a, b) { return String(a.label.nl || a.label.en || '').localeCompare(String(b.label.nl || b.label.en || ''), 'nl'); });
      var used = {};
      list.forEach(function (c) { if (typeof c.color === 'number') used[c.color] = (used[c.color] || 0) + 1; });
      var i = 0;
      list.forEach(function (c) { if (typeof c.color !== 'number') { c.color = (i++) % (PALETTE.length - 1); } });
    });
  }
  function typeOf(page) { return page === 'food' ? 'food' : 'gear'; }

  // ---------------------------------------------------------------- UI state
  var page = 'dashboard';
  var view = { search: '', cat: '', period: '', sort: 'category', activeOnly: false };
  var shopSearch = '';
  var shopSort = storeGet(SHOPSORTKEY) === 'category' ? 'category' : 'name';
  var NAV = [['dashboard', '▦'], ['food', '◉'], ['gear', '▣'], ['consumables', '◫'], ['planning', '☷'], ['shopping', '◩'], ['settings', '⚙'], ['categories', '▤'], ['trash', '♲'], ['backup', '⇩']];
  // Sidebar section headings (only shown in the wide sidebar layout).
  var NAV_GROUP = { food: 'navgroup.stock', planning: 'navgroup.plan', settings: 'navgroup.manage' };

  function navigate(p) {
    page = p; view = { search: '', cat: '', period: '', sort: 'category', activeOnly: false };
    render(); window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- shell
  var FLAG_NL = '<svg viewBox="0 0 9 6" aria-hidden="true"><rect width="9" height="6" fill="#21468B"/><rect width="9" height="4" fill="#fff"/><rect width="9" height="2" fill="#AE1C28"/></svg>';
  var FLAG_EN = '<svg viewBox="0 0 60 30" aria-hidden="true"><clipPath id="ukc"><path d="M0,0v30h60v-30z"/></clipPath><clipPath id="ukt"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath><g clip-path="url(#ukc)"><path d="M0,0v30h60v-30z" fill="#012169"/><path d="M0,0 60,30M60,0 0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 60,30M60,0 0,30" clip-path="url(#ukt)" stroke="#C8102E" stroke-width="4"/><path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/><path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6"/></g></svg>';

  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function shell() {
    var navHtml = NAV.map(function (n) {
      var id = n[0], count = id === 'trash' && data.trash.length ? ' (' + data.trash.length + ')' : '';
      return (NAV_GROUP[id] ? '<div class="navgroup">' + esc(t(NAV_GROUP[id])) + '</div>' : '') + '<button type="button" class="' + (page === id ? 'on' : '') + '" data-act="nav" data-id="' + id + '"><span class="navtitle"><span class="navicon">' + n[1] + '</span>' +
        esc(t('nav.' + id)) + count + '</span></button>';
    }).join('');
    byId('brandSub').textContent = t('app.subtitle');
    byId('nav').innerHTML = navHtml;
    var th = themePref();
    byId('langSwitch').innerHTML =
      '<button type="button" data-act="lang" data-id="nl" class="' + (lang === 'nl' ? 'on' : '') + '" aria-pressed="' + (lang === 'nl') + '" title="Nederlands">' + FLAG_NL + '<span>NL</span></button>' +
      '<button type="button" data-act="lang" data-id="en" class="' + (lang === 'en' ? 'on' : '') + '" aria-pressed="' + (lang === 'en') + '" title="English">' + FLAG_EN + '<span>EN</span></button>' +
      '<button type="button" class="themebtn" data-act="theme" title="' + esc(t('theme.' + th)) + '" aria-label="' + esc(t('theme.' + th)) + '">' + THEME_ICON[th] + '</button>';
    var showOffline = /^https?:$/.test(location.protocol) && !isIOS();
    var ob = byId('offlineBtn');
    ob.hidden = !showOffline;
    ob.innerHTML = '<span class="offline-icon" aria-hidden="true">⇩</span><span class="offline-text"><strong>' + esc(t('offline.btn')) + '</strong><small>' + esc(t('offline.sub')) + '</small></span>';
    ob.title = t('offline.tip'); ob.setAttribute('aria-label', t('offline.btn') + ' – ' + t('offline.sub'));
    byId('donateBtn').innerHTML = '<span class="dn-heart" aria-hidden="true">♥</span><span class="donate-text"><strong>' + esc(t('donate.btn')) + '</strong><small>' + esc(t('donate.btnSub')) + '</small></span>';
    byId('donateBtn').setAttribute('aria-label', t('donate.btn'));
    byId('footInfo').innerHTML = '<div class="credit"><span>' + esc(t('foot.version', { v: VERSION })) + '</span><span>' + esc(t('foot.by')) + '</span></div>';
    byId('mobileFoot').innerHTML = '<span>' + esc(t('foot.version', { v: VERSION })) + '</span><span>' + esc(t('foot.by')) + '</span>';
    document.documentElement.lang = lang;
    document.title = 'PrepPlanner ' + VERSION + ' · ' + t('app.subtitleShort');
  }

  var THEME_ICON = {
    auto: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
    dark: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="currentColor"/></svg>'
  };
  // Theme: 'auto' follows the device (prefers-color-scheme), or a fixed 'light' / 'dark'.
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function themePref() { var p = storeGet(THEMEKEY); return p === 'light' || p === 'dark' ? p : 'auto'; }
  function applyTheme() {
    var p = themePref(), dark = p === 'dark' || (p === 'auto' && !!(darkQuery && darkQuery.matches));
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
  function cycleTheme() {
    var next = { auto: 'light', light: 'dark', dark: 'auto' }[themePref()];
    storeSet(THEMEKEY, next); applyTheme(); render();
  }
  if (darkQuery) { if (darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme); else if (darkQuery.addListener) darkQuery.addListener(applyTheme); }
  applyTheme();
  function topBar() {
    var newBtn = (page === 'food' || page === 'gear' || page === 'consumables') ? '<button type="button" class="btn light" data-act="newItem">＋ ' + esc(t('btn.newItem')) + '</button>' : '';
    return '<div class="top"><div><h2>' + esc(t('nav.' + page)) + '</h2><p class="muted">' + esc(t('status.offline')) + ' · <span id="saveIndicator"></span></p></div>' +
      '<div class="actions"><button type="button" class="btn light" data-act="openProject">↥ ' + esc(t('btn.openProject')) + '</button>' +
      '<button type="button" class="btn" data-act="saveProject">↓ ' + esc(t('btn.saveProject')) + '</button>' + newBtn + '</div></div>' +
      '<p class="pagehelp">' + esc(t('help.' + page)) + '</p>';
  }

  function render() {
    syncHave();
    shell();
    var html = topBar();
    if (page === 'dashboard') html += dashboardHtml();
    else if (page === 'food' || page === 'gear' || page === 'consumables') html += itemsHtml();
    else if (page === 'planning') html += planningHtml();
    else if (page === 'shopping') html += shoppingHtml();
    else if (page === 'settings') html += settingsHtml();
    else if (page === 'categories') html += categoriesHtml();
    else if (page === 'trash') html += trashHtml();
    else html += backupHtml();
    byId('app').innerHTML = html;
    syncStatus();
    var onBtn = document.querySelector('#nav button.on');
    if (onBtn && onBtn.scrollIntoView && window.matchMedia && window.matchMedia('(max-width: 699px)').matches) {
      try { onBtn.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* old Safari */ }
    }
  }

  function card(label, value, sub) {
    return '<div class="card"><strong>' + esc(label) + '</strong><div class="metric">' + value + '</div><div class="sub">' + esc(sub) + '</div></div>';
  }

  // ---------------------------------------------------------------- dashboard
  // Every line that is needed (owned or not); the shopping list is the part not yet owned.
  function neededRows() {
    var rows = [];
    data.food.forEach(function (f) {
      if (!f.active) return;
      var c = foodCalc(f); if (c.pack <= 0) return;
      rows.push({ id: f.id, type: 'food', group: 'food', period: f.period, owned: f.owned, name: tx(f.name), catLabel: catLabel('food', f.cat), catType: 'food', catId: f.cat, qty: c.qty, unit: f.unit, packSize: num(f.pack), pack: haveLeft('food', f) || c.pack, link: f.link });
    });
    activeGear().forEach(function (g) {
      var c = gearCalc(g); if (c.qty <= 0 || c.pack <= 0) return;
      rows.push({ id: g.id, type: 'gear', group: g.group, owned: g.owned, name: tx(g.name), catLabel: catLabel('gear', g.cat), catType: 'gear', catId: g.cat, qty: c.qty, unit: g.unit, packSize: c.packSize, pack: haveLeft('gear', g) || c.pack, link: g.link });
    });
    systemLines().forEach(function (l) { rows.push({ id: l.id, type: 'system', group: 'consumables', owned: l.owned, name: l.name, catLabel: l.catLabel, catType: '', catId: l.catLabel, qty: l.qty, unit: l.unit, packSize: l.packSize, pack: sysLeft(l) || l.pack, link: '' }); });
    return rows;
  }
  function shopRows() { return neededRows().filter(function (r) { return !r.owned; }); }
  // 3.28 partial stock: x.have = packs at home. "owned" follows it: complete when have >= packs needed.
  // Ticking stores the packs needed at that moment, so if the need grows later the item becomes partial again.
  function packsNeeded(type, x) {
    if (!x.active) return 0;
    var c = type === 'food' ? foodCalc(x) : gearCalc(x);
    return c.qty > 0 && c.pack > 0 ? c.pack : 0;
  }
  function syncHave() {
    ['food', 'gear'].forEach(function (type) {
      data[type].forEach(function (x) {
        var n = packsNeeded(type, x);
        if (x.have === undefined || x.have === null) { if (x.owned && n > 0) x.have = n; return; }
        if (n > 0) x.owned = num(x.have) >= n;
      });
    });
    systemLines().forEach(function (l) {
      var hv = data.specialHave[l.id];
      if (hv === undefined || hv === null) { if (data.specialOwned[l.id]) data.specialHave[l.id] = l.pack; return; }
      if (num(hv) >= l.pack) data.specialOwned[l.id] = true; else delete data.specialOwned[l.id];
    });
  }
  function sysLeft(l) { var h = num(data.specialHave[l.id]); return h > 0 && h < l.pack ? l.pack - h : 0; }
  function haveLeft(type, x) { var n = packsNeeded(type, x), h = num(x.have); return n > 0 && h > 0 && h < n ? n - h : 0; }
  function progress(group) {
    var all = neededRows().filter(function (r) { return !group || r.group === group; });
    var have = all.filter(function (r) { return r.owned; }).length;
    return { have: have, total: all.length, left: all.length - have, pct: all.length ? 100 * have / all.length : 100 };
  }
  function progressCard(label, p) {
    return '<div class="card"><strong>' + esc(label) + '</strong><div class="metric">' + nfmt(p.have) + '<span class="metric-of"> / ' + nfmt(p.total) + '</span></div>' +
      '<div class="progress"><div style="width:' + p.pct + '%;background:' + (p.left ? '#4d91a0' : '#4a8b78') + '"></div></div>' +
      '<div class="sub" style="margin-top:7px">' + esc(p.left ? t('prog.left', { n: nfmt(p.left) }) : t('prog.done')) + '</div></div>';
  }

  function dashboardHtml() {
    var tt = T(), w = water(), h = heating(), cooking = cookingGasLitres();
    var tasksOpen = data.planning.filter(function (p) { return !p.done; }).length;
    var html = '';
    if (storeGet(WELCOMEKEY) !== '1') {
      html += '<div class="welcome" id="welcome"><div class="welcome-icon">⚙</div><div><strong>' + esc(t('welcome.title')) + '</strong><p>' + esc(t('welcome.text')) + '</p>' +
        '<button type="button" class="linkbtn" data-act="nav" data-id="settings">' + esc(t('welcome.link')) + ' →</button></div>' +
        '<button type="button" class="welcome-close" data-act="closeWelcome" aria-label="' + esc(t('btn.close')) + '">×</button></div>';
    }
    html += '<h3 class="dash-heading">' + esc(t('dash.overview')) + '</h3><div class="cards">' +
      card(t('dash.people'), nfmt(tt.people), t('dash.peopleSub')) +
      card(t('dash.days'), nfmt(tt.days), t('dash.daysSub')) +
      card(t('dash.reserve'), nfmt(S('15')) + '%', t('dash.reserveSub')) +
      card(t('dash.todo'), nfmt(tasksOpen), t('dash.todoSub')) + '</div>';
    html += '<h3 class="dash-heading">' + esc(t('dash.progress')) + '</h3><div class="cards">' +
      progressCard(t('nav.food'), progress('food')) + progressCard(t('nav.gear'), progress('gear')) +
      progressCard(t('nav.consumables'), progress('consumables')) + progressCard(t('dash.total'), progress('')) + '</div>';
    html += '<h3 class="dash-heading">' + esc(t('dash.required')) + '</h3><div class="cards">' +
      card(t('sys.drinkWater'), volL(ceil(w.drink)), t('dash.drinkSub')) +
      card(t('sys.householdWater'), volL(ceil(w.household)), t('dash.householdSub')) +
      card(t('dash.gas'), volL(cooking + h.litres, 1), t('dash.gasSub')) +
      card(t('dash.fuel'), volL(fuelLitres(), 1), t('dash.fuelSub')) + '</div>';
    html += '<div class="grid2">' + daysPanel() + babyPanel() + '</div>';
    html += '<h3 class="dash-heading">' + esc(t('dash.nutrition')) + '</h3>' + caloriePanel();
    html += '<section class="panel"><h3>' + esc(t('gas.title')) + '</h3><p>' + esc(t('gas.cooking')) + ': <b>' + nfmt(cooking, 1) + ' L</b> · ' + esc(t('gas.heating')) + ': <b>' + nfmt(h.litres, 1) + ' L</b></p>' +
      '<p class="muted">' + esc(h.missing ? t('gas.missing') : t('gas.note')) + '</p></section>';
    return html;
  }
  function daysPanel() {
    var rec = { '12': DEFAULTS.settings['12'], '13': DEFAULTS.settings['13'], '14': DEFAULTS.settings['14'] };
    var rows = [['regular', '12'], ['long', '13'], ['ration', '14']].map(function (p) {
      var days = S(p[1]), goal = Math.max(1, num(rec[p[1]])), pct = Math.min(100, 100 * days / goal), delta = days - goal;
      var diff = delta > 0 ? '<span class="above">' + esc(t(delta === 1 ? 'days.aboveOne' : 'days.above', { n: nfmt(delta) })) + '</span>' :
        delta < 0 ? '<span class="below">' + esc(t(-delta === 1 ? 'days.belowOne' : 'days.below', { n: nfmt(-delta) })) + '</span>' : '<span>' + esc(t('days.exact')) + '</span>';
      return '<div class="progress-row"><span>' + periodPill(p[0]) + '</span><b>' + esc(t('days.n', { n: nfmt(days) })) + '</b></div>' +
        '<div class="progress big"><div style="width:' + pct + '%;background:' + (days >= goal ? '#4a8b78' : '#7e9ab1') + '"></div></div>' +
        '<div class="days-expl"><span>' + esc(t('days.recommended', { n: nfmt(goal) })) + '</span>' + diff + '</div>';
    }).join('');
    return '<section class="panel"><h3>' + esc(t('dash.days')) + ' <span class="info" title="' + esc(t('days.tip')) + '">ⓘ</span></h3>' + rows + '</section>';
  }
  function babyPanel() {
    return '<section class="panel"><h3>' + esc(t('baby.title')) + '</h3><p class="muted">' + esc(t('baby.sub')) + '</p><div class="cards two">' +
      card(t('baby.perDay'), imp() ? ifmt(setShow('21', S('21'))) + ' fl oz' : nfmt(S('21'), 2) + ' L', t('baby.perBaby')) + card(t(imp() ? 'baby.powderGal' : 'baby.powder'), imp() ? ifmt(setShow('22', S('22'))) + ' oz/gal' : nfmt(S('22')) + ' g', t('baby.prepared')) +
      card(t('baby.extraWater'), imp() ? ifmt(setShow('23', S('23'))) + ' fl oz' : nfmt(S('23'), 2) + ' L', t('baby.perBabyDay')) + card(t('baby.babies'), nfmt(S('8')), t('baby.formulaFed')) + '</div></section>';
  }
  function calorieGroups() {
    var tt = T();
    return ['regular', 'long', 'ration'].map(function (p) {
      var days = periodDays(p, tt), items = data.food.filter(function (f) { return f.active && f.period === p && !f.baby; });
      var missing = items.filter(function (f) { return f.kcal === null || f.kcal === '' || f.kcal === undefined || num(f.kcal) < 0; });
      var energy = 0;
      if (days > 0) items.forEach(function (f) {
        if (missing.indexOf(f) >= 0) return;
        var c = foodCalc(f);
        energy += f.calc === 'rationBlocks' ? c.kcal / days : (p === 'ration' ? c.kcal : c.kcal / tt.reserve) / days;
      });
      return { period: p, days: days, req: tt.kcalDay, energy: energy, missing: missing };
    });
  }
  function compactKcal(v) {
    var n = Math.max(0, v);
    if (n >= 1e6) return nfmt(n / 1e6, 1) + 'M kcal';
    if (n >= 1000) return nfmt(n / 1000, n >= 1e5 ? 0 : 1) + 'K kcal';
    return nfmt(n) + ' kcal';
  }
  function caloriePanel() {
    var g = calorieGroups(), total = 0, missing = false;
    g.forEach(function (x) { total += x.energy * x.days; if (x.missing.length) missing = true; });
    var rows = g.map(function (x) {
      var pc = x.req ? 100 * x.energy / x.req : 0, ok = pc >= 99.5 && !x.missing.length;
      return '<div class="calrow"><div><strong>' + esc(t('period.' + x.period)) + '</strong> <span class="muted">' + esc(t('days.n', { n: nfmt(x.days) })) + '</span> ' +
        (x.missing.length ? '<span class="warn" title="' + esc(x.missing.map(function (f) { return tx(f.name); }).join(', ')) + '">⚠ ' + esc(t('cal.missing', { n: x.missing.length })) + '</span>' : '') +
        '</div><span>' + esc(t('cal.row', { total: compactKcal(x.energy * x.days), pc: nfmt(pc) })) + '</span></div>' +
        '<div class="progress"><div style="width:' + Math.max(0, Math.min(100, pc)) + '%;background:' + (ok ? '#4a8b78' : '#c18d4b') + '"></div></div>';
    }).join('');
    return '<section class="panel"><div class="cal-head"><h3>' + esc(t('cal.title')) + '</h3><div class="cal-total"><span>' + esc(t(missing ? 'cal.totalIncomplete' : 'cal.total')) + '</span><strong>' + compactKcal(total) + '</strong></div></div>' +
      rows + '<details class="howto"><summary>' + esc(t('cal.how')) + '</summary><p class="muted">' + esc(t('cal.howText')) + '</p></details></section>';
  }

  // ---------------------------------------------------------------- item lists
  function isBabyItem(x) { return !!x.baby || x.basis === 'babyPerDay' || x.basis === 'baby' || x.cat === 'babies' || x.cat === 'baby-food' || x.cat === 'babies-and-children'; }
  function isPetItem(x) { return x.cat === 'pets' || !!x.petKind; }
  // Items that do not apply right now: baby items without a baby, pet lines without (matching) pets,
  // the charger without rechargeable devices, and battery lines that come out at 0.
  function isHidden(x) {
    if (S('8') <= 0 && isBabyItem(x)) return true;
    if (isPetItem(x)) return !data.pets.length || (!!x.calc && gearCalc(x).qty <= 0);
    if (x.calc === 'charger') return !anyRech();
    if (x.calc === 'batteries') return gearCalc(x).qty <= 0;
    return false;
  }
  function pageItemsAll() {
    if (typeOf(page) === 'food') return data.food;
    return data.gear.filter(function (g) { return g.group === page && proVisible(g); });
  }
  function pageItems() { return pageItemsAll().filter(function (x) { return !isHidden(x); }); }
  function filteredItems() {
    var type = typeOf(page), q = view.search.trim().toLowerCase();
    var rows = pageItems().filter(function (x) {
      if (view.activeOnly && !x.active) return false;
      if (view.cat && x.cat !== view.cat) return false;
      if (type === 'food' && view.period && x.period !== view.period) return false;
      if (!q) return true;
      return [tx(x.name), catLabel(type, x.cat), type === 'food' ? t('period.' + x.period) : t('basis.' + x.basis)].some(function (s) { return String(s).toLowerCase().indexOf(q) >= 0; });
    });
    var order = { regular: 0, long: 1, ration: 2 };
    rows.sort(function (a, b) {
      if (view.sort === 'owned') return Number(a.owned) - Number(b.owned) || cmp(tx(a.name), tx(b.name));
      if (view.sort === 'name') return cmp(tx(a.name), tx(b.name));
      if (view.sort === 'period') return order[a.period] - order[b.period] || cmp(tx(a.name), tx(b.name));
      if (view.sort === 'pro') return Number(b.proGear) - Number(a.proGear) || cmp(catLabel(type, a.cat), catLabel(type, b.cat)) || cmp(tx(a.name), tx(b.name));
      return (type === 'food' ? order[a.period] - order[b.period] : 0) || cmp(catLabel(type, a.cat), catLabel(type, b.cat)) || Number(!!a.proGear) - Number(!!b.proGear) || cmp(tx(a.name), tx(b.name));
    });
    return rows;
  }
  function warnings(x, type) {
    var w = [];
    if (!tx(x.name).trim()) w.push(t('warn.name'));
    if (!tx(x.unit).trim()) w.push(t('warn.unit'));
    if (num(x.pack) <= 0 && x.calc !== 'cookingGas') w.push(t('warn.pack'));
    if (type === 'food' && !x.baby && (x.kcal === null || x.kcal === '' || x.kcal === undefined || num(x.kcal) < 0)) w.push(t('warn.kcal'));
    if (type === 'gear' && x.battery && x.calc !== 'batteries' && num(x.cells) <= 0) w.push(t('warn.cells'));
    if (type === 'gear' && !x.calc && x.basis !== 'manual' && num(x.norm) <= 0) w.push(t('warn.norm'));
    return w;
  }
  function itemsHtml() {
    var type = typeOf(page), all = pageItems();
    var cats = uniq(all.map(function (x) { return x.cat; })).sort(function (a, b) { return cmp(catLabel(type, a), catLabel(type, b)); });
    var filters = '<select data-act="viewCat" aria-label="' + esc(t('filter.category')) + '"><option value="">' + esc(t('filter.allCats')) + '</option>' +
      cats.map(function (c) { return '<option value="' + esc(c) + '"' + (view.cat === c ? ' selected' : '') + '>' + esc(catLabel(type, c)) + '</option>'; }).join('') + '</select>';
    if (type === 'food') filters += '<select data-act="viewPeriod" aria-label="' + esc(t('col.shelf')) + '"><option value="">' + esc(t('filter.allPeriods')) + '</option>' +
      ['regular', 'long', 'ration'].map(function (p) { return '<option value="' + p + '"' + (view.period === p ? ' selected' : '') + '>' + esc(t('period.' + p)) + '</option>'; }).join('') + '</select>';
    var sorts = [['category', 'sort.category'], ['name', 'sort.name'], ['owned', 'sort.owned']];
    if (type === 'food') sorts.splice(2, 0, ['period', 'sort.period']);
    if ((page === 'gear' || page === 'consumables') && data.proGearEnabled) sorts.push(['pro', 'sort.pro']);
    filters += '<select data-act="viewSort" aria-label="' + esc(t('filter.sort')) + '">' + sorts.map(function (s) { return '<option value="' + s[0] + '"' + (view.sort === s[0] ? ' selected' : '') + '>' + esc(t(s[1])) + '</option>'; }).join('') + '</select>';
    filters += '<label class="checkline"><input type="checkbox" data-act="viewActive"' + (view.activeOnly ? ' checked' : '') + '> ' + esc(t('filter.activeOnly')) + '</label>';
    var hiddenBaby = pageItemsAll().filter(function (x) { return S('8') <= 0 && isBabyItem(x); }).length;
    var hiddenPet = pageItemsAll().filter(function (x) { return !(data.pets || []).length && isPetItem(x) && !(S('8') <= 0 && isBabyItem(x)); }).length;
    var activeFilters = (view.cat ? 1 : 0) + (view.period ? 1 : 0) + (view.activeOnly ? 1 : 0);
    var pro = page === 'gear' || page === 'consumables' ? '<label class="checkline pro-toggle"><input type="checkbox" data-act="toggleProGear"' + (data.proGearEnabled ? ' checked' : '') + '> ' + esc(t('pro.show')) + '</label>' : '';
    return '<section class="panel"><div class="toolbar"><div class="left">' + searchBox('viewSearch', view.search, t('search.items')) +
      '<details class="morefilters"><summary>' + esc(t('filter.more')) + (activeFilters ? ' (' + activeFilters + ')' : '') + ' ▾</summary><div class="filter-list">' + filters + '</div></details></div>' +
      '<div class="right">' + pro + '<span class="muted">' + esc(t('items.count', { n: all.length })) + '</span></div></div>' +
      '<div id="itemTable">' + itemTable() + '</div><p class="muted small taphint">ⓘ ' + esc(t('items.tapHint')) + '</p>' + (hiddenBaby ? '<p class="muted small" style="margin-top:12px">ⓘ ' + esc(t('items.babyHidden', { n: hiddenBaby })) + '</p>' : '') +
      (hiddenPet ? '<p class="muted small" style="margin-top:6px">ⓘ ' + esc(t('items.petHidden', { n: hiddenPet })) + '</p>' : '') + '</section>';
  }
  function searchBox(act, value, placeholder) {
    return '<span class="searchwrap"><input type="search" class="search" data-act="' + act + '" value="' + esc(value) + '" placeholder="' + esc(placeholder) + '" aria-label="' + esc(placeholder) + '">' +
      '<button type="button" class="clearsearch" data-act="clearSearch" data-target="' + act + '" aria-label="' + esc(t('btn.clear')) + '" title="' + esc(t('btn.clear')) + '">×</button></span>';
  }
  function itemTable() {
    var type = typeOf(page), food = type === 'food', rows = filteredItems();
    var grouped = view.sort === 'category' || view.sort === 'pro';
    var head = '<tr><th>' + esc(t('col.have')) + '</th><th>' + esc(t('col.product')) + '</th>' + (grouped ? '' : '<th>' + esc(t('col.category')) + '</th>') + '<th>' + esc(food ? t('col.shelf') : t('col.basis')) + '</th><th>' +
      esc(t('col.required')) + '</th><th>' + esc(t('col.packs')) + '</th><th></th></tr>';
    var ncols = grouped ? 7 : 8, lastCat = null, lastPeriod = null, lastPro = null;
    var body = rows.map(function (x) {
      var groupRow = '';
      if (food && (view.sort === 'category' || view.sort === 'period') && x.period !== lastPeriod) {
        if (lastPeriod !== null) groupRow += '<tr class="grouprow period-gap"><td colspan="' + ncols + '"></td></tr>';
        lastPeriod = x.period; lastCat = null;
        groupRow += periodHeading(x.period, view.sort === 'period' ? rows.filter(function (y) { return y.period === x.period; }).length : null, ncols);
      }
      if (!food && view.sort === 'pro' && !!x.proGear !== lastPro) {
        lastPro = !!x.proGear; lastCat = null;
        groupRow += proHeading(lastPro, rows.filter(function (y) { return !!y.proGear === lastPro; }).length, ncols);
      }
      if (grouped && x.cat !== lastCat) {
        lastCat = x.cat;
        var n = rows.filter(function (y) { return y.cat === x.cat && (!food || y.period === x.period) && (view.sort !== 'pro' || !!y.proGear === !!x.proGear); }).length;
        groupRow += catHeading(type, x.cat, '', n, ncols);
      }
      var c = food ? foodCalc(x) : gearCalc(x), w = warnings(x, type), left = haveLeft(type, x);
      var basisCell = food ? periodPill(x.period) : '<span class="pill gray">' + esc(x.calc ? t('basis.auto') : t('basis.' + x.basis)) + '</span>';
      return groupRow + '<tr class="' + (x.active ? '' : 'off') + (x.owned ? ' owned' : '') + '"><td class="havecell">' + haveBtn('own', ' data-type="' + type + '" data-id="' + esc(x.id) + '"', x.owned, tx(x.name), !!left) + '</td>' +
        '<td class="name"><button type="button" class="namebtn" data-act="edit" data-type="' + type + '" data-id="' + esc(x.id) + '" title="' + esc(t('btn.edit')) + '">' + esc(tx(x.name)) + '</button>' + (food ? shelfTag(x) : '') + (w.length ? ' <span class="warn" title="' + esc(w.join('; ')) + '">⚠</span>' : '') + (x.proGear ? ' <span class="pro-tag">◆ Pro Gear</span>' : '') +
        (!x.active ? ' <span class="pill gray">' + esc(t('items.inactive')) + '</span>' : '') + '</td>' +
        (grouped ? '' : '<td>' + catPill(type, x.cat) + '</td>') + '<td>' + basisCell + '</td>' +
        '<td><b>' + (x.active ? quParts(c.qty, x.unit)[0] : '—') + '</b> ' + esc(x.active ? quParts(c.qty, x.unit)[1] : '') + '</td><td class="buy">' + (x.active && c.pack > 0 ? (left ? '<span class="part-left">' + esc(t('part.left', { x: buyFmt(left, food ? num(x.pack) : c.packSize, x.unit) })) + '</span><small class="part-have">' + esc(t('part.have', { h: nfmt(num(x.have)), n: nfmt(c.pack) })) + '</small>' : esc(buyFmt(c.pack, food ? num(x.pack) : c.packSize, x.unit))) : '—') + '</td>' +
        '<td></td></tr>'; // actions column kept empty (hidden): edit/delete via the product name
    }).join('');
    if (page === 'consumables' && !view.search && !view.cat && !view.activeOnly) {
      var sys = systemLines().map(function (l) {
        var sl = sysLeft(l);
        return '<tr class="sysrow' + (l.owned ? ' owned' : '') + '"><td class="havecell">' + haveBtn('ownSystem', ' data-id="' + esc(l.id) + '"', l.owned, l.name, !!sl) + '</td>' +
          '<td class="name"><button type="button" class="namebtn" data-act="editSystem" data-id="' + esc(l.id) + '" title="' + esc(t('have.title')) + '">' + esc(l.name) + '</button></td>' + (grouped ? '' : '<td>' + catPill('gear', l.catLabel, l.catLabel) + '</td>') + '<td><span class="pill gray">' + esc(t('basis.auto')) + '</span></td>' +
          '<td><b>' + (imp() && mkey(l.unit) ? quParts(l.qty, l.unit)[0] : nfmt(l.qty, 1)) + '</b> ' + esc(imp() && mkey(l.unit) ? quParts(l.qty, l.unit)[1] : l.unit) + '</td><td class="buy">' + (sl ? '<span class="part-left">' + esc(t('part.left', { x: buyFmt(sl, l.packSize, l.unit) })) + '</span><small class="part-have">' + esc(t('part.have', { h: (imp() && toImp(1, mkey(l.unit)) ? ifmt(toImp(num(data.specialHave[l.id]), mkey(l.unit))[0]) : nfmt(num(data.specialHave[l.id]))), n: buyFmt(l.pack, l.packSize, l.unit) })) + '</small>' : esc(buyFmt(l.pack, l.packSize, l.unit))) + '</td><td></td></tr>';
      }).join('');
      if (sys) body = (grouped ? catHeading('gear', '', t('items.autoGroup'), null, ncols) : '') + sys + body;
    }
    if (!body) body = '<tr><td colspan="' + ncols + '" class="empty">' + esc(t('items.none')) + '</td></tr>';
    return '<div class="tablewrap"><table class="items' + (grouped ? ' grouped' : '') + (food ? ' food' : '') + '"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }
  function refreshTable() { var el = byId('itemTable'); if (el) el.innerHTML = itemTable(); }

  // ---------------------------------------------------------------- modal
  var modalOnClose = null;
  function openModal(html, onClose) {
    byId('modalContent').innerHTML = html;
    byId('modal').hidden = false;
    document.body.classList.add('modal-open');
    modalOnClose = onClose || null;
    var first = byId('modalContent').querySelector('input:not([type=hidden]):not([type=checkbox]):not([disabled]),select,textarea');
    if (first && !('ontouchstart' in window)) { try { first.focus(); } catch (e) { /* ignore */ } }
  }
  function closeModal() {
    byId('modal').hidden = true; byId('modalContent').innerHTML = '';
    document.body.classList.remove('modal-open');
    if (modalOnClose) { var f = modalOnClose; modalOnClose = null; f(); }
  }

  // ---------------------------------------------------------------- edit item
  function field(label, control, opts) {
    opts = opts || {};
    return '<div class="field' + (opts.all ? ' all' : '') + '"><label>' + esc(label) + (opts.info ? ' <span class="info" title="' + esc(opts.info) + '">ⓘ</span>' : '') + '</label>' + control + (opts.small ? '<small>' + esc(opts.small) + '</small>' : '') + '</div>';
  }
  function input(name, value, type, extra) {
    return '<input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value === null || value === undefined ? '' : value) + '"' + (type === 'number' ? ' step="any" min="0" inputmode="decimal"' : '') + (extra || '') + '>';
  }
  function categorySelect(type, current) {
    var list = data.categories[type].slice().sort(function (a, b) { return cmp(tx(a.label), tx(b.label)); });
    return '<select name="cat" data-act="catSelect" data-type="' + type + '">' + list.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === current ? ' selected' : '') + '>' + esc(tx(c.label)) + '</option>'; }).join('') +
      '<option value="__new__">＋ ' + esc(t('cat.newOption')) + '</option></select>';
  }
  function editItem(type, id, groupHint) {
    var item = id ? find(data[type], function (x) { return x.id === id; }) : null;
    var isNew = !item;
    if (!item) item = type === 'food' ? { active: true, name: '', cat: 'other', period: 'regular', unit: 'g', daily: 0, kcal: null, pack: 1, link: '', note: '' } :
      { active: true, name: '', cat: 'other', group: groupHint || 'gear', kind: groupHint === 'consumables' ? 'consumable' : 'once', basis: 'manual', norm: 1, unit: t('unit.pcs'), pack: 1, battery: '', cells: 0, link: '', note: '', proGear: false };
    var group = type === 'food' ? 'food' : item.group;
    var f = '';
    f += field(t('f.mainGroup'), '<select name="mainGroup">' + ['food', 'gear', 'consumables'].map(function (g) { return '<option value="' + g + '"' + (group === g ? ' selected' : '') + '>' + esc(t('nav.' + g)) + '</option>'; }).join('') + '</select>',
      { small: item.calc ? t('f.calcLocked') : t('f.mainGroupHelp') });
    f += field(t('f.name'), input('name', tx(item.name), 'text', ' required'));
    f += field(t('f.category'), categorySelect(type, item.cat));
    if (type === 'food') {
      f += field(t('col.shelf'), '<select name="period">' + ['regular', 'long', 'ration'].map(function (p) { return '<option value="' + p + '"' + (item.period === p ? ' selected' : '') + '>' + esc(t('period.' + p)) + '</option>'; }).join('') + '</select>');
      f += field(t('f.shelf'), input('shelf', tx(item.shelf), 'text', ' placeholder="' + esc(t('f.shelfPh')) + '"'));
      f += field(t('f.unit'), input('unit', tx(item.unit)));
      f += item.calc ? field(t('f.daily'), input('daily', '', 'number', ' disabled placeholder="' + esc(t('rate.auto')) + '"'), { small: t('f.calcFood.' + item.calc) }) :
        field(t('f.daily'), input('daily', item.daily, 'number'), { small: t('f.dailyHelp') });
      f += field(t('f.kcal', { unit: tx(item.unit) === 'ml' ? 'ml' : 'g' }), input('kcal', item.kcal === null ? '' : item.kcal, 'number', ' placeholder="' + esc(t('f.kcalPlaceholder')) + '"'), { small: t('f.kcalHelp') });
      f += field(t('f.pack'), input('pack', item.pack, 'number'));
    } else {
      f += field(t('f.kind'), '<select name="kind"><option value="once"' + (item.kind === 'once' ? ' selected' : '') + '>' + esc(t('kind.once')) + '</option><option value="consumable"' + (item.kind === 'consumable' ? ' selected' : '') + '>' + esc(t('kind.consumable')) + '</option></select>');
      if (item.calc) {
        f += field(t('f.basis'), '<select disabled><option>' + esc(t('basis.auto')) + '</option></select>', { small: t('f.calcGear.' + item.calc) });
      } else {
        f += field(t('f.basis'), '<select name="basis">' + BASES.map(function (b) { return '<option value="' + b + '"' + (item.basis === b ? ' selected' : '') + '>' + esc(t('basis.' + b)) + '</option>'; }).join('') + '</select>', { small: t('f.basisHelp') });
        f += field(item.id === 'g72' ? t('f.diapers') : t('f.norm'), input('norm', item.norm, 'number'), item.id === 'g72' ? { small: t('f.diapersHelp') } : {});
      }
      f += field(t('f.unit'), input('unit', tx(item.unit)));
      f += item.calc === 'cookingGas' ? field(t('f.packQty'), input('pack', S('55'), 'number', ' disabled'), { small: t('f.gasPackHelp') }) : field(t('f.packQty'), input('pack', item.pack, 'number'));
      var bty = String(item.battery || '').toUpperCase(), canRech = RECH_TYPES.indexOf(bty) >= 0;
      if (item.calc === 'batteries') {
        f += field(t('f.battery'), input('battery', item.battery, 'text', ' disabled'));
        if (canRech) f += '<div class="field all rechbox"><p class="muted small">' + esc(t('bat.switchHelp')) + '</p><div class="actions">' +
          '<button type="button" class="btn light tiny" data-act="setRech" data-bat="' + esc(bty) + '" data-val="1">🔋 ' + esc(t('bat.allRech', { type: bty })) + '</button>' +
          '<button type="button" class="btn light tiny" data-act="setRech" data-bat="' + esc(bty) + '" data-val="0">' + esc(t('bat.allDisp', { type: bty })) + '</button></div></div>';
      } else {
        f += field(t('f.battery'), '<select name="battery">' + uniq(BATTERY_TYPES.concat([bty])).map(function (b) { return '<option value="' + esc(b) + '"' + (bty === b ? ' selected' : '') + '>' + esc(b || t('f.none')) + '</option>'; }).join('') + '</select>');
        f += field(t('f.cells'), input('cells', item.cells, 'number'));
        if (canRech && !isNew) {
          var line = batteryLineFor(bty, usesRech(item));
          f += '<div class="field all rechbox"><label class="checkline"><input type="checkbox" name="rech"' + (item.rech ? ' checked' : '') + '> 🔋 ' + esc(t('f.rech')) + '</label>' +
            (line ? '<small>' + esc(t('f.countsIn')) + ' <button type="button" class="linkbtn" data-act="edit" data-type="gear" data-id="' + esc(line.id) + '">' + esc(tx(line.name)) + '</button></small>' : '') + '</div>';
        }
      }
    }
    var okLink = /^https?:\/\/\S+$/i.test(String(item.link || '').trim());
    f += field(t('f.link'), '<div class="linkrow">' + input('link', item.link, 'url', ' placeholder="https://…" inputmode="url"') +
      (okLink ? '<a class="btn light tiny" href="' + esc(String(item.link).trim()) + '" target="_blank" rel="noopener noreferrer">' + esc(t('btn.open')) + ' ↗</a>' : '') + '</div>', { all: true });
    f += field(t('f.note'), '<textarea name="note" rows="3">' + esc(tx(item.note)) + '</textarea>', { all: true });
    var hb = '', hn = isNew ? 0 : packsNeeded(type, item);
    if (hn > 0) {
      var hh = Math.round(num(item.have)), hc = type === 'food' ? foodCalc(item) : gearCalc(item);
      hb = '<div class="havebox"><span class="hbtn' + (hh >= hn ? ' on' : hh > 0 ? ' part' : '') + '" aria-hidden="true"></span><label class="hb-title" for="haveIn">' + esc(t('have.title')) + '</label>' +
        '<input id="haveIn" type="number" name="have" min="0" step="1" inputmode="numeric" data-act="haveInput" data-need="' + hn + '" value="' + hh + '">' +
        '<span class="hb-of">' + esc(t('have.of', { x: buyFmt(hn, type === 'food' ? num(item.pack) : hc.packSize, item.unit) })) + '</span><span class="hb-state">' + esc(haveState(hh, hn)) + '</span>' +
        '<div class="hb-hint">' + esc(t('have.hint', { n: nfmt(hn) })) + '</div></div>';
    }
    var html = '<h3>' + esc(isNew ? t('edit.new') : t('edit.title')) + '</h3><form id="itemForm" data-type="' + type + '" data-id="' + esc(id || '') + '">' + hb + '<div class="fields">' + f + '</div>' +
      '<label class="checkline block"><input type="checkbox" name="active"' + (item.active ? ' checked' : '') + '> ' + esc(t('f.active')) + '</label><small class="muted">' + esc(t('f.activeHelp')) + '</small>' +
      (type === 'gear' ? '<label class="pro-box"><input type="checkbox" name="proGear"' + (item.proGear ? ' checked' : '') + '> <span><strong>Pro Gear</strong> · ' + esc(t('pro.help')) + '</span></label>' : '') +
      '<div class="modalfooter">' + (isNew ? '' : '<button type="button" class="btn danger" data-act="deleteFromModal" data-type="' + type + '" data-id="' + esc(id) + '">' + esc(t('btn.delete')) + '</button><button type="button" class="btn light" data-act="duplicate" data-type="' + type + '" data-id="' + esc(id) + '">⧉ ' + esc(t('btn.duplicate')) + '</button><span class="spacer"></span>') +
      '<button type="button" class="btn light" data-act="closeModal">' + esc(t('btn.cancel')) + '</button><button type="submit" class="btn">' + esc(t('btn.save')) + '</button></div></form>';
    openModal(html);
  }
  // Automatic lines (water, heating gas, batteries): only the "already at home" box. Water/gas in litres (gal in Imperial), batteries in pieces.
  function sysFactor(l) { return imp() && (mkey(l.unit) === 'L' || mkey(l.unit) === 'Lgas') ? 1 / 3.78541 : 1; }
  function editSystem(id) {
    var l = find(systemLines(), function (x) { return x.id === id; }); if (!l) return;
    var f = sysFactor(l), round = function (v) { return f === 1 ? Math.round(v) : Math.round(v * f * 10) / 10; };
    var h = num(data.specialHave[id]), n = round(l.pack), u = f === 1 ? tx(l.unit) : (mkey(l.unit) === 'Lgas' ? t('unit.galGas') : 'gal');
    openModal('<h3>' + esc(l.name) + '</h3><form id="sysHaveForm" data-id="' + esc(id) + '">' +
      '<div class="havebox"><span class="hbtn' + (h >= l.pack ? ' on' : h > 0 ? ' part' : '') + '" aria-hidden="true"></span><label class="hb-title" for="haveIn">' + esc(t('have.title')) + '</label>' +
      '<input id="haveIn" type="number" name="have" min="0" step="' + (f === 1 ? 1 : 0.1) + '" inputmode="decimal" data-act="haveInput" data-need="' + n + '" value="' + round(h) + '">' +
      '<span class="hb-of">' + esc(t('have.of', { x: nfmt(n, 1) + ' ' + u })) + '</span><span class="hb-state">' + esc(haveState(round(h), n)) + '</span>' +
      '<div class="hb-hint">' + esc(t('have.hintAuto')) + '</div></div>' +
      '<div class="modalfooter"><button type="button" class="btn light" data-act="closeModal">' + esc(t('btn.cancel')) + '</button><button type="submit" class="btn">' + esc(t('btn.save')) + '</button></div></form>');
  }
  function submitSysHave(form) {
    var id = form.getAttribute('data-id'), l = find(systemLines(), function (x) { return x.id === id; }); if (!l) { closeModal(); return; }
    var v = Math.max(0, num(form.elements.have.value)) / sysFactor(l);
    if (Math.abs(v - l.pack) < 0.06 / sysFactor(l)) v = l.pack; // a rounded gallon value that means "all"
    data.specialHave[id] = Math.round(v * 100) / 100;
    if (data.specialHave[id] >= l.pack) data.specialOwned[id] = true; else delete data.specialOwned[id];
    save(); closeModal(); render();
  }
  function haveState(h, n) { return h >= n ? t('have.done') : t('have.left', { n: nfmt(n - h) }); }
  function submitItem(form) {
    var type = form.getAttribute('data-type'), id = form.getAttribute('data-id');
    var get = function (n) { var el = form.elements[n]; return el && !el.disabled ? el.value : null; };
    var name = String(get('name') || '').trim();
    if (!name) { alert(t('alert.name')); return; }
    var item = id ? find(data[type], function (x) { return x.id === id; }) : null;
    var isNew = !item;
    if (!item) item = type === 'food' ? { id: uid('f'), owned: false, name: '' } : { id: uid('g'), owned: false, name: '', group: 'gear' };
    setTx(item, 'name', name);
    item.cat = get('cat') && get('cat') !== '__new__' ? get('cat') : (item.cat || 'other');
    var unit = get('unit'); if (unit !== null) setTx(item, 'unit', unit.trim());
    var note = get('note'); if (note !== null) setTx(item, 'note', note);
    item.link = String(get('link') || '').trim();
    item.active = form.elements.active.checked;
    if (form.elements.have) { item.have = Math.max(0, Math.round(num(form.elements.have.value))); item.owned = item.have >= num(form.elements.have.getAttribute('data-need')); }
    if (get('pack') !== null) item.pack = Math.max(0, num(get('pack')));
    if (type === 'food') {
      item.period = get('period') || 'regular';
      var shelf = get('shelf'); if (shelf !== null) setTx(item, 'shelf', shelf.trim());
      if (get('daily') !== null) item.daily = Math.max(0, num(get('daily')));
      var k = get('kcal'); item.kcal = k === null || String(k).trim() === '' ? null : Math.max(0, num(k));
    } else {
      item.kind = get('kind') || 'once';
      if (get('basis') !== null) item.basis = get('basis');
      if (get('norm') !== null) item.norm = Math.max(0, num(get('norm')));
      if (get('battery') !== null) item.battery = String(get('battery')).toUpperCase();
      if (get('cells') !== null) item.cells = Math.max(0, num(get('cells')));
      if (form.elements.rech) item.rech = form.elements.rech.checked;
      item.proGear = !!(form.elements.proGear && form.elements.proGear.checked);
    }
    var target = form.elements.mainGroup ? form.elements.mainGroup.value : (type === 'food' ? 'food' : item.group);
    if (isNew) data[type].push(item);
    if (type === 'gear' && target !== 'food') item.group = target;
    else if (type !== (target === 'food' ? 'food' : 'gear') && !item.calc) moveItem(item, type, target);
    save(); closeModal(); render();
  }
  function moveItem(item, from, target) {
    data[from] = data[from].filter(function (x) { return x !== item; });
    var to = target === 'food' ? 'food' : 'gear';
    var oldCat = catLabel(from, item.cat);
    var moved = { id: uid(to === 'food' ? 'f' : 'g'), active: item.active, owned: item.owned, have: item.have, name: item.name, unit: item.unit, pack: item.pack, link: item.link, note: item.note };
    moved.cat = ensureCategory(to, oldCat, lang);
    if (to === 'food') { moved.period = 'regular'; moved.daily = 0; moved.kcal = null; }
    else { moved.group = target; moved.kind = target === 'consumables' ? 'consumable' : 'once'; moved.basis = 'manual'; moved.norm = 1; moved.battery = ''; moved.cells = 0; moved.proGear = false; }
    data[to].push(moved);
  }
  function duplicateItem(type, id) {
    var x = find(data[type], function (y) { return y.id === id; }); if (!x) return;
    var c = clone(x); c.id = uid(type === 'food' ? 'f' : 'g'); c.owned = false; delete c.have; delete c.calc; delete c.calcRole;
    c.name = tx(x.name) + ' ' + t('dup.suffix');
    data[type].push(c); save(); closeModal(); render();
  }
  function deleteItem(type, id) {
    var x = find(data[type], function (y) { return y.id === id; }); if (!x) return;
    if (!confirm(t('confirm.toTrash', { name: tx(x.name) }))) return;
    data[type] = data[type].filter(function (y) { return y !== x; });
    data.trash.push({ type: type, item: x, deletedAt: new Date().toISOString() });
    save(); render();
  }

  // ---------------------------------------------------------------- planning
  function planningHtml() {
    var done = data.planning.filter(function (p) { return p.done; }).length, tasks = data.planning.length;
    var html = '<div class="privacyhead"><b>🔒 ' + esc(t('plan.privacyTitle')) + '</b><div>' + esc(t('plan.privacy')) + '</div></div>';
    html += '<div class="cards three">' + card(t('dash.todo'), nfmt(tasks - done), t('plan.todoSub')) + card(t('plan.done'), nfmt(done), t('plan.doneSub')) + card(t('plan.contacts'), nfmt(data.contacts.length + 1), t('plan.contactsSub')) + '</div>';
    var ice = data.iceContact;
    html += '<section class="panel"><div class="toolbar"><h3>' + esc(t('plan.contactsTitle')) + '</h3><div class="actions"><button type="button" class="btn light" data-act="printContacts">⎙ ' + esc(t('plan.printContacts')) + '</button>' +
      '<button type="button" class="btn" data-act="addContact">＋ ' + esc(t('plan.addContact')) + '</button></div></div><p class="muted">' + esc(t('plan.contactsHelp')) + '</p>' +
      '<div class="ice-card"><div class="ice-title"><b>' + esc(t('ice.title')) + '</b><span>In Case of Emergency</span></div><div class="ice-fields">' +
      '<label>' + esc(t('ice.name')) + '<input type="text" data-act="ice" data-field="name" value="' + esc(ice.name) + '" placeholder="' + esc(t('ice.namePh')) + '"></label>' +
      '<label>' + esc(t('ice.phone')) + '<input type="tel" data-act="ice" data-field="phone" value="' + esc(ice.phone) + '" placeholder="' + esc(t('ice.phonePh')) + '"></label></div></div>' +
      '<div class="tablewrap contactwrap"><table><thead><tr><th>' + esc(t('c.name')) + '</th><th>' + esc(t('c.group')) + '</th><th>' + esc(t('c.phone')) + '</th><th>' + esc(t('c.address')) + '</th><th>' + esc(t('c.note')) + '</th><th></th></tr></thead><tbody>' +
      data.contacts.map(function (c) {
        var inp = function (f, v, typ) { return '<td><input type="' + (typ || 'text') + '" data-act="contact" data-id="' + esc(c.id) + '" data-field="' + f + '" value="' + esc(v) + '" aria-label="' + esc(t('c.' + f)) + '"></td>'; };
        return '<tr>' + inp('name', tx(c.name)) + inp('cat', tx(c.cat)) + inp('phone', c.phone, 'tel') + inp('address', c.address) + inp('note', tx(c.note)) +
          '<td><button type="button" class="btn danger tiny" data-act="removeContact" data-id="' + esc(c.id) + '">' + esc(t('btn.delete')) + '</button></td></tr>';
      }).join('') + '</tbody></table></div></section>';
    var cats = uniq(data.planning.map(function (p) { return tx(p.cat) || t('cat.other'); })).sort(cmp);
    html += '<section class="panel"><div class="toolbar"><h3>' + esc(t('plan.checklist')) + '</h3><div class="actions"><button type="button" class="btn light" data-act="printTasks">⎙ ' + esc(t('plan.printTasks')) + '</button>' +
      '<button type="button" class="btn" data-act="editTask">＋ ' + esc(t('plan.addTask')) + '</button></div></div>' +
      '<div class="toolbar"><div class="left">' + searchBox('taskSearch', '', t('plan.search')) + '</div><span class="muted">' + esc(t('plan.progress', { done: done, total: tasks })) + '</span></div>' +
      '<div class="tablewrap"><table class="items grouped plantable"><thead><tr><th class="havecell"></th><th>' + esc(t('plan.colTask')) + '</th><th></th></tr></thead><tbody>' +
      cats.map(function (cat) {
        var list = data.planning.filter(function (p) { return (tx(p.cat) || t('cat.other')) === cat; }).sort(function (a, b) { return cmp(tx(a.name), tx(b.name)); });
        var col = PALETTE[hashIndex(cat)];
        // same look as the item lists: coloured category heading, round tick, name opens the edit window (delete is there)
        return '<tr class="grouprow"><td colspan="3" style="border-bottom-color:' + col[2] + '"><span class="grp-bar" style="background:' + col[2] + '"></span><span class="grp-title">' + esc(cat) + '</span> <span class="grp-count">· ' + esc(t(list.length === 1 ? 'plan.taskOne' : 'plan.taskCount', { n: list.length })) + '</span></td></tr>' +
          list.map(function (p) {
            return '<tr class="' + (p.done ? 'owned' : '') + '" data-task-row><td class="havecell">' + haveBtn('toggleTask', ' data-id="' + esc(p.id) + '"', p.done, tx(p.name)) + '</td>' +
              '<td class="name"><button type="button" class="namebtn" data-act="editTask" data-id="' + esc(p.id) + '" title="' + esc(t('btn.edit')) + '">' + esc(tx(p.name)) + '</button>' +
              (tx(p.note) ? '<small class="tasknote">' + esc(tx(p.note)) + '</small>' : '') + (p.review ? '<small class="tasknote">' + esc(t('plan.review')) + ': ' + esc(p.review) + '</small>' : '') + '</td><td></td></tr>';
          }).join('');
      }).join('') + '</tbody></table></div></section>';
    return html;
  }
  function editTask(id) {
    var p = id ? find(data.planning, function (x) { return x.id === id; }) : null;
    var cats = uniq(data.planning.map(function (x) { return tx(x.cat); }).filter(Boolean)).sort(cmp);
    var html = '<h3>' + esc(p ? t('task.edit') : t('task.new')) + '</h3><form id="taskForm" data-id="' + esc(id || '') + '"><div class="fields two">' +
      field(t('f.category'), '<input name="cat" list="taskCats" value="' + esc(p ? tx(p.cat) : '') + '" placeholder="' + esc(t('cat.other')) + '"><datalist id="taskCats">' + cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>') +
      field(t('task.review'), input('review', p ? p.review : '', 'date')) +
      field(t('task.name'), input('name', p ? tx(p.name) : '', 'text', ' required'), { all: true }) +
      field(t('f.note'), '<textarea name="note" rows="3">' + esc(p ? tx(p.note) : '') + '</textarea>', { all: true }) +
      '</div><div class="modalfooter">' + (p ? '<button type="button" class="btn danger" data-act="removeTask" data-id="' + esc(p.id) + '">' + esc(t('btn.delete')) + '</button><span class="spacer"></span>' : '') +
      '<button type="button" class="btn light" data-act="closeModal">' + esc(t('btn.cancel')) + '</button><button type="submit" class="btn">' + esc(t('btn.save')) + '</button></div></form>';
    openModal(html);
  }
  function submitTask(form) {
    var id = form.getAttribute('data-id'), name = form.elements.name.value.trim();
    if (!name) { alert(t('alert.name')); return; }
    var p = id ? find(data.planning, function (x) { return x.id === id; }) : null;
    if (!p) { p = { id: uid('p'), done: false, name: '', cat: '', note: '', review: '' }; data.planning.push(p); }
    setTx(p, 'name', name); setTx(p, 'cat', form.elements.cat.value.trim() || t('cat.other')); setTx(p, 'note', form.elements.note.value);
    p.review = form.elements.review.value;
    save(); closeModal(); render();
  }

  // ---------------------------------------------------------------- shopping list
  function shoppingHtml() {
    var q = shopSearch.trim().toLowerCase(), all = shopRows();
    var rows = all.filter(function (r) { return !q || r.name.toLowerCase().indexOf(q) >= 0 || r.catLabel.toLowerCase().indexOf(q) >= 0; });
    rows.sort(function (a, b) { return shopSort === 'category' ? cmp(a.catLabel, b.catLabel) || cmp(a.name, b.name) : cmp(a.name, b.name); });
    var html = '<div class="toolbar"><div class="left">' + searchBox('shopSearch', shopSearch, t('shop.search')) +
      '<label class="muted inline">' + esc(t('shop.sortBy')) + ' <select data-act="shopSort"><option value="name"' + (shopSort === 'name' ? ' selected' : '') + '>' + esc(t('shop.sortName')) + '</option><option value="category"' + (shopSort === 'category' ? ' selected' : '') + '>' + esc(t('shop.sortCat')) + '</option></select></label></div>' +
      '<div class="actions"><button type="button" class="btn light" data-act="exportPdf">⎙ ' + esc(t('shop.pdf')) + '</button><button type="button" class="btn" data-act="exportXlsx">↓ ' + esc(t('shop.xlsx')) + '</button></div></div>';
    ['food', 'gear', 'consumables'].forEach(function (g) {
      var list = rows.filter(function (r) { return r.group === g; }), totalGroup = all.filter(function (r) { return r.group === g; }).length;
      var pr = progress(g);
      html += '<section class="panel"><div class="shophead"><h3>' + esc(t('nav.' + g)) + ' · ' + esc(t('shop.still', { n: list.length })) + '</h3><span class="muted">' + esc(t('prog.have', { have: nfmt(pr.have), total: nfmt(pr.total) })) + '</span></div>' +
        '<div class="progress" style="margin-bottom:14px"><div style="width:' + pr.pct + '%;background:' + (pr.left ? '#4d91a0' : '#4a8b78') + '"></div></div>' +
        (list.length ? (g === 'food' ? shopFoodTables(list) : shopTable(list)) : (q && totalGroup ? '<p class="muted">' + esc(t('shop.noResults')) + '</p>' : readyMessage())) + '</section>';
    });
    return html;
  }
  function readyMessage() { return '<div class="ready"><div class="ready-icon">✓</div><strong>' + esc(t('shop.readyTitle')) + '</strong><p>' + esc(t('shop.readyText')) + '</p></div>'; }
  function shopFoodTables(list) {
    return ['regular', 'long', 'ration'].map(function (p) {
      var part = list.filter(function (r) { return r.period === p; });
      return part.length ? '<div class="shop-period"><table class="shophdr"><tbody>' + periodHeading(p, part.length, 1) + '</tbody></table>' + shopTable(part) + '</div>' : '';
    }).join('');
  }
  function shopTable(list) {
    var groups = shopSort === 'category' ? uniq(list.map(function (r) { return r.catLabel; })).map(function (c) { return [c, list.filter(function (r) { return r.catLabel === c; })]; }) : [['', list]];
    return groups.map(function (gr) {
      var first = gr[1][0];
      return (gr[0] ? '<table class="shophdr"><tbody>' + (first.catType ? catHeading(first.catType, first.catId, '', gr[1].length, 1) : catHeading('gear', '', gr[0], gr[1].length, 1)) + '</tbody></table>' : '') +
        '<div class="tablewrap"><table class="shop"><thead><tr><th>' + esc(t('col.inStock')) + '</th><th>' + esc(t('col.product')) + '</th><th>' + esc(t('col.required')) + '</th><th>' + esc(t('col.toBuy')) + '</th><th>' + esc(t('col.link')) + '</th></tr></thead><tbody>' +
        gr[1].map(function (r) {
          return '<tr><td><input type="checkbox" data-act="shopCheck" data-type="' + r.type + '" data-id="' + esc(r.id) + '" aria-label="' + esc(t('col.inStock') + ': ' + r.name) + '"></td><td class="name">' + esc(r.name) +
            '<small class="phone-only">' + esc(t('col.required')) + ': ' + quParts(r.qty, r.unit).join(' ') + '</small></td>' +
            '<td>' + quParts(r.qty, r.unit).join(' ') + '</td><td class="buy"><b>' + esc(buyFmt(r.pack, r.packSize, r.unit)) + '</b></td>' +
            '<td>' + (/^https?:\/\//i.test(r.link || '') ? '<a class="order-link" href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer">' + esc(t('btn.buy')) + ' ↗</a>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }).join('');
  }

  // ---------------------------------------------------------------- settings
  var SETTING_GROUPS = [['set.household', ['6', '7', '8', '36', '40']], ['set.periods', ['12', '13', '14', '15']], ['set.nutrition', ['20', '85', '86']],
    ['set.baby', ['21', '22', '23']], ['set.water', ['52', '53']], ['set.gear', ['38', '42', '54', '55', '56', '57', '58', '59', '60', '61']], ['set.heating', ['121', '122']]];
  function petsPanel() {
    var seg = function (act, id, opts, cur) {
      return '<div class="seg">' + opts.map(function (o) { return '<button type="button" class="' + (o === cur ? 'on' : '') + '" data-act="' + act + '" data-id="' + esc(id) + '" data-val="' + o + '">' + esc(t('pet.' + o)) + '</button>'; }).join('') + '</div>';
    };
    var cards = data.pets.map(function (p) {
      return '<div class="petcard"><div class="pettop">' + seg('petKind', p.id, ['cat', 'dog', 'other'], p.kind) +
        '<button type="button" class="petdel" data-act="petDel" data-id="' + esc(p.id) + '" title="' + esc(t('btn.delete')) + '" aria-label="' + esc(t('btn.delete')) + '">×</button></div>' +
        seg('petSize', p.id, ['small', 'large'], p.size) +
        '<div class="petrow"><label>' + esc(t('pet.food')) + '<span><input type="number" step="any" min="0" inputmode="decimal" data-act="petField" data-field="food" data-id="' + esc(p.id) + '" value="' + esc(imp() ? Math.round(p.food / 28.3495 * 100) / 100 : p.food) + '"> ' + (imp() ? 'oz' : 'g') + '</span></label>' +
        '<label>' + esc(t('pet.water')) + '<span><input type="number" step="any" min="0" inputmode="decimal" data-act="petField" data-field="water" data-id="' + esc(p.id) + '" value="' + esc(imp() ? Math.round(p.water * 1000 / 29.5735 * 10) / 10 : p.water) + '"> ' + (imp() ? 'fl oz' : 'L') + '</span></label></div></div>';
    }).join('');
    return '<section class="panel" id="petsPanel"><h3>' + esc(t('pet.title')) + '</h3><p class="muted">' + esc(t('pet.help')) + '</p><div class="pets">' + cards +
      '<button type="button" class="petadd" data-act="petAdd">+ ' + esc(t('pet.add')) + '</button></div></section>';
  }
  function settingsHtml() {
    var tt = T();
    var html = '<div class="notice">' + t('set.notice') + '</div>';
    html += '<div class="actions" style="margin-bottom:18px"><button type="button" class="btn light" data-act="rerunSetup">⚙ ' + esc(t('set.rerunSetup')) + '</button></div>';
    html += '<section class="panel" id="unitsPanel"><h3>' + esc(t('set.unitsTitle')) + '</h3><div class="unitrow"><span>' + esc(t('set.unitsLabel')) + '</span><div class="seg unitseg">' +
      ['metric', 'imperial'].map(function (u) { return '<button type="button" class="' + (unitSys === u ? 'on' : '') + '" data-act="unitSys" data-id="' + u + '" aria-pressed="' + (unitSys === u) + '">' + esc(t('set.' + u)) + '</button>'; }).join('') +
      '</div></div><p class="muted small">' + esc(t('set.unitsHelp')) + '</p></section>';
    html += '<section class="panel"><h3>' + esc(t('set.calTitle')) + '</h3><p>' + esc(t('set.calText')) + '</p><p><b>' + esc(t('set.calTotal', { kcal: nfmt(tt.kcalDay) })) + '</b></p></section>';
    SETTING_GROUPS.forEach(function (gr, gi) {
      if (gi === 1) html += petsPanel();
      html += '<section class="panel"><h3>' + esc(t(gr[0])) + '</h3>' + (gr[0] === 'set.heating' ? '<p class="muted">' + esc(t('set.heatingHelp')) + '</p>' : '') + '<div class="fields">' + gr[1].map(function (k) {
        var guide = I18N[lang]['guide.' + k], def = DEFAULTS.settings[k];
        return '<div class="field"><label>' + esc(t('s.' + k)) + ' <span class="muted">(' + esc(setUnit(k)) + ')</span>' + (guide ? ' <span class="info" title="' + esc(t('guideSrc.' + k)) + '">ⓘ</span>' : '') + '</label>' +
          '<input type="number" step="any" min="0" inputmode="decimal" data-act="setting" data-key="' + k + '" value="' + esc(setShow(k, data.settings[k])) + '">' +
          '<small>' + esc(guide ? t('set.recommended', { text: guide }) + (setFactor(k) !== 1 ? ' (≈ ' + ifmt(setShow(k, def)) + ' ' + setUnit(k).split(' ')[0] + ')' : '') : t('set.default', { v: setFactor(k) !== 1 ? ifmt(setShow(k, def)) : nfmt(def, 2) })) + '</small></div>';
      }).join('') + '</div>' + (gr[0] === 'set.heating' && heating().missing ? '<p class="muted">ⓘ ' + esc(t('gas.missing')) + '</p>' : '') + '</section>';
    });
    return html;
  }

  // ---------------------------------------------------------------- categories / trash / backup
  function categoriesHtml() {
    return '<div class="grid2 even">' + ['food', 'gear'].map(function (type) {
      var list = data.categories[type].slice().sort(function (a, b) { return cmp(tx(a.label), tx(b.label)); });
      return '<section class="panel"><h3>' + esc(t(type === 'food' ? 'cat.foodTitle' : 'cat.gearTitle')) + '</h3><form class="toolbar" data-form="addCategory" data-type="' + type + '"><input name="label" placeholder="' + esc(t('cat.newPh')) + '"><button type="submit" class="btn">' + esc(t('btn.add')) + '</button></form>' +
        list.map(function (c) {
          var used = data[type].filter(function (x) { return x.cat === c.id; }).length;
          return '<div class="catrow"><button type="button" class="swatch" data-act="catColor" data-type="' + type + '" data-id="' + esc(c.id) + '" title="' + esc(t('cat.color')) + '" aria-label="' + esc(t('cat.color')) + '" style="background:' + catColor(type, c.id)[0] + ';border-color:' + catColor(type, c.id)[1] + '"></button>' + catPill(type, c.id) + ' <span class="muted small">' + esc(t('cat.used', { n: used })) + '</span><div class="actions">' +
            '<button type="button" class="btn light tiny" data-act="renameCat" data-type="' + type + '" data-id="' + esc(c.id) + '">' + esc(t('btn.rename')) + '</button>' +
            (c.id === 'other' ? '' : '<button type="button" class="btn danger tiny" data-act="removeCat" data-type="' + type + '" data-id="' + esc(c.id) + '">' + esc(t('btn.delete')) + '</button>') + '</div></div>';
        }).join('') + '</section>';
    }).join('') + '</div><p class="muted">' + esc(t('cat.consNote')) + '</p>';
  }
  function trashHtml() {
    return '<section class="panel"><h3>' + esc(t('nav.trash')) + ' (' + data.trash.length + ')</h3><p class="muted">' + esc(t('trash.help')) + '</p><div class="tablewrap"><table><thead><tr><th>' + esc(t('trash.type')) + '</th><th>' + esc(t('col.product')) + '</th><th>' + esc(t('trash.date')) + '</th><th>' + esc(t('col.actions')) + '</th></tr></thead><tbody>' +
      (data.trash.map(function (x, i) {
        return '<tr><td>' + esc(t('trash.' + x.type)) + '</td><td class="name">' + esc(tx(x.item.name)) + '</td><td>' + esc(String(x.deletedAt || '').slice(0, 10)) + '</td><td><div class="table-actions"><button type="button" class="btn light tiny" data-act="restore" data-i="' + i + '">' + esc(t('btn.restore')) + '</button>' +
          '<button type="button" class="btn danger tiny" data-act="deleteForever" data-i="' + i + '">' + esc(t('btn.deleteForever')) + '</button></div></td></tr>';
      }).join('') || '<tr><td colspan="4" class="empty">' + esc(t('trash.empty')) + '</td></tr>') + '</tbody></table></div></section>';
  }
  function backupHtml() {
    return '<section class="panel"><h3>' + esc(t('bk.title')) + '</h3><p>' + t('bk.text') + '</p><div class="actions"><button type="button" class="btn" data-act="saveProject">↓ ' + esc(t('bk.save')) + '</button><button type="button" class="btn light" data-act="openProject">↥ ' + esc(t('btn.openProject')) + '</button></div></section>' +
      '<section class="panel"><h3>' + esc(t('bk.ipadTitle')) + '</h3><p>' + esc(t('bk.ipadText')) + '</p></section>' +
      '<section class="panel"><h3>' + esc(t('bk.resetTitle')) + '</h3><p>' + esc(t('bk.resetText')) + '</p><button type="button" class="btn danger" data-act="reset">' + esc(t('bk.reset')) + '</button></section>' +
      '<section class="panel"><h3>' + esc(t('bk.publishTitle')) + '</h3><p>' + esc(t('bk.publishText')) + '</p><p class="muted">' + esc(t('bk.publishWarn')) + '</p><button type="button" class="btn" data-act="publish">↓ ' + esc(t('bk.publish')) + '</button></section>' +
      '<div class="notice">' + esc(t('bk.notice')) + '</div>';
  }

  // ---------------------------------------------------------------- files: project, xlsx, publish
  function download(name, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function saveProject() {
    try { download('PrepPlanner_' + t('file.project') + '_' + today() + '.json', JSON.stringify(data, null, 2), 'application/json'); markExported(); setTimeout(savedPopup, 400); }
    catch (e) { alert(t('alert.downloadFailed') + ' ' + e.message); }
  }
  // Shown after "Save project": confirmation + a friendly, optional donation request.
  function savedPopup() {
    var ask = storeGet(DONATEASKKEY) !== '0';
    openModal('<div class="saved-pop"><h3>✅ ' + esc(t('saved.title')) + '</h3><p>' + esc(t('saved.text')) + '</p>' +
      (ask ? '<div class="saved-ask"><p><b>' + esc(t('saved.askTitle')) + '</b></p><p>' + esc(t('saved.ask')) + '</p></div>' : '') +
      '<div class="actions">' + (ask ? '<button type="button" class="btn" data-act="donate">♥ ' + esc(t('donate.btn')) + '</button>' : '') +
      '<button type="button" class="btn light" data-act="closeModal">' + esc(t('btn.close')) + '</button></div>' +
      (ask ? '<label class="checkline small muted"><input type="checkbox" data-act="hideDonateAsk"> ' + esc(t('saved.hideAsk')) + '</label>' : '') + '</div>');
  }
  function openProjectFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var obj;
      try { obj = JSON.parse(String(reader.result)); } catch (e) { alert(t('alert.invalidFile')); return; }
      if (!isNewProject(obj) && !isOldProject(obj)) { alert(t('alert.invalidFile')); return; }
      if (!confirm(t('confirm.openProject'))) return;
      data = isNewProject(obj) ? normalize(obj) : normalize(migrateOld(obj));
      save(); markExported(); render();
    };
    reader.onerror = function () { alert(t('alert.invalidFile')); };
    reader.readAsText(file);
  }
  function publicProject() {
    var o = clone(data);
    o.contacts = clone(DEFAULTS.contacts); o.iceContact = { name: '', phone: '' };
    o.planning.forEach(function (p) { p.done = false; p.review = ''; });
    o.food.forEach(function (x) { x.owned = false; delete x.have; }); o.gear.forEach(function (x) { x.owned = false; delete x.have; });
    o.specialOwned = {}; o.specialHave = {}; o.trash = [];
    return o;
  }
  function publishDefaults() {
    if (!confirm(t('confirm.publish'))) return;
    try {
      var doc = new DOMParser().parseFromString(PAGE_SOURCE, 'text/html');
      doc.getElementById('pp-default-data').textContent = JSON.stringify(publicProject()).replace(/</g, '\\u003c');
      download('PrepPlanner.html', '<!DOCTYPE html>\n' + doc.documentElement.outerHTML, 'text/html;charset=utf-8');
      alert(t('alert.published'));
    } catch (e) { alert(t('alert.downloadFailed') + ' ' + e.message); }
  }

  var crcTable = null;
  function crc32(bytes) {
    if (!crcTable) { crcTable = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
    var crc = -1; for (var i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
    return (crc ^ -1) >>> 0;
  }
  function utf8(s) { return new TextEncoder().encode(s); }
  function zipStore(files) {
    var parts = [], central = [], offset = 0;
    var u16 = function (n) { return [n & 255, (n >>> 8) & 255]; }, u32 = function (n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; };
    Object.keys(files).forEach(function (name) {
      var b = utf8(files[name]), nm = utf8(name), crc = crc32(b);
      var header = new Uint8Array([80, 75, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0, 0].concat(u32(crc), u32(b.length), u32(b.length), u16(nm.length), [0, 0]));
      parts.push(header, nm, b);
      central.push(new Uint8Array([80, 75, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0, 0].concat(u32(crc), u32(b.length), u32(b.length), u16(nm.length), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], u32(offset))), nm);
      offset += header.length + nm.length + b.length;
    });
    var csize = 0; central.forEach(function (c) { csize += c.length; });
    var count = Object.keys(files).length;
    var end = new Uint8Array([80, 75, 5, 6, 0, 0, 0, 0].concat(u16(count), u16(count), u32(csize), u32(offset), [0, 0]));
    return new Blob(parts.concat(central, [end]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xmlEsc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]; }); }
  function exportXlsx() {
    var rows = [[t('col.group'), t('col.category'), t('col.product'), t('col.required'), t('f.unit'), t('col.pack'), t('col.toBuy'), t('col.link')]];
    shopRows().sort(function (a, b) { return cmp(a.name, b.name); }).forEach(function (r) {
      var u = String(unitTx(r.unit)).toLowerCase();
      rows.push([t('nav.' + r.group) + (r.period ? ' · ' + t('period.' + r.period) : ''), r.catLabel, r.name, u === 'g' || u === 'ml' ? ceil(r.qty) : Math.round(r.qty * 100) / 100, unitTx(r.unit), Math.round(num(r.packSize) * 100) / 100, r.pack, r.link || '']);
    });
    var col = function (i) { var s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols><col min="1" max="2" width="24" customWidth="1"/><col min="3" max="3" width="48" customWidth="1"/><col min="4" max="7" width="14" customWidth="1"/><col min="8" max="8" width="40" customWidth="1"/></cols><sheetData>' +
      rows.map(function (row, r) {
        return '<row r="' + (r + 1) + '">' + row.map(function (v, i) {
          var ref = col(i) + (r + 1), s = r === 0 ? ' s="1"' : '';
          return typeof v === 'number' && isFinite(v) ? '<c r="' + ref + '"' + s + '><v>' + v + '</v></c>' : '<c r="' + ref + '" t="inlineStr"' + s + '><is><t>' + xmlEsc(v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('') + '</sheetData><autoFilter ref="A1:H' + rows.length + '"/></worksheet>';
    var files = {
      '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEsc(t('nav.shopping').slice(0, 31)) + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF244663"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs></styleSheet>',
      'xl/worksheets/sheet1.xml': sheet
    };
    download('PrepPlanner_' + t('file.shopping') + '_' + today() + '.xlsx', zipStore(files));
  }

  // ---------------------------------------------------------------- printing (in-page, works on iPad without pop-ups)
  function printHtml(title, body) {
    byId('printArea').innerHTML = '<h1>' + esc(title) + '</h1><p class="print-meta">' + esc(t('print.meta', { date: new Date().toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB') })) + '</p>' + body;
    document.body.classList.add('printing');
    setTimeout(function () { window.print(); }, 60);
  }
  // Shopping list on paper: two columns, one line per product (what to buy), small category headings.
  function printShopping() {
    var rows = shopRows(), html = '';
    var section = function (title, list) {
      if (!list.length) return;
      var cat = null;
      html += '<h2>' + esc(title) + '</h2>';
      list.slice().sort(function (a, b) { return cmp(a.catLabel, b.catLabel) || cmp(a.name, b.name); }).forEach(function (r) {
        if (r.catLabel !== cat) { cat = r.catLabel; html += '<h4>' + esc(cat) + '</h4>'; }
        html += '<div class="sl"><span class="sl-box"></span><span class="sl-name">' + esc(r.name) + '</span><span class="sl-qty">' + esc(buyFmt(r.pack, r.packSize, r.unit)) + '</span></div>';
      });
    };
    ['regular', 'long', 'ration'].forEach(function (p) {
      section(t('nav.food') + ' · ' + t('period.' + p), rows.filter(function (r) { return r.group === 'food' && r.period === p; }));
    });
    section(t('nav.gear'), rows.filter(function (r) { return r.group === 'gear'; }));
    section(t('nav.consumables'), rows.filter(function (r) { return r.group === 'consumables'; }));
    byId('printArea').innerHTML = '<div class="shopprint"><h1>PrepPlanner · ' + esc(t('nav.shopping')) + '</h1><p class="sp-meta">' + esc(t('print.shopMeta', { days: nfmt(T().days) })) + '</p>' +
      (html ? '<div class="sp-cols">' + html + '</div>' : '<p>' + esc(t('shop.readyTitle')) + '</p>') + '</div>';
    document.body.classList.add('printing');
    setTimeout(function () { window.print(); }, 60);
  }
  function printContacts() {
    var ice = data.iceContact, groups = [];
    data.contacts.forEach(function (c) { var g = tx(c.cat) || t('cat.other'); if (groups.indexOf(g) < 0) groups.push(g); });
    var line = function (name, phone, sub) {
      return '<div class="wc-row"><div class="wc-name">' + esc(name) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' +
        (String(phone || '').trim() ? '<div class="wc-num">' + esc(phone) + '</div>' : '<div class="wc-blank"></div>') + '</div>';
    };
    var html = '<div class="wallet"><div class="wc-head">' + esc(t('plan.contactsTitle')) + '</div>' +
      '<div class="wc-ice"><span class="wc-icelabel">ICE</span>' + line(ice.name || t('ice.none'), ice.phone, '') + '</div>' +
      groups.map(function (g) {
        return '<div class="wc-group">' + esc(g) + '</div>' + data.contacts.filter(function (c) { return (tx(c.cat) || t('cat.other')) === g; }).map(function (c) {
          var sub = [String(c.address || '').trim(), String(tx(c.note) || '').trim()].filter(Boolean).join(' · ');
          return line(tx(c.name), c.phone, sub);
        }).join('');
      }).join('') + '<div class="wc-date">' + esc(new Date().toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB')) + '</div></div>';
    byId('printArea').innerHTML = html;
    document.body.classList.add('printing');
    setTimeout(function () { window.print(); }, 60);
  }
  function printTasks() {
    var list = data.planning.slice().sort(function (a, b) { return cmp(tx(a.cat), tx(b.cat)) || cmp(tx(a.name), tx(b.name)); });
    printHtml(t('nav.planning') + ' · ' + t('plan.checklist'), '<table><thead><tr><th>✓</th><th>' + esc(t('f.category')) + '</th><th>' + esc(t('task.name')) + '</th><th>' + esc(t('f.note')) + '</th></tr></thead><tbody>' +
      list.map(function (p) { return '<tr><td class="box">' + (p.done ? '☑' : '☐') + '</td><td>' + esc(tx(p.cat)) + '</td><td>' + esc(tx(p.name)) + '</td><td>' + esc(tx(p.note)) + '</td></tr>'; }).join('') + '</tbody></table>');
  }

  // ---------------------------------------------------------------- start screen (first visit)
  var SETUP_KEYS = ['6', '7', '8', '12', '13', '14'];
  function setupValues() {
    var f = byId('setupForm'), v = {};
    SETUP_KEYS.forEach(function (k) { v[k] = f ? num(f.elements['s' + k].value) : S(k); });
    return v;
  }
  function setupWizard(vals) {
    vals = vals || {}; SETUP_KEYS.forEach(function (k) { if (vals[k] === undefined) vals[k] = S(k); });
    var stepper = function (k) {
      return '<div class="field"><label>' + esc(t('s.' + k)) + '</label><div class="stepper"><button type="button" class="btn light" data-act="step" data-d="-1" aria-label="−">−</button>' +
        '<input name="s' + k + '" type="number" min="0" step="1" inputmode="numeric" value="' + esc(vals[k]) + '"><button type="button" class="btn light" data-act="step" data-d="1" aria-label="+">+</button></div></div>';
    };
    openModal('<h3>' + esc(t('setup.title')) + '</h3><p class="muted" style="font-size:14px;line-height:1.5">' + esc(t('setup.text')) + '</p>' +
      '<div class="setup-lang">' + ['nl', 'en'].map(function (l) { return '<button type="button" class="btn ' + (lang === l ? '' : 'light') + '" data-act="setupLang" data-id="' + l + '">' + (l === 'nl' ? FLAG_NL + ' Nederlands' : FLAG_EN + ' English') + '</button>'; }).join('') + '</div>' +
      '<form id="setupForm"><h4>' + esc(t('setup.household')) + '</h4><div class="fields">' + stepper('6') + stepper('7') + stepper('8') + '</div>' +
      '<h4>' + esc(t('setup.days')) + '</h4><div class="fields">' + stepper('12') + stepper('13') + stepper('14') + '</div><small class="muted">' + esc(t('setup.daysHelp')) + '</small>' +
      '<div class="modalfooter"><button type="button" class="btn light" data-act="skipSetup">' + esc(t('setup.skip')) + '</button><button type="submit" class="btn">' + esc(t('setup.start')) + ' →</button></div></form>');
  }
  function submitSetup(form) {
    SETUP_KEYS.forEach(function (k) { data.settings[k] = Math.max(0, Math.round(num(form.elements['s' + k].value))); });
    storeSet(SETUPKEY, '1'); save(); closeModal(); render();
  }

  // ---------------------------------------------------------------- donation
  // Two choice tiles (iDEAL via Stripe / Bitcoin); the panel below shows only the chosen option.
  var donateTab = 'ideal';
  var CARD_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/></svg>';
  function donate() {
    var tile = function (id, icon, title, sub) {
      return '<button type="button" class="dn-tile' + (donateTab === id ? ' on' : '') + '" data-act="donateTab" data-id="' + id + '" aria-pressed="' + (donateTab === id) + '">' +
        '<span class="dn-ico dn-' + id + '" aria-hidden="true">' + icon + '</span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></button>';
    };
    var panel = donateTab === 'btc'
      ? '<div class="dn-main"><p class="btc">' + BTC_ADDR + '</p><div class="dn-row"><button type="button" class="btn" data-act="copyBtc">' + esc(t('donate.copy')) + '</button>' +
        '<a class="btn light" href="bitcoin:' + BTC_ADDR + '" target="_blank" rel="noopener noreferrer">' + esc(t('donate.wallet')) + ' ↗</a></div><p class="muted small dn-note">' + esc(t('donate.btcNote')) + '</p></div>' +
        '<div class="dn-qr"><img class="qr" src="' + byId('pp-qr').getAttribute('data-src') + '" width="120" height="120" alt="' + esc(t('donate.qrAlt')) + '"><small class="muted">' + esc(t('donate.scanWallet')) + '</small></div>'
      : '<div class="dn-main"><p class="muted dn-note">' + esc(t('donate.idealNote')) + '</p><a class="btn dn-btn" href="' + DONATE_URL + '" target="_blank" rel="noopener noreferrer">' + esc(t('donate.go')) + ' ↗</a></div>' +
        '<div class="dn-qr"><img class="qr" src="' + byId('pp-qr-ideal').getAttribute('data-src') + '" width="120" height="120" alt="' + esc(t('donate.qrIdealAlt')) + '"><small class="muted">' + esc(t('donate.scanPhone')) + '</small></div>';
    openModal('<h3>' + esc(t('donate.title')) + '</h3><p>' + esc(t('donate.text')) + '</p>' +
      '<div class="dn-pick">' + tile('ideal', CARD_ICON, t('donate.ideal'), t('donate.idealSub')) + tile('btc', '₿', t('donate.btc'), t('donate.btcSub')) + '</div>' +
      '<div class="dn-panel">' + panel + '</div>' +
      '<div class="modalfooter"><button type="button" class="btn light" data-act="closeModal">' + esc(t('btn.close')) + '</button></div>');
  }
  function copyText(text) {
    var done = function () { alert(t('donate.copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { window.prompt(t('donate.copyManual'), text); });
    else window.prompt(t('donate.copyManual'), text);
  }

  // ---------------------------------------------------------------- events (delegation, no inline handlers)
  function closestAct(el) { while (el && el !== document) { if (el.getAttribute && el.getAttribute('data-act')) return el; el = el.parentNode; } return null; }
  var CLICK = {
    nav: function (el) { navigate(el.getAttribute('data-id')); },
    lang: function (el) { lang = el.getAttribute('data-id'); storeSet(LANGKEY, lang); render(); },
    donate: function () { donateTab = 'ideal'; donate(); },
    closeWelcome: function () { storeSet(WELCOMEKEY, '1'); var w = byId('welcome'); if (w) w.parentNode.removeChild(w); },
    openProject: function () { byId('projectFile').click(); },
    saveProject: saveProject,
    newItem: function () { editItem(page === 'food' ? 'food' : 'gear', null, page === 'consumables' ? 'consumables' : 'gear'); },
    edit: function (el) { editItem(el.getAttribute('data-type'), el.getAttribute('data-id')); },
    'delete': function (el) { deleteItem(el.getAttribute('data-type'), el.getAttribute('data-id')); },
    deleteFromModal: function (el) { var ty = el.getAttribute('data-type'), id = el.getAttribute('data-id'); closeModal(); deleteItem(ty, id); },
    duplicate: function (el) { duplicateItem(el.getAttribute('data-type'), el.getAttribute('data-id')); },
    closeModal: closeModal,
    theme: cycleTheme,
    petAdd: function () { data.pets.push(newPet()); save(); render(); },
    petDel: function (el) { data.pets = data.pets.filter(function (p) { return p.id !== el.getAttribute('data-id'); }); save(); render(); },
    petKind: function (el) { petSet(el.getAttribute('data-id'), 'kind', el.getAttribute('data-val')); },
    petSize: function (el) { petSet(el.getAttribute('data-id'), 'size', el.getAttribute('data-val')); },
    setRech: function (el) {
      var ty = el.getAttribute('data-bat'), on = el.getAttribute('data-val') === '1';
      data.gear.forEach(function (g) { if (g.calc !== 'batteries' && String(g.battery || '').toUpperCase() === ty) g.rech = on; });
      save(); closeModal(); render();
    },
    clearSearch: function (el) {
      var act = el.getAttribute('data-target');
      if (act === 'viewSearch') { view.search = ''; render(); }
      else if (act === 'shopSearch') { shopSearch = ''; render(); }
      else { var i = el.parentNode.querySelector('input'); i.value = ''; filterTasks(''); }
    },
    addContact: function () { data.contacts.push({ id: uid('c'), name: t('c.newName'), phone: '', cat: t('c.personal'), address: '', note: '' }); save(); render(); },
    removeContact: function (el) { if (!confirm(t('confirm.contact'))) return; var id = el.getAttribute('data-id'); data.contacts = data.contacts.filter(function (c) { return c.id !== id; }); save(); render(); },
    editTask: function (el) { editTask(el.getAttribute('data-id')); },
    removeTask: function (el) {
      var id = el.getAttribute('data-id'), p = find(data.planning, function (x) { return x.id === id; });
      if (!p || !confirm(t('confirm.taskToTrash'))) return;
      closeModal();
      data.planning = data.planning.filter(function (x) { return x !== p; }); data.trash.push({ type: 'planning', item: p, deletedAt: new Date().toISOString() }); save(); render();
    },
    printContacts: printContacts, printTasks: printTasks, exportPdf: printShopping, exportXlsx: exportXlsx,
    catColor: function (el) {
      var c = find(data.categories[el.getAttribute('data-type')], function (x) { return x.id === el.getAttribute('data-id'); }); if (!c) return;
      c.color = ((typeof c.color === 'number' ? c.color : 0) + 1) % PALETTE.length; save(); render();
    },
    step: function (el) {
      var inp = el.parentNode.querySelector('input'); inp.value = Math.max(0, num(inp.value) + num(el.getAttribute('data-d')));
    },
    setupLang: function (el) { lang = el.getAttribute('data-id'); storeSet(LANGKEY, lang); var vals = setupValues(); render(); setupWizard(vals); },
    skipSetup: function () { storeSet(SETUPKEY, '1'); closeModal(); },
    rerunSetup: function () { setupWizard(); },
    renameCat: function (el) {
      var type = el.getAttribute('data-type'), c = find(data.categories[type], function (x) { return x.id === el.getAttribute('data-id'); }); if (!c) return;
      var name = window.prompt(t('cat.renamePrompt'), tx(c.label)); if (!name || !name.trim()) return;
      setTx(c, 'label', name.trim()); save(); render();
    },
    removeCat: function (el) {
      var type = el.getAttribute('data-type'), id = el.getAttribute('data-id'), used = data[type].filter(function (x) { return x.cat === id; });
      if (!confirm(used.length ? t('confirm.catMove', { n: used.length }) : t('confirm.catDelete'))) return;
      used.forEach(function (x) { x.cat = 'other'; }); data.categories[type] = data.categories[type].filter(function (c) { return c.id !== id; }); save(); render();
    },
    restore: function (el) {
      var x = data.trash[Number(el.getAttribute('data-i'))]; if (!x) return;
      if (x.type === 'planning') data.planning.push(x.item); else data[x.type].push(x.item);
      data.trash.splice(Number(el.getAttribute('data-i')), 1); save(); render();
    },
    deleteForever: function (el) { if (!confirm(t('confirm.deleteForever'))) return; data.trash.splice(Number(el.getAttribute('data-i')), 1); save(); render(); },
    reset: function () { if (!confirm(t('confirm.reset'))) return; data = normalize(clone(DEFAULTS)); save(); render(); },
    publish: publishDefaults,
    copyBtc: function () { copyText(BTC_ADDR); },
    editSystem: function (el) { editSystem(el.getAttribute('data-id')); },
    unitSys: function (el) { unitSys = el.getAttribute('data-id') === 'imperial' ? 'imperial' : 'metric'; storeSet(UNITSKEY, unitSys); render(); },
    donateTab: function (el) { donateTab = el.getAttribute('data-id'); donate(); }
  };
  document.addEventListener('click', function (e) {
    if (e.target === byId('modal')) { closeModal(); return; }
    var el = closestAct(e.target); if (!el) return;
    var act = el.getAttribute('data-act');
    if (CLICK[act] && (el.tagName === 'BUTTON' || el.tagName === 'A')) {
      if (el.tagName === 'A' && el.getAttribute('href')) return; // real links (wallet)
      e.preventDefault(); CLICK[act](el);
    }
  });
  function filterTasks(q) {
    q = q.toLowerCase();
    Array.prototype.forEach.call(document.querySelectorAll('[data-task-row]'), function (row) { row.style.display = row.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; });
  }
  function keepFocus(fn, act) {
    var el = document.activeElement, pos = el && el.selectionStart;
    fn();
    var again = document.querySelector('[data-act="' + act + '"]');
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) { /* type=search */ } }
  }
  document.addEventListener('input', function (e) {
    var el = e.target, act = el.getAttribute && el.getAttribute('data-act'); if (!act) return;
    if (act === 'viewSearch') { view.search = el.value; refreshTable(); }
    else if (act === 'shopSearch') { shopSearch = el.value; keepFocus(function () { render(); }, 'shopSearch'); }
    else if (act === 'taskSearch') filterTasks(el.value);
    else if (act === 'haveInput') {
      var hv = Math.max(0, num(el.value)), hn2 = num(el.getAttribute('data-need')), box = el.parentNode;
      box.querySelector('.hb-state').textContent = haveState(hv, hn2);
      box.querySelector('.hbtn').className = 'hbtn' + (hv >= hn2 ? ' on' : hv > 0 ? ' part' : '');
    }
    else if (act === 'ice') { data.iceContact[el.getAttribute('data-field')] = el.value; save(); }
  });
  document.addEventListener('change', function (e) {
    var el = e.target, act = el.getAttribute && el.getAttribute('data-act');
    if (el.id === 'projectFile') { if (el.files && el.files[0]) openProjectFile(el.files[0]); el.value = ''; return; }
    if (!act) return;
    if (act === 'viewCat') { view.cat = el.value; render(); }
    else if (act === 'viewPeriod') { view.period = el.value; render(); }
    else if (act === 'viewSort') { view.sort = el.value; refreshTable(); }
    else if (act === 'viewActive') { view.activeOnly = el.checked; render(); }
    else if (act === 'petField') {
      var pp = find(data.pets, function (x) { return x.id === el.getAttribute('data-id'); }), pf = el.getAttribute('data-field');
      if (pp) { var pv = Math.max(0, num(el.value)); if (imp()) pv = pf === 'food' ? pv * 28.3495 : pv * 29.5735 / 1000; pp[pf] = pv; save(); render(); }
    }
    else if (act === 'hideDonateAsk') storeSet(DONATEASKKEY, el.checked ? '0' : '1');
    else if (act === 'toggleProGear') { data.proGearEnabled = el.checked; if (!el.checked && view.sort === 'pro') view.sort = 'category'; save(); render(); }
    else if (act === 'own') { var ot = el.getAttribute('data-type'), x = find(data[ot], function (y) { return y.id === el.getAttribute('data-id'); }); if (x) { var wasPart = !!haveLeft(ot, x); x.owned = el.checked; x.have = el.checked ? packsNeeded(ot, x) : 0; save(); if (wasPart) { refreshTable(); return; } var tr = el.closest ? el.closest('tr') : null; if (tr) tr.classList.toggle('owned', el.checked); if (el.parentNode && el.parentNode.classList) el.parentNode.classList.toggle('on', el.checked); } }
    else if (act === 'ownSystem') { var sid = el.getAttribute('data-id'), sline = find(systemLines(), function (l) { return l.id === sid; }), sPart = sline && sysLeft(sline); if (el.checked) data.specialOwned[sid] = true; else delete data.specialOwned[sid]; data.specialHave[sid] = el.checked && sline ? sline.pack : 0; if (sPart) { save(); refreshTable(); return; } save(); var trs = el.closest ? el.closest('tr') : null; if (trs) trs.classList.toggle('owned', el.checked); if (el.parentNode && el.parentNode.classList) el.parentNode.classList.toggle('on', el.checked); }
    else if (act === 'shopCheck') {
      var type = el.getAttribute('data-type'), id = el.getAttribute('data-id');
      if (type === 'system') { data.specialOwned[id] = true; var shl = find(systemLines(), function (l) { return l.id === id; }); if (shl) data.specialHave[id] = shl.pack; } else { var it = find(data[type], function (y) { return y.id === id; }); if (it) { it.owned = true; it.have = packsNeeded(type, it); } }
      save(); render();
    }
    else if (act === 'shopSort') { shopSort = el.value; storeSet(SHOPSORTKEY, shopSort); render(); }
    else if (act === 'setting') { var sk = el.getAttribute('data-key'); data.settings[sk] = Math.max(0, num(el.value)) / setFactor(sk); save(); render(); }
    else if (act === 'contact') { var c = find(data.contacts, function (y) { return y.id === el.getAttribute('data-id'); }); if (c) { var f = el.getAttribute('data-field'); if (f === 'phone' || f === 'address') c[f] = el.value; else setTx(c, f, el.value); save(); } }
    else if (act === 'toggleTask') { var p = find(data.planning, function (y) { return y.id === el.getAttribute('data-id'); }); if (p) { p.done = el.checked; save(); render(); } }
    else if (act === 'catSelect' && el.value === '__new__') {
      var name = window.prompt(t('cat.newPrompt'));
      var tp = el.getAttribute('data-type');
      if (name && name.trim()) { var id2 = ensureCategory(tp, name.trim(), lang); el.insertAdjacentHTML('afterbegin', '<option value="' + esc(id2) + '">' + esc(name.trim()) + '</option>'); el.value = id2; save(); }
      else el.selectedIndex = 0;
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target; e.preventDefault();
    if (f.id === 'itemForm') submitItem(f);
    else if (f.id === 'sysHaveForm') submitSysHave(f);
    else if (f.id === 'setupForm') submitSetup(f);
    else if (f.id === 'taskForm') submitTask(f);
    else if (f.getAttribute('data-form') === 'addCategory') {
      var v = f.elements.label.value.trim(); if (!v) return;
      ensureCategory(f.getAttribute('data-type'), v, lang); save(); render();
    }
  });
  // Close the filter menu when tapping outside it or pressing Escape; close modal with Escape.
  document.addEventListener('pointerdown', function (e) {
    Array.prototype.forEach.call(document.querySelectorAll('details.morefilters[open]'), function (d) { if (!d.contains(e.target)) d.open = false; });
  });
  document.addEventListener('touchstart', function (e) {
    Array.prototype.forEach.call(document.querySelectorAll('details.morefilters[open]'), function (d) { if (!d.contains(e.target)) d.open = false; });
  }, { passive: true });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    Array.prototype.forEach.call(document.querySelectorAll('details.morefilters[open]'), function (d) { d.open = false; });
    if (!byId('modal').hidden) closeModal();
  });
  window.addEventListener('afterprint', function () { document.body.classList.remove('printing'); byId('printArea').innerHTML = ''; });

  // ---------------------------------------------------------------- start
  var boot = byId('boot-message'); if (boot) boot.parentNode.removeChild(boot);
  document.body.classList.add('pp-ready');
  var firstVisit = !storeGet(STORE);
  if (firstVisit) save();
  render();
  if (firstVisit && storeGet(SETUPKEY) !== '1' && data.food.length && !OLD_KEYS.some(function (k) { return storeGet(k); })) setupWizard();

  // Offline app shell when served over HTTPS (website). Never used for file:// .
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* optional */ }); });
  }
  window.PrepPlanner = { version: VERSION, data: function () { return data; }, foodCalc: foodCalc, gearCalc: gearCalc, water: water, systemLines: systemLines, shopRows: shopRows, neededRows: neededRows, progress: progress, buyFmt: buyFmt, calorieGroups: calorieGroups, setLang: function (l) { lang = l; render(); }, navigate: navigate };
})();
