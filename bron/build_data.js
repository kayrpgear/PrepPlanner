// Builds the bilingual default data (NL + EN) for PrepPlanner 3 from the
// approved EN 2.0 and NL 1.1 default lists, and applies the logic fixes.
// Usage: node build_data.js <en-default-data.js> <nl-standaardlijst.js> <out.json>
const fs = require('fs');
function load(p) { global.window = {}; delete require.cache[require.resolve(p)]; require(p); return window.START_DATA; }
const en = load(process.argv[2]);
const nl = load(process.argv[3]);
const out = process.argv[4];

const L = (n, e) => ({ nl: n, en: e });
const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- categories ----------
const cats = { food: new Map(), gear: new Map() };
function catId(type, enLabel, nlLabel) {
  // NL data has a typo variant 'Ge vriesdroogd'
  if (/^ge\s*vriesdroogd$/i.test(nlLabel)) nlLabel = 'Gevriesdroogd';
  if (/^Long-life energy bars/.test(enLabel)) { enLabel = 'Energy bars'; nlLabel = 'Energierepen'; }
  const id = slug(enLabel);
  if (!cats[type].has(id)) cats[type].set(id, { id, label: L(nlLabel, enLabel) });
  return id;
}
// ---------- units ----------
const unitMap = {};
function unit(enU, nlU) { unitMap[enU] = nlU; return enU === nlU ? enU : L(nlU, enU); }

// ---------- food ----------
const nlFood = Object.fromEntries(nl.food.map(x => [x.id, x]));
const periodKey = p => ({ 'Regular': 'regular', 'Long shelf life': 'long', 'Emergency rations': 'ration' })[p];
let food = en.food.filter(x => x.id !== 'f78').map(x => {
  const n = nlFood[x.id];
  let enName = x.name;
  if (x.id === 'f43') enName = 'Long-life energy bars';
  let nlName = n.name;
  if (x.id === 'f43') nlName = 'Lang houdbare energierepen';
  return {
    id: x.id, active: true, owned: false, period: periodKey(x.period),
    cat: catId('food', x.category, n.category), name: L(nlName, enName), unit: x.unit,
    ...(x.id === 'f43' ? { alias: ['Noodrantsoen energierepen', 'Emergency ration energy bars'] } : {}),
    daily: x.daily, kcal: x.kcal, pack: x.pack, note: x.note ? L(n.note, x.note) : '', link: ''
  };
});

// Fix 1: daily portions must add up to the calorie reference (setting 17) per
// adult-equivalent per day. The V15 list added up to ~3140 kcal (+40%).
const REF = en.settings['17'];
for (const period of ['regular', 'long']) {
  const items = food.filter(f => f.period === period);
  const sum = () => items.reduce((a, f) => a + f.daily * f.kcal / 100, 0);
  const factor = REF / sum();
  for (const f of items) f.daily = Math.max(1, Math.round(f.daily * factor));
  // nudge upward with the main staple until the reference is met
  const staple = items.find(f => f.id === (period === 'regular' ? 'f16' : 'f40'));
  while (sum() < REF) staple.daily += 1;
  console.log(period, 'kcal per adult-equivalent per day =', sum().toFixed(1), 'factor', factor.toFixed(3));
}
// Fix 2: emergency rations and infant feeding were missing from the default list.
catId('food', 'Emergency rations', 'Noodrantsoenen');
catId('food', 'Babies', "Baby's");
food.push(
  { id: 'f-ration', active: true, owned: false, period: 'ration', cat: 'emergency-rations', calc: 'rationBlocks',
    name: L('Noodrantsoenblokken (compact, lang houdbaar)', 'Emergency ration blocks (compact, long shelf life)'),
    unit: 'g', daily: 0, kcal: 480, pack: 500,
    note: L('Aantal = max(1 blok per persoon per dag, kcal-behoefte). Baby’s krijgen geen rantsoenblokken. Controleer kcal en gewicht van jouw merk.',
            'Quantity = max(1 block per person per day, calorie need). Babies never get ration blocks. Check kcal and weight of your brand.'), link: '' },
  { id: 'f-rtf', active: true, owned: false, period: 'ration', cat: 'babies', calc: 'rtf', baby: true,
    name: L('Kant-en-klare zuigelingenvoeding (RTF, flesje)', 'Ready-to-feed infant formula (RTF bottle)'),
    unit: 'ml', daily: 0, kcal: null, pack: 200,
    note: L('Steriele kant-en-klare melkvoeding voor de noodrantsoendagen. Hoeveelheid volgt uit Instellingen → Babyvoeding.',
            'Sterile ready-to-feed formula for the emergency ration days. Quantity follows Settings → Baby formula.'), link: '' },
  { id: 'f-formula', active: true, owned: false, period: 'regular', cat: 'babies', calc: 'formula', baby: true,
    name: L('Zuigelingenvoeding (poeder)', 'Infant formula (powder)'),
    unit: 'g', daily: 0, kcal: null, pack: 800,
    note: L('Voor de dagen roulerende + diepe voorraad. Hoeveelheid volgt uit Instellingen → Babyvoeding. Volg altijd het etiket.',
            'For the rotating stock + deep storage days. Quantity follows Settings → Baby formula. Always follow the label.'), link: '' }
);

// ---------- gear ----------
const nlGear = Object.fromEntries(nl.gear.map(x => [x.id, x]));
const basisKey = b => ({ 'Manual': 'manual', 'Household': 'household', 'Person': 'person', 'Person (including babies)': 'person',
  'Adult': 'adult', 'Vehicle': 'vehicle', 'Per day': 'perDay', 'Per baby per day': 'babyPerDay', 'Women per 30 days': 'women30', 'Batteries': 'batteries' })[b];
// Fix 3: per-day items now scale with the household (old norms were calibrated for 2 people).
const BASIS_FIX = {
  g7: ['personPerDay', 0.5], g54: ['personPerDay', 1], g55: ['personPerDay', 1], g57: ['personPerDay', 2],
  g58: ['adultPerDay', 1], g59: ['personPerDay', 0.5], g61: ['adultPerDay', 0.3], g62: ['personPerDay', 0.025],
  g63: ['personPerDay', 0.025], g65: ['adultPerDay', 0.025], g66: ['personPerDay', 4], g86: ['adultPerDay', 1],
  g110: ['perDay', 1],          // was 31 per day -> 961 bolts
  g84: ['adult', 1],            // gas masks: was linked to the number of cars
  g88: ['person', 1],           // iodine: 1 per household member (purchase norm only)
  g72: ['babyPerDay', 8]
};
const CALC = { g12: 'cookingGas', g87: 'maskFilters', g102: 'waterFilters', g104: 'fuel', g103: 'fuelCans',
  g95: 'batteries', g96: 'batteries', g97: 'batteries', g98: 'batteries', g99: 'batteries', g100: 'batteries', g101: 'batteries' };
const consumablesIds = new Set(['g104', 'g12', 'g85']);
let gear = en.gear.map(x => {
  const n = nlGear[x.id];
  let [basis, norm] = BASIS_FIX[x.id] || [basisKey(x.basis), x.norm];
  const g = {
    id: x.id, active: true, owned: false,
    group: (x.kind === 'Consumable' || consumablesIds.has(x.id)) ? 'consumables' : 'gear',
    cat: catId('gear', x.category, n.category), name: L(n.name, x.name),
    kind: x.kind === 'Consumable' ? 'consumable' : 'once', basis, norm,
    unit: unit(x.unit, n.unit), pack: x.pack, battery: x.battery || '', cells: x.cells || 0,
    note: x.note ? L(n.note, x.note) : '', link: x.link || '', proGear: false
  };
  if (CALC[x.id]) { g.calc = CALC[x.id]; if (g.calc !== 'batteries') { g.basis = 'manual'; g.norm = 0; } }
  if (g.calc === 'batteries') { g.basis = 'batteries'; g.norm = 0; g.battery = x.battery; }
  return g;
});
// V2.6 additions, now part of the default list (with Dutch names from NL 1.1).
const ADD = [
  ['Vishengel', 'Fishing rod', 'household', 'Recreatie & zelfvoorziening', 'Recreation & self-reliance'],
  ['Visgerei (haken, lijn, dobbers)', 'Fishing tackle (hooks, line, floats)', 'household', 'Recreatie & zelfvoorziening', 'Recreation & self-reliance', 'sets'],
  ['Verrekijker', 'Binoculars', 'household', 'Communicatie & navigatie', 'Communication and navigation'],
  ['SAS Survival Handbook', 'SAS Survival Handbook', 'household', 'Kennis & voorbereiding', 'Knowledge & preparedness'],
  ['Goede evacuatierugzak', 'Quality evacuation backpack', 'person', 'Opslag & evacuatie', 'Storage and evacuation'],
  ['High-vis veiligheidshesje', 'High-visibility vest', 'person', 'Opslag & evacuatie', 'Storage and evacuation'],
  ['Regenponcho', 'Rain poncho', 'person', 'Verlichting, warmte & onderdak', 'Lighting, heating and shelter'],
  ['Tourniquet (training vereist)', 'Tourniquet (training required)', 'household', 'Medisch & EHBO', 'Medical and first aid'],
  ['Gasverwarming (geschikt en veilig)', 'Gas heater (suitable and safe)', 'household', 'Verlichting, warmte & onderdak', 'Lighting, heating and shelter'],
  ['Hazmatpak / chemisch beschermpak', 'Hazmat suit / chemical protective suit', 'person', 'PRO'],
  ['Geigerteller / stralingsmeter', 'Geiger counter / radiation meter', 'household', 'PRO'],
  ['Pressure canner (drukinmaakpan)', 'Pressure canner', 'household', 'PRO'],
  ['Boot / opblaasboot', 'Boat / inflatable boat', 'household', 'PRO'],
  ['Kogelwerend vest', 'Ballistic vest', 'person', 'PRO'],
  ['Nachtkijker', 'Night-vision device', 'household', 'PRO']
];
ADD.forEach(([nln, enn, basis, catNl, catEn, u], i) => {
  const pro = catNl === 'PRO';
  const cat = pro ? catId('gear', 'Safety and specialist equipment', 'Veiligheid & specialistische uitrusting') : catId('gear', catEn, catNl);
  const id = 'v26gear' + i;
  gear.push({
    id, active: true, owned: false, group: 'gear', cat, name: L(nln, enn), kind: 'once', basis, norm: 1,
    unit: u === 'sets' ? 'sets' : L('stuks', 'pcs'), pack: 1, battery: '', cells: 0, link: '', proGear: pro,
    note: pro ? L('Optionele geavanceerde uitrusting; beoordeel gebruik, wetgeving en training.', 'Optional specialist equipment; consider safe use, legal requirements and training.')
      : id === 'v26gear8' ? L('Let op koolmonoxide, ventilatie en fabrikantvoorschriften. Vul het gasverbruik in bij Instellingen → Gasverwarming.', 'Beware of carbon monoxide. Follow ventilation and manufacturer instructions. Enter its gas consumption under Settings → Gas heating.') : ''
  });
});
const heater = gear.find(g => g.id === 'v26gear8'); heater.calcRole = 'heater';
const cash = gear.find(g => g.id === 'g85'); cash.unit = 'euro';
cash.note = L('€100 per gezinslid (ook baby’s), alleen in briefjes van €20. "Te kopen" = aantal briefjes.', '€100 per household member (including babies), in €20 notes only. "To buy" = number of notes.');

// ---------- simpler categories (v2): group by product type, no single-item groups ----------
const oldCat = {};
food.forEach(f => { const c = cats.food.get(f.cat); oldCat[f.id] = [f.cat, c.label.en, c.label.nl]; });
gear.forEach(g => { const c = cats.gear.get(g.cat); oldCat[g.id] = [g.cat, c.label.en, c.label.nl]; });
// ---------- 3.5 content review (overheid / Voedingscentrum / BBK / 10 C's) ----------
const fx = id => { const f = food.find(x => x.id === id); if (!f) throw new Error('no ' + id); return f; };
const gx = id => { const g = gear.find(x => x.id === id); if (!g) throw new Error('no ' + id); return g; };
const dropFood = (id, into) => { const f = fx(id); if (into) fx(into).daily += f.daily; food = food.filter(x => x !== f); };
dropFood('f13', 'f22');            // two lines of canned legumes -> one
dropFood('f61', 'f40');            // rice listed 3x -> rotating + deep storage
dropFood('f60', 'f42');            // pasta listed 3x -> rotating + deep storage
dropFood('f46');                   // oil twice; oil does not keep for decades
fx('f22').name = L('Bonen, linzen & kikkererwten in blik, uitgelekt', 'Canned beans, lentils & chickpeas, drained');
fx('f40').name = L('Witte rijst, gevacumeerd of in mylar', 'White rice, vacuum-sealed or in mylar');
fx('f42').name = L('Pasta, gevacumeerd of in mylar', 'Pasta, vacuum-sealed or in mylar');
fx('f41').name = L('Gedroogde linzen, gevacumeerd', 'Dried lentils, vacuum-sealed');
fx('f59').name = L('Droge bonen, gevacumeerd', 'Dry beans, vacuum-sealed');
fx('f59').note = L('Een nacht weken en ±1 uur koken: reken op extra water en gas.', 'Soak overnight and cook for about 1 hour: allow extra water and gas.');
const pop = fx('f58');
pop.name = L('Popcornmaïs, gevacumeerd', 'Popcorn kernels, vacuum-sealed'); pop.kcal = 375; pop.daily = 20;
pop.note = L('Goede snack: poffen in een pan met deksel op het campingstel.', 'Good snack: pop in a lidded pan on the camping stove.');
fx('f24').daily += 17; fx('f25').daily += 6; fx('f26').daily += 6;    // a little more fruit and nuts
fx('f44').daily += 15;                                                // more protein in deep storage
fx('f39').name = L('Melkpoeder (mager houdt het langst)', 'Milk powder (skimmed keeps longest)');
const NEWFOOD = [
  ['f-meat', 'regular', 'fish-meat-egg', 'Vlees in blik (kip, rundvlees, corned beef)', 'Canned meat (chicken, beef, corned beef)', 25, 200, 300],
  ['f-mackerel', 'regular', 'fish-meat-egg', 'Makreel of zalm in blik', 'Canned mackerel or salmon', 20, 200, 125],
  ['f-canmeal', 'regular', 'meals-rations', 'Kant-en-klaarmaaltijd in blik (chili, bruine bonen, ravioli)', 'Canned ready meal (chili, baked beans, ravioli)', 100, 100, 400,
    'Kan koud of lauw gegeten worden: handig als je niet kunt koken.', 'Can be eaten cold or lukewarm: useful when you cannot cook.'],
  ['f-coffee', 'regular', 'breakfast-spreads', 'Koffie en thee', 'Coffee and tea', 10, 0, 250,
    'Weinig calorieën, maar goed voor de moraal (advies Voedingscentrum).', 'Few calories, but good for morale.'],
  ['f-salt', 'long', 'oil-seasoning', 'Zout (joodzout)', 'Salt (iodised)', 5, 0, 1000, 'Onbeperkt houdbaar.', 'Keeps indefinitely.']
];
NEWFOOD.forEach(([id, period, cat, nl, en, daily, kcal, pack, nn, ne]) => food.push({ id, active: true, owned: false, period, cat, name: L(nl, en), unit: 'g', daily, kcal, pack, note: nn ? L(nn, ne) : '', link: '' }));
// Re-balance: rotating and deep storage each again add up to the calorie reference.
for (const period of ['regular', 'long']) {
  const items = food.filter(f => f.period === period && f.kcal > 0);
  const sum = () => items.reduce((a, f) => a + f.daily * f.kcal / 100, 0);
  const factor = REF / sum();
  for (const f of items) f.daily = Math.max(1, Math.round(f.daily * factor));
  const staple = items.find(f => f.id === (period === 'regular' ? 'f16' : 'f40'));
  while (sum() < REF) staple.daily += 1;
  while (sum() - staple.kcal / 100 >= REF) staple.daily -= 1;
  console.log('3.5', period, 'kcal =', sum().toFixed(1));
}
// Shelf life label per product (typical, unopened).
const SHELF = {
  f5: '1–2 jr', f6: '1 jr', f7: '1 jr', f8: '1 jr', f9: '1 jr', f10: '1–2 jr', f11: '6 mnd', f12: '1–2 jr', f14: '3–4 jr', f15: '3–4 jr',
  f16: '2 jr', f17: '2 jr', f18: '1 jr', f19: '2–3 jr', f20: '2 jr', f21: '2–3 jr', f22: '2–3 jr', f23: '2 jr', f24: '2 jr', f25: '1 jr',
  f26: '6–12 mnd', f27: '6–12 mnd', f28: '6–12 mnd', f29: '6–9 mnd', f30: '1–2 jr', f31: '1–2 jr', f32: '6 mnd', f33: '2+ jr', f34: '1–2 jr',
  'f-meat': '3–5 jr', 'f-mackerel': '3 jr', 'f-canmeal': '2–3 jr', 'f-coffee': '1–2 jr',
  f35: '25 jr', f36: '25 jr', f37: '25 jr', f38: '5–10 jr', f39: '5–20 jr', f40: '25–30 jr', f41: '25+ jr', f42: '25+ jr', f43: '5 jr',
  f44: '25 jr', f45: '8–12 jr', f47: 'onbeperkt', f58: '10+ jr', f59: '25–30 jr', 'f-salt': 'onbeperkt',
  'f-ration': '5 jr', 'f-rtf': '1 jr', 'f-formula': '1–2 jr'
};
const shelfEn = s => s.replace(' jr', ' yr').replace(' mnd', ' mo').replace('onbeperkt', 'indefinite');
food.forEach(f => { if (!SHELF[f.id]) throw new Error('no shelf for ' + f.id); f.shelf = L(SHELF[f.id], shelfEn(SHELF[f.id])); });
['f40', 'f41', 'f42', 'f58', 'f59'].forEach(id => { fx(id).seal = true; });

// Gear
gear = gear.filter(g => g.id !== 'g90');                              // shelving units: furniture, not a supply
['g109', 'g110', 'g84', 'g87', 'g94', 'g44', 'g45', 'g19', 'g103', 'g104', 'v26gear7', 'v26gear0', 'v26gear1'].forEach(id => { gx(id).proGear = true; });
gx('g52').name = L('Splinterpincet en medische schaar', 'Splinter tweezers and medical scissors');
Object.assign(gx('g5'), { name: L('Jerrycans of opvouwbare watertanks', 'Jerrycans or foldable water containers'), basis: 'person', norm: 1,
  note: L('Om kraanwater te bewaren of water te halen bij een uitdeelpunt. Het drinkwater zelf staat bij Verbruiksartikelen.', 'To store tap water or fetch water from a distribution point. The drinking water itself is listed under Consumables.') });
gx('g14').name = L('Vacuümzakken (voor de sealer)', 'Vacuum bags (for the sealer)');
gx('g11').note = L('Nodig voor de diepe voorraad: rijst, bonen, pasta en linzen gaan gevacumeerd tientallen jaren mee.', 'Needed for deep storage: vacuum-sealed rice, beans, pasta and lentils keep for decades.');
Object.assign(gx('g85'), { name: L('Contant geld (kleine biljetten en munten)', 'Emergency cash (small notes and coins)'), calc: 'cash', basis: 'manual', norm: 0, pack: 1,
  note: L('Advies overheid: €70 per persoon en €30 per kind/baby. Neem kleine biljetten en munten, want bij een storing is er vaak geen wisselgeld.', 'Government advice: €70 per person and €30 per child/baby. Use small notes and coins: during an outage there is often no change.') });
gx('g88').note = L('Alleen innemen op aanwijzing van de overheid. Bij een kernongeval deelt de overheid ze zelf uit. Voor mensen boven de 40 hebben ze volgens het advies geen zin.', 'Only take when the authorities say so. In a nuclear emergency the government distributes them. According to official advice they are not useful for people over 40.');
const C = (id, en, nl) => catId('gear', en, nl);
catId('gear', 'Pets', 'Huisdieren');
const NEWGEAR = [
  // id, group, cat, nl, en, basis, norm, unit [nl,en], pack, note [nl,en], calc
  ['g-pan', 'gear', 'cooking-and-food-preparation', 'Pan of ketel die op het campingstel past', 'Pan or kettle that fits the camping stove', 'household', 1, ['stuks', 'pcs'], 1,
    ['Check of je eigen pan op de brander past: inductiepannen zijn vaak te groot of te zwaar.', 'Check that your own pan fits the burner: induction pans are often too large or heavy.']],
  ['g-mess', 'gear', 'cooking-and-food-preparation', 'Herbruikbaar bord, beker en bestek', 'Reusable plate, cup and cutlery', 'person', 1, ['sets', 'sets'], 1],
  ['g-mylar', 'consumables', 'cooking-and-food-preparation', 'Mylarzakken (voor diepe voorraad)', 'Mylar bags (for deep storage)', 'manual', 0, ['zakken', 'bags'], 10,
    ['Automatisch: ±1 zak per 3 kg rijst, pasta, bonen, linzen en popcornmaïs in de diepe voorraad.', 'Automatic: about 1 bag per 3 kg of rice, pasta, beans, lentils and popcorn in deep storage.'], 'mylarBags'],
  ['g-absorber', 'consumables', 'cooking-and-food-preparation', 'Zuurstofabsorbers (300 cc)', 'Oxygen absorbers (300 cc)', 'manual', 0, ['stuks', 'pcs'], 20,
    ['1 per mylarzak. Bewaar de rest luchtdicht.', 'One per mylar bag. Keep the rest airtight.'], 'mylarBags'],
  ['g-toilet', 'consumables', 'hygiene-and-sanitation', 'Noodtoiletzakken met absorptiekorrels', 'Emergency toilet bags with absorbent', 'adultPerDay', 1, ['zakken', 'bags'], 10,
    ['Voor in de emmer met deksel. Zonder waterleiding kun je niet doortrekken.', 'For use in the bucket with lid. Without mains water you cannot flush.']],
  ['g-gloves', 'gear', 'hygiene-and-sanitation', 'Huishoudhandschoenen', 'Household gloves', 'adult', 1, ['paar', 'pairs'], 1],
  ['g-kitchenroll', 'consumables', 'hygiene-and-sanitation', 'Keukenpapier', 'Kitchen roll', 'perDay', 0.25, ['rollen', 'rolls'], 4],
  ['g-diarrhoea', 'consumables', 'medical-and-first-aid', 'Diarreeremmers en norit', 'Anti-diarrhoea tablets and activated charcoal', 'household', 1, ['verpakkingen', 'packs'], 1],
  ['g-skin', 'consumables', 'medical-and-first-aid', 'Zalf tegen insectenbeten en zonnebrandcrème', 'Insect bite cream and sunscreen', 'household', 1, ['sets', 'sets'], 1],
  ['g-bandana', 'gear', 'medical-and-first-aid', 'Katoenen bandana / driehoeksdoek', 'Cotton bandana / triangular bandage', 'person', 1, ['stuks', 'pcs'], 1,
    ['Een van de 10 C’s: mitella, filter, stofmasker, pannenlap.', 'One of the 10 C’s: sling, filter, dust mask, pot holder.']],
  ['g-glasses', 'gear', 'medical-and-first-aid', 'Reservebril of lenzen met lenzenvloeistof', 'Spare glasses or contact lenses with solution', 'manual', 1, ['sets', 'sets'], 1,
    ['Alleen als iemand een bril of lenzen draagt: pas het aantal aan.', 'Only if someone wears glasses or lenses: adjust the quantity.']],
  ['g-notebook', 'gear', 'communication-and-navigation', 'Pen, potlood en notitieblok', 'Pen, pencil and notebook', 'household', 1, ['sets', 'sets'], 1],
  ['g-games', 'gear', 'self-reliance-knowledge', 'Kaartspel en spelletjes', 'Playing cards and games', 'household', 1, ['sets', 'sets'], 1,
    ['Tip van de overheid: tegen verveling en stress, zeker met kinderen.', 'Government tip: against boredom and stress, especially with children.']],
  ['g-petfood', 'consumables', 'pets', 'Huisdiervoer', 'Pet food', 'petPerDay', 150, ['g', 'g'], 2000,
    ['Gemiddelde per huisdier per dag. Kat ±60 g, middelgrote hond ±250 g droogvoer: pas aan.', 'Average per pet per day. Cat about 60 g, medium dog about 250 g dry food: adjust.']],
  ['g-petwaste', 'consumables', 'pets', 'Poepzakjes of kattenbakvulling', 'Poop bags or cat litter', 'petPerDay', 1, ['zakken', 'bags'], 50],
  ['g-petcarrier', 'gear', 'pets', 'Reismand of riem (voor evacuatie)', 'Pet carrier or leash (for evacuation)', 'pet', 1, ['stuks', 'pcs'], 1]
];
NEWGEAR.forEach(([id, group, cat, nl, en, basis, norm, u, pack, note, calc]) => {
  const g = { id, active: true, owned: false, group, cat, name: L(nl, en), kind: group === 'consumables' ? 'consumable' : 'once', basis, norm,
    unit: u[0] === u[1] ? u[0] : L(u[0], u[1]), pack, battery: '', cells: 0, note: note ? L(note[0], note[1]) : '', link: '', proGear: false };
  if (calc) g.calc = calc;
  gear.push(g);
});

// ---------- 3.7: extra Pro Gear (Kay) ----------
const PRO37 = [
  ['p-lifejacket', 'gear', 'safety-and-specialist-equipment', 'Reddingsvest', 'Life jacket', 'person', 1, ['stuks', 'pcs'], 1, ['Hoort bij de boot. Let op de juiste maat, ook voor kinderen.', 'Goes with the boat. Check the right size, also for children.']],
  ['p-waders', 'gear', 'safety-and-specialist-equipment', 'Waadpak of hoge laarzen', 'Waders or high boots', 'adult', 1, ['stuks', 'pcs'], 1],
  ['p-portfilter', 'gear', 'water-and-purification', 'Draagbaar waterfilter (Sawyer/LifeStraw)', 'Portable water filter (Sawyer/LifeStraw)', 'person', 1, ['stuks', 'pcs'], 1, ['Voor in de evacuatierugzak; het grote filter blijft thuis.', 'For the evacuation backpack; the large filter stays at home.']],
  ['p-watertank', 'gear', 'water-and-purification', 'Watervat 200 L of regenton met filter', '200 L water drum or rain barrel with filter', 'household', 2, ['stuks', 'pcs'], 1, ['Voor langere uitval van de waterleiding. Kraanwater ververs je elk half jaar, of je gebruikt een waterconserveringsmiddel.', 'For longer water outages. Refresh tap water every six months, or use a water preserver.']],
  ['p-meshtastic', 'gear', 'communication-and-navigation', 'Meshtastic LoRa-apparaat', 'Meshtastic LoRa device', 'household', 2, ['stuks', 'pcs'], 1, ['Tekstberichten zonder gsm-netwerk; vergunningsvrij. Werkt het best als buren of familie er ook een hebben.', 'Text messages without a mobile network; licence-free. Works best when neighbours or family have one too.']],
  ['p-satcom', 'gear', 'communication-and-navigation', 'Satellietcommunicator (bijv. Garmin inReach)', 'Satellite communicator (e.g. Garmin inReach)', 'household', 1, ['stuks', 'pcs'], 1, ['Berichten en SOS via satelliet; vaak met abonnement.', 'Messages and SOS via satellite; usually needs a subscription.']],
  ['p-shortwave', 'gear', 'communication-and-navigation', 'Wereldontvanger / kortegolfradio', 'World receiver / shortwave radio', 'household', 1, ['stuks', 'pcs'], 1, ['Nieuws van buiten de regio als lokale zenders uitvallen.', 'News from outside the region when local stations fail.'], 'AA', 4],
  ['p-ifak', 'gear', 'medical-and-first-aid', 'Traumakit (IFAK)', 'Trauma kit (IFAK)', 'household', 1, ['sets', 'sets'], 1, ['Israëlische drukverbanden, hemostatisch gaas, chest seals en een verbandschaar. Volg een cursus.', 'Israeli bandages, haemostatic gauze, chest seals and trauma shears. Take a course.']],
  ['p-mill', 'gear', 'cooking-and-food-preparation', 'Handgraanmolen', 'Manual grain mill', 'household', 1, ['stuks', 'pcs'], 1, ['Nodig voor de tarwekorrels in de diepe voorraad.', 'Needed for the wheat berries in deep storage.']],
  ['p-rocketstove', 'gear', 'cooking-and-food-preparation', 'Hout- of raketkacheltje (bijv. Kelly Kettle)', 'Wood or rocket stove (e.g. Kelly Kettle)', 'household', 1, ['stuks', 'pcs'], 1, ['Koken zonder gas, op takjes en hout. Alleen buiten gebruiken.', 'Cook without gas, on twigs and wood. Use outdoors only.']],
  ['p-seeds', 'gear', 'self-reliance-knowledge', 'Zadenvoorraad (niet-hybride)', 'Seed stock (non-hybrid)', 'household', 1, ['sets', 'sets'], 1, ['Niet-hybride zaden kun je zelf weer opkweken. Koel, droog en donker bewaren.', 'Non-hybrid seeds can be saved and regrown. Store cool, dry and dark.']],
  ['p-gardentools', 'gear', 'self-reliance-knowledge', 'Tuingereedschap (spade, hark, schoffel)', 'Garden tools (spade, rake, hoe)', 'household', 1, ['sets', 'sets'], 1],
  ['p-faraday', 'gear', 'power-and-energy', 'Faradayzak of -kooi', 'Faraday bag or cage', 'household', 2, ['stuks', 'pcs'], 1, ['Voor een reserve-radio, telefoon en powerbank.', 'For a spare radio, phone and power bank.']],
  ['p-cargobike', 'gear', 'storage-and-evacuation', 'Fiets met aanhanger of bakfiets', 'Bicycle with trailer or cargo bike', 'household', 1, ['stuks', 'pcs'], 1, ['Evacueren en water halen zonder brandstof.', 'Evacuate and fetch water without fuel.']],
  ['p-sleepbag', 'gear', 'lighting-heating-and-shelter', 'Slaapzak (vier seizoenen)', 'Sleeping bag (four-season)', 'person', 1, ['stuks', 'pcs'], 1],
  ['p-tent', 'gear', 'lighting-heating-and-shelter', 'Tent', 'Tent', 'household', 1, ['stuks', 'pcs'], 1],
  ['p-pepper', 'gear', 'safety-and-specialist-equipment', 'Pepperspray', 'Pepper spray', 'adult', 1, ['stuks', 'pcs'], 1, ['In Nederland verboden voor burgers (Wet wapens en munitie). Alleen waar de wet het toestaat.', 'Prohibited for civilians in the Netherlands. Only where the law allows it.']],
  ['p-stungun', 'gear', 'safety-and-specialist-equipment', 'Stroomstootwapen', 'Stun gun', 'household', 1, ['stuks', 'pcs'], 1, ['In Nederland verboden voor burgers (Wet wapens en munitie). Alleen waar de wet het toestaat.', 'Prohibited for civilians in the Netherlands. Only where the law allows it.'], '9V', 1]
];
PRO37.forEach(([id, group, cat, nl, en, basis, norm, u, pack, note, battery, cells]) => {
  gear.push({ id, active: true, owned: false, group, cat, name: L(nl, en), kind: 'once', basis, norm,
    unit: u[0] === u[1] ? u[0] : L(u[0], u[1]), pack, battery: battery || '', cells: cells || 0, note: note ? L(note[0], note[1]) : '', link: '', proGear: true, since: 4 });
});
food.push({ id: 'f-wheat', active: false, owned: false, period: 'long', cat: 'grains-v2', name: L('Tarwekorrels, gevacumeerd', 'Wheat berries, vacuum-sealed'),
  unit: 'g', daily: 30, kcal: 340, pack: 1000, shelf: L('25–30 jr', '25–30 yr'), seal: true, since: 4, link: '',
  note: L('Pro: staat uit. Zet aan als je een handgraanmolen hebt, en verlaag dan de rijst zodat de calorieën kloppen.', 'Pro: off by default. Switch on if you have a manual grain mill, and lower the rice so the calories still add up.') });

// Changes to existing default items, per list version, recorded with their old value:
// existing users get the new value only where they still have the old one (see applyChanges in app.js).
const CHANGES = {};
const change = (version, type, id, field, val) => {
  const x = (type === 'food' ? food : gear).find(y => y.id === id); if (!x) throw new Error('no ' + id);
  (CHANGES[version] = CHANGES[version] || []).push([type, id, field, x[field] === undefined ? null : JSON.parse(JSON.stringify(x[field]))]);
  x[field] = val;
};
const changeMany = (version, id, fields) => Object.keys(fields).forEach(f => change(version, 'gear', id, f, fields[f]));

// ---------- 3.8 ----------
change(5, 'gear', 'p-portfilter', 'proGear', false);
change(5, 'gear', 'p-meshtastic', 'name', L('Meshtastic LoRa-apparaat (bijv. Wio Tracker L1)', 'Meshtastic LoRa device (e.g. Wio Tracker L1)'));
const NOTES = {
  'p-meshtastic': ['Koppelt via Bluetooth met je telefoon. Je stuurt tekstberichten zonder gsm-netwerk of internet, over enkele kilometers. Elk apparaat geeft berichten door, dus hoe meer buren of familie er een hebben, hoe verder je bereik. Vergunningsvrij.',
    'Pairs with your phone via Bluetooth. You send text messages without a mobile network or internet, over several kilometres. Every device relays messages, so the more neighbours or family have one, the further your range. Licence-free.'],
  'p-faraday': ['Beschermt reserve-elektronica (radio, telefoon, powerbank) tegen een stroompiek door een zonnestorm of EMP.', 'Protects spare electronics (radio, phone, power bank) against a power surge from a solar storm or EMP.'],
  v26gear14: ['Zien in het donker zonder lamp, zodat je zelf niet opvalt.', 'See in the dark without a torch, so you do not stand out.'],
  v26gear11: ['Zelf vlees, bonen en groente steriel inmaken in potten; jaren houdbaar.', 'Can your own meat, beans and vegetables in jars; keeps for years.'],
  v26gear10: ['Meet straling, zodat je weet of je binnen moet blijven.', 'Measures radiation, so you know whether to stay indoors.'],
  v26gear9: ['Beschermt je huid tegen chemische stoffen; alleen samen met een gasmasker.', 'Protects your skin against chemicals; only together with a gas mask.'],
  v26gear7: ['Stopt een levensbedreigende bloeding aan arm of been. Alleen gebruiken met training.', 'Stops life-threatening bleeding from an arm or leg. Only use with training.'],
  g34: ['Praten op korte afstand zonder netwerk; vergunningsvrij. Voorbeeld 3x AAA; vaak accu-packs. Controleer het gekozen model.', 'Talk over short distances without a network; licence-free. Example 3x AAA; often battery packs. Check the chosen model.'],
  g10: ['Water één keer koken en de hele dag warm houden; dat bespaart gas.', 'Boil water once and keep it hot all day; this saves gas.'],
  g71: ['Als noodtoilet, samen met de noodtoiletzakken.', 'As an emergency toilet, together with the toilet bags.'],
  g93: ['Datum op je voorraad schrijven, zodat het oudste vooraan staat.', 'Write the date on your supplies so the oldest goes in front.']
};
Object.keys(NOTES).forEach(id => change(5, 'gear', id, 'note', L(NOTES[id][0], NOTES[id][1])));
gear.push({ id: 'p-hdfilter', active: true, owned: false, group: 'gear', cat: 'water-and-purification', since: 5,
  name: L('Heavy-duty waterfilter voor onderweg (pompfilter, bijv. MSR Guardian of Katadyn Pocket)', 'Heavy-duty portable water filter (pump filter, e.g. MSR Guardian or Katadyn Pocket)'),
  kind: 'once', basis: 'household', norm: 1, unit: L('stuks', 'pcs'), pack: 1, battery: '', cells: 0, link: '', proGear: true,
  note: L('Voor grote hoeveelheden water onderweg, voor het hele gezin. De MSR Guardian houdt ook virussen tegen; handig bij water dat na een overstroming vervuild is met rioolwater. Neem een reservefilter of onderhoudsset mee.',
    'For large amounts of water on the move, for the whole family. The MSR Guardian also stops viruses; useful when flood water is contaminated with sewage. Take a spare filter or maintenance kit.') });
gear.push({ id: 'g-babyparacetamol', active: true, owned: false, group: 'consumables', cat: 'medical-and-first-aid', since: 5, baby: true,
  name: L('Paracetamol zetpillen voor baby’s (juiste sterkte)', 'Paracetamol suppositories for babies (right strength)'),
  kind: 'consumable', basis: 'baby', norm: 1, unit: L('verpakkingen', 'packs'), pack: 1, battery: '', cells: 0, link: '', proGear: false,
  note: L('De sterkte hangt af van het gewicht van je kind. Kies de juiste sterkte en volg de bijsluiter of vraag het de apotheek. Let op de houdbaarheidsdatum en vervang op tijd.',
    'The strength depends on your child’s weight. Choose the right strength and follow the leaflet or ask the pharmacist. Check the expiry date and replace in time.') });
// ---------- 3.9: calculation review ----------
changeMany(6, 'g74', { basis: 'manual', norm: 0, calc: 'diaperBags', note: L('Automatisch: 1 zakje per luier.', 'Automatic: one bag per nappy.') });
changeMany(6, 'g72', { note: L('Startwaarde 8 per dag; pasgeborenen gebruiken er meer, oudere baby’s minder. Pas aan.', 'Starting value 8 a day; newborns use more, older babies fewer. Adjust.') });
changeMany(6, 'g27', { cat: 'fire-protection' });
changeMany(6, 'g17', { proGear: true, note: L('Grote accu voor apparaten en verlichting. Laad hem vooraf op; samen met het zonnepaneel kun je tijdens een lange uitval bijladen. Controleer aansluitingen en laadvermogen.', 'Large battery for devices and lights. Charge it beforehand; with the solar panel you can recharge during a long outage. Check connections and charging power.') });
changeMany(6, 'g18', { proGear: true });
changeMany(6, 'g15', { basis: 'adult', norm: 1, note: L('Minimaal 10.000 mAh (genoeg voor 2–3 keer een telefoon opladen). Houd ze vol en laad ze elke 3 maanden bij.', 'At least 10,000 mAh (enough to charge a phone 2–3 times). Keep them full and top up every 3 months.') });
changeMany(6, 'g24', { norm: 1 });
changeMany(6, 'g25', { norm: 1 });
changeMany(6, 'p-hdfilter', { name: L('Pompwaterfilter (bijv. MSR Guardian)', 'Pump water filter (e.g. MSR Guardian)'),
  note: L('Filtert snel grote hoeveelheden water, genoeg voor het hele gezin. De MSR Guardian houdt ook virussen tegen; handig na een overstroming. Neem een reservefilter mee.', 'Filters large amounts of water quickly, enough for the whole family. The MSR Guardian also stops viruses; useful after a flood. Take a spare filter.') });
changeMany(6, 'g54', { basis: 'person', norm: 10 });
changeMany(6, 'g55', { basis: 'person', norm: 10 });
changeMany(6, 'g57', { basis: 'household', norm: 100 });
changeMany(6, 'g58', { basis: 'adult', norm: 10 });
changeMany(6, 'g59', { basis: 'person', norm: 4 });
changeMany(6, 'g86', { basis: 'adult', norm: 5 });
['g21', 'g22', 'g30', 'g10', 'g-bandana', 'v26gear5', 'v26gear6', 'v26gear13', 'g5'].forEach(id => change(6, 'gear', id, 'basis', 'adult'));
changeMany(6, 'g84', { basis: 'person', note: L('Een gewoon volgelaatsmasker past niet op een baby of peuter: koop daarvoor een speciale beschermkap of babybeschermtas met filter. Let op pasvorm, filteraansluiting en certificering.', 'A regular full-face mask does not fit a baby or toddler: buy a special protective hood or baby bag with filter for them. Check fit, filter thread and certification.') });
changeMany(6, 'g46', { norm: 1 });
// ---------- 3.10: names without "drained"; quantities are always drained weight ----------
[['f14', 'Tonijn in blik', 'Canned tuna'], ['f21', 'Maïs uit blik', 'Canned corn'], ['f22', 'Bonen, linzen & kikkererwten in blik', 'Canned beans, lentils & chickpeas'], ['f24', 'Fruit in blik', 'Canned fruit']].forEach(([id, nl, en]) => {
  change(7, 'food', id, 'name', L(nl, en));
});
// ---------- 3.12: batteries (disposable / rechargeable) + food dehydrator ----------
const BATNOTE = L('Totaal: 1 set in de apparaten plus de reservesets uit Instellingen (standaard 2). Wegwerp (alkaline): tot 10 jaar houdbaar en altijd klaar. Oplaadbaar (NiMH): kies “low self-discharge” (bijv. Eneloop) en laad ze elke 3–6 maanden bij.',
  'Total: 1 set in the devices plus the spare sets from Settings (default 2). Disposable (alkaline): keeps up to 10 years and is always ready. Rechargeable (NiMH): choose “low self-discharge” (e.g. Eneloop) and top them up every 3–6 months.');
[['g95', 'AA'], ['g96', 'AAA'], ['g97', 'C'], ['g98', 'D']].forEach(([id, ty]) => { change(8, 'gear', id, 'name', L('Batterijen ' + ty, 'Batteries ' + ty)); change(8, 'gear', id, 'note', BATNOTE); });
change(8, 'gear', 'g99', 'name', L('Batterijen 9V', 'Batteries 9V'));
change(8, 'gear', 'g99', 'note', L('Wegwerp aangeraden: oplaadbare 9V geven vaak maar 8,4 volt en lopen snel leeg. Voor rook- en CO-melders gebruik je een gewone 9V.', 'Disposable recommended: rechargeable 9V often give only 8.4 volts and drain quickly. Use a regular 9V for smoke and CO alarms.'));
change(8, 'gear', 'g100', 'name', L('Batterijen CR123A', 'Batteries CR123A'));
change(8, 'gear', 'g100', 'note', L('Meestal wegwerp; oplaadbare versies hebben een andere spanning en passen niet in elk apparaat.', 'Usually disposable; rechargeable versions have a different voltage and do not suit every device.'));
change(8, 'gear', 'g101', 'name', L('Batterijen 18650 (oplaadbaar)', 'Batteries 18650 (rechargeable)'));
change(8, 'gear', 'g101', 'note', L('Altijd oplaadbaar. Gebruik een geschikte lader en bewaar ze half vol.', 'Always rechargeable. Use a suitable charger and store them half charged.'));
gear.push({ id: 'g-charger', active: true, owned: false, group: 'gear', cat: 'power-and-energy', since: 8, calc: 'charger',
  name: L('USB-batterijlader (AA/AAA)', 'USB battery charger (AA/AAA)'), kind: 'once', basis: 'manual', norm: 0, unit: L('stuks', 'pcs'), pack: 1, battery: '', cells: 0, link: '', proGear: false,
  note: L('Alleen nodig als je oplaadbare batterijen gebruikt (Instellingen → Soort batterijen). Laad hem op via een powerbank, powerstation of zonnepaneel.', 'Only needed if you use rechargeable batteries (Settings → Battery type). Charge it from a power bank, power station or solar panel.') });
gear.push({ id: 'p-dehydrator', active: true, owned: false, group: 'gear', cat: 'cooking-and-food-preparation', since: 8,
  name: L('Voedseldroger (dehydrator)', 'Food dehydrator'), kind: 'once', basis: 'household', norm: 1, unit: L('stuks', 'pcs'), pack: 1, battery: '', cells: 0, link: '', proGear: true,
  note: L('Zelf fruit, groente, vlees en kruiden drogen. Goed gedroogd en vacuüm verpakt (met zuurstofabsorber) blijft het jarenlang goed. Werkt op stroom, dus vóór een crisis gebruiken om voorraad op te bouwen.', 'Dry your own fruit, vegetables, meat and herbs. Properly dried and vacuum-packed (with an oxygen absorber) it keeps for years. Runs on mains power, so use it before a crisis to build up stock.') });
// ---------- 3.14: rechargeable per device; separate rechargeable battery lines ----------
const DISPNOTE = L('Wegwerpbatterijen (alkaline), tot 10 jaar houdbaar. Totaal: 1 set in de apparaten plus de reservesets uit Instellingen (standaard 2).', 'Disposable batteries (alkaline), keep up to 10 years. Total: 1 set in the devices plus the spare sets from Settings (default 2).');
const RECHNOTE = L('NiMH: kies “low self-discharge” (bijv. Eneloop) en laad ze elke 3–6 maanden bij. Totaal: 1 set in de apparaten plus de reservesets uit Instellingen (standaard 2).', 'NiMH: choose “low self-discharge” (e.g. Eneloop) and top them up every 3–6 months. Total: 1 set in the devices plus the spare sets from Settings (default 2).');
['g95', 'g96', 'g97', 'g98'].forEach(id => change(9, 'gear', id, 'note', DISPNOTE));
change(9, 'gear', 'g-charger', 'note', L('Verschijnt zodra een apparaat oplaadbare batterijen gebruikt. Laad hem op via een powerbank, powerstation of zonnepaneel.', 'Appears as soon as a device uses rechargeable batteries. Charge it from a power bank, power station or solar panel.'));
[['g95r', 'AA', 4], ['g96r', 'AAA', 4], ['g97r', 'C', 2], ['g98r', 'D', 2]].forEach(([id, ty, pack]) => gear.push({ id, active: true, owned: false, group: 'consumables', cat: 'power-and-energy', since: 9,
  calc: 'batteries', rech: true, name: L('Oplaadbare batterijen ' + ty + ' (NiMH)', 'Rechargeable batteries ' + ty + ' (NiMH)'), kind: 'consumable', basis: 'manual', norm: 0,
  unit: L('stuks', 'pcs'), pack, battery: ty, cells: 0, link: '', proGear: false, note: RECHNOTE }));
// ---------- 3.19: pets per animal (cat / dog / other, small / large) ----------
gear = gear.filter(g => !['g-petfood', 'g-petwaste', 'g-petcarrier'].includes(g.id));
const PETNOTE = L('Automatisch uit Instellingen → Huisdieren (per dier, met de reserve).', 'Automatic from Settings → Pets (per animal, including the reserve).');
[['g-dogfood', 'Hondenvoer (droog)', 'Dog food (dry)', 'dog', 'g', 3000],
 ['g-catfood', 'Kattenvoer (droog)', 'Cat food (dry)', 'cat', 'g', 2000],
 ['g-otherfood', 'Voer overige huisdieren', 'Food for other pets', 'other', 'g', 1000],
 ['g-poopbags', 'Poepzakjes', 'Poop bags', 'dog', ['zakjes', 'bags'], 50],
 ['g-catlitter', 'Kattenbakvulling', 'Cat litter', 'cat', 'kg', 10]].forEach(([id, nl, en, kind, unit, pack]) => gear.push({ id, active: true, owned: false, group: 'consumables', cat: 'pets', since: 10,
  calc: id === 'g-poopbags' ? 'poopBags' : id === 'g-catlitter' ? 'catLitter' : 'petFood', petKind: kind, name: L(nl, en), kind: 'consumable', basis: 'manual', norm: 0,
  unit: Array.isArray(unit) ? L(unit[0], unit[1]) : unit, pack, battery: '', cells: 0, link: '', proGear: false, note: PETNOTE }));
const FOOD_CATS = [
  ['breakfast-spreads', 'Ontbijt & beleg', 'Breakfast & spreads', 'f5 f6 f7 f8 f9 f10 f11 f33 f-coffee'],
  ['grains-v2', 'Rijst, pasta & granen', 'Rice, pasta & grains', 'f16 f17 f12 f18 f40 f42 f-wheat'],
  ['legumes-v2', 'Peulvruchten', 'Legumes', 'f22 f41 f59'],
  ['vegetables-soup', 'Groente & soep', 'Vegetables & soup', 'f19 f20 f21 f45 f36'],
  ['fish-meat-egg', 'Vis, vlees & ei', 'Fish, meat & egg', 'f14 f15 f-meat f-mackerel f38 f44'],
  ['fruit', 'Fruit', 'Fruit', 'f24 f25 f37'],
  ['dairy', 'Zuivel', 'Dairy', 'f29 f39'],
  ['snacks-sweets', 'Snacks & zoet', 'Snacks & sweets', 'f31 f32 f26 f27 f28 f43 f47 f58'],
  ['oil-seasoning', 'Olie & smaakmakers', 'Oil & seasoning', 'f30 f34 f-salt'],
  ['meals-rations', 'Maaltijden & noodrantsoen', 'Meals & emergency rations', 'f35 f23 f-canmeal f-ration'],
  ['baby-food', 'Babyvoeding', 'Baby food', 'f-rtf f-formula']
];
cats.food = new Map();
FOOD_CATS.forEach(([id, nl, en, ids]) => {
  cats.food.set(id, { id, label: L(nl, en) });
  ids.split(' ').forEach(fid => { const f = food.find(x => x.id === fid); if (!f) throw new Error('missing ' + fid); f.cat = id; });
});
if (food.some(f => !cats.food.has(f.cat))) throw new Error('food item without new category: ' + food.filter(f => !cats.food.has(f.cat)).map(f => f.id));
const GEAR_MOVE = [
  ['self-reliance-knowledge', 'Kennis & ontspanning', 'Knowledge & leisure', 'g94 v26gear3 v26gear0 v26gear1 g-games'],
  ['documents-money', 'Documenten & geld', 'Documents & money', 'g75 g76 g77 g78 g85'],
  ['fire-protection', 'Brand & bescherming', 'Fire & protection', 'g79 g80 g81 g82 g83 g84 g86 g87 g88'],
  ['storage-and-evacuation', null, null, 'g71'],
  ['tools-and-repairs', null, null, 'g93']
];
GEAR_MOVE.forEach(([id, nl, en, ids]) => {
  if (nl) cats.gear.set(id, { id, label: L(nl, en) });
  ids.split(' ').forEach(gid => { const g = gear.find(x => x.id === gid); if (!g) throw new Error('missing ' + gid); g.cat = id; });
});
gear.filter(g => g.id === 'g28' || g.id === 'g85').forEach(g => { g.group = 'gear'; });
for (const id of [...cats.gear.keys()]) if (!gear.some(g => g.cat === id)) cats.gear.delete(id);
fs.writeFileSync(out.replace(/default-data\.json$/, 'oldcats.json'), JSON.stringify(oldCat));
// Fingerprints of the 3.4 default list: existing users get the new values only where they never changed them.
const H = v => { const s = v === undefined ? '~' : JSON.stringify(v); let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); };
const OLD = JSON.parse(fs.readFileSync(out.replace(/default-data\.json$/, 'default-data-3.4.json'), 'utf8'));
const FF = { food: ['name', 'daily', 'kcal', 'pack', 'unit', 'period', 'cat', 'note'], gear: ['name', 'basis', 'norm', 'pack', 'unit', 'group', 'kind', 'cat', 'note', 'proGear', 'calc'] };
const v34 = { food: {}, gear: {}, cats: { food: {}, gear: {} } };
['food', 'gear'].forEach(type => {
  OLD[type].forEach(x => { v34[type][x.id] = FF[type].map(f => H(x[f])).join(','); });
  OLD.categories[type].forEach(c => { v34.cats[type][c.id] = H(c.label); });
});
const legPath = out.replace(/default-data\.json$/, 'legacy.json');
// ---------- 3.24: "Diepe voorraad" heet in het Nederlands "Langetermijnvoorraad" ----------
change(11, 'food', 'f-formula', 'note', L("Voor de dagen roulerende + langetermijnvoorraad. Hoeveelheid volgt uit Instellingen → Babyvoeding. Volg altijd het etiket.", "For the rotating stock + deep storage days. Quantity follows Settings → Baby formula. Always follow the label."));
change(11, 'gear', 'g11', 'note', L("Nodig voor de langetermijnvoorraad: rijst, bonen, pasta en linzen gaan gevacumeerd tientallen jaren mee.", "Needed for deep storage: vacuum-sealed rice, beans, pasta and lentils keep for decades."));
change(11, 'gear', 'g-mylar', 'note', L("Automatisch: ±1 zak per 3 kg rijst, pasta, bonen, linzen en popcornmaïs in de langetermijnvoorraad.", "Automatic: about 1 bag per 3 kg of rice, pasta, beans, lentils and popcorn in deep storage."));
change(11, 'gear', 'g-mylar', 'name', L("Mylarzakken (voor langetermijnvoorraad)", "Mylar bags (for deep storage)"));
change(11, 'gear', 'p-mill', 'note', L("Nodig voor de tarwekorrels in de langetermijnvoorraad.", "Needed for the wheat berries in deep storage."));


// ---------- 3.25: Reddit feedback + Kay: two items in Documents & money ----------
(() => {
  const at = gear.findIndex(x => x.id === 'g78') + 1;
  const mk = (id, nl, en, nnl, nen) => ({ id, active: true, owned: false, group: 'gear', cat: 'documents-money', name: L(nl, en), kind: 'once', basis: 'household', norm: 1,
    unit: L('stuks', 'pcs'), pack: 1, battery: '', cells: 0, note: L(nnl, nen), link: '', proGear: false, since: 12 });
  gear.splice(at, 0,
    mk('g-bankprint', 'Bank- en beleggingsoverzicht (geprint)', 'Printed bank and investment statements',
      'Recent overzicht van je rekeningen, saldi, rekeningnummers en het telefoonnummer van je bank. Handig als internetbankieren uitvalt, of om na brand of overstroming aan te tonen wat je bezit. Eén keer per jaar vervangen.',
      "Recent overview of your accounts, balances, account numbers and your bank's phone number. Useful if online banking is down, or to prove what you own after a fire or flood. Replace once a year."),
    mk('g-backup', 'Externe harde schijf of USB-stick met back-up', 'External hard drive or USB stick with backup',
      "Zet hier je belangrijke bestanden op: scans van paspoorten en verzekeringen, foto's, contacten en je PrepPlanner-projectbestand. Versleutel hem en werk hem een paar keer per jaar bij.",
      'Store your important files here: scans of passports and insurance, photos, contacts and your PrepPlanner project file. Encrypt it and update it a few times a year.'));
})();


// ---------- 3.30: EN "deep storage" -> "long-term storage" (NL unchanged) ----------
(() => {
  const fix = v => v.replace(/Deep storage/g, 'Long-term storage').replace(/deep storage/g, 'long-term storage');
  [['food', 'f-formula', 'note'], ['gear', 'g11', 'note'], ['gear', 'g-mylar', 'name'], ['gear', 'g-mylar', 'note'], ['gear', 'p-mill', 'note']].forEach(([type, id, field]) => {
    const x = (type === 'food' ? food : gear).find(y => y.id === id);
    change(13, type, id, field, L(x[field].nl, fix(x[field].en)));
  });
})();

const leg = JSON.parse(fs.readFileSync(legPath, 'utf8')); leg.cat = oldCat; leg.v34 = v34; leg.v34fields = FF; leg.changes = CHANGES; ['changes5', 'changes6', 'changes7', 'changes8', 'changes9'].forEach(k => delete leg[k]);
leg.removedCat = {}; ['food', 'gear'].forEach(type => OLD[type].forEach(x => { if (!({ food, gear })[type].some(y => y.id === x.id)) leg.removedCat[x.id] = x.cat; }));
fs.writeFileSync(legPath, JSON.stringify(leg));

// ---------- settings ----------
const settings = Object.assign({}, en.settings, { '121': 0, '122': 0, '12': 7, '13': 7, '85': 2500, '86': 2000, '21': 1 });

// ---------- emergency plan seeds ----------
const PLAN = [
  ['Documenten', 'Documents', 'Kopieën van paspoorten en ID-kaarten maken', 'Make copies of passports and ID cards'],
  ['Documenten', 'Documents', 'Verzekeringspolissen en belangrijke documenten verzamelen', 'Gather insurance policies and important documents'],
  ['Documenten', 'Documents', 'Medische informatie en medicatielijst op papier bewaren', 'Keep a paper copy of medical information and medication lists'],
  ['Familie', 'Family', 'Recente foto’s van alle gezinsleden bewaren', 'Keep recent photos of every household member'],
  ['Familie', 'Family', 'ICE-contactpersoon aanwijzen', 'Assign an emergency contact'],
  ['Familie', 'Family', 'Een ontmoetingsplaats afspreken', 'Agree on a meeting point'],
  ['Communicatie', 'Communication', 'Noodcontactenlijst afdrukken', 'Print emergency contact list'],
  ['Communicatie', 'Communication', 'Communicatieplan maken voor uitval van mobiel netwerk', 'Plan communication in case mobile networks fail'],
  ['Communicatie', 'Communication', 'Stel de noodradio in op de regionale rampenzender', 'Tune the emergency radio to the regional emergency broadcast station'],
  ['Evacuatie', 'Evacuation', 'Evacuatieroutes en een alternatief bepalen', 'Identify evacuation routes and an alternative'],
  ['Evacuatie', 'Evacuation', 'Vluchttassen gereedzetten', 'Prepare emergency bags'],
  ['Evacuatie', 'Evacuation', 'Afspreken wie kinderen of huisdieren meeneemt', 'Agree who will take children or pets'],
  ['Woning', 'Home', 'Locatie van gas-, water- en elektriciteitsafsluiters vastleggen', 'Record gas, water and electricity shutoff locations'],
  ['Woning', 'Home', 'Instructies voor veilig afsluiten van nutsvoorzieningen bekijken', 'Review instructions for safely shutting off utilities'],
  ['Financiën', 'Finances', 'Noodgeld apart bewaren', 'Set aside emergency cash'],
  ['Digitaal', 'Digital', 'Belangrijke documenten offline beschikbaar maken', 'Make important documents available offline'],
  ['Digitaal', 'Digital', 'Versleutelde back-up van belangrijke bestanden maken', 'Create an encrypted backup of important files'],
  ['Onderhoud', 'Maintenance', 'Houdbaarheidsdatums periodiek nalopen', 'Check expiration dates regularly'],
  ['Onderhoud', 'Maintenance', 'Noodapparatuur en batterijen testen', 'Test emergency equipment and batteries']
];
const planning = PLAN.map((a, i) => ({ id: 'p' + i, cat: L(a[0], a[1]), name: L(a[2], a[3]), note: '', review: '', done: false }));
const CONTACTS = [
  ['Alarmnummer (spoed)', 'Emergency number', '112', 'Instanties', 'Emergency services', 'Bij direct levensgevaar', 'For immediate life-threatening emergencies'],
  ['Politie (geen spoed)', 'Police (non-emergency)', '0900-8844', 'Instanties', 'Emergency services', 'Geen spoed', 'Non-emergency'],
  ['Rode Kruis', 'Red Cross', '070 445 56 78', 'Instanties', 'Emergency services', 'Algemeen contact; niet voor directe 112-spoed', 'General contact; not for immediate 112 emergencies'],
  ['ANWB Alarmcentrale', 'ANWB roadside assistance', '088-269 2888', 'Instanties', 'Emergency services', 'Bij onveilige pechsituatie', 'For unsafe breakdown situations'],
  ['Huisarts', 'General practitioner', '', 'Zorg', 'Healthcare'],
  ['Huisartsenpost', 'Out-of-hours GP service', '', 'Zorg', 'Healthcare'],
  ['Zorgverzekeraar', 'Health insurer', '', 'Zorg', 'Healthcare', 'Polisnummer: (zelf invullen)', 'Policy number (enter your own)'],
  ['Gemeente', 'Municipality', '', 'Instanties', 'Emergency services'],
  ['Gas-/stroomstoring', 'Gas or electricity outage', '', 'Storingen', 'Service outages'],
  ['Waterbedrijf', 'Water provider', '', 'Storingen', 'Service outages'],
  ['Familie / buren', 'Family / neighbours', '', 'Persoonlijk', 'Personal']
];
const contacts = CONTACTS.map((a, i) => ({ id: 'c' + i, name: L(a[0], a[1]), phone: a[2], cat: L(a[3], a[4]), address: '', note: a[5] ? L(a[5], a[6]) : '' }));

cats.food.set('other', { id: 'other', label: L('Overig', 'Other') });
cats.gear.set('other', { id: 'other', label: L('Overig', 'Other') });
const result = {
  schema: 3, catVersion: 2, listVersion: 13, pets: [], settings,
  categories: { food: [...cats.food.values()], gear: [...cats.gear.values()] },
  food, gear, planning, contacts, iceContact: { name: '', phone: '' },
  specialOwned: {}, trash: [], proGearEnabled: false
};
fs.writeFileSync(out, JSON.stringify(result));
fs.writeFileSync(out.replace(/\.json$/, '.units.json'), JSON.stringify(unitMap, null, 1));
console.log('food', food.length, 'gear', gear.length, 'food cats', cats.food.size, 'gear cats', cats.gear.size, 'bytes', JSON.stringify(result).length);
