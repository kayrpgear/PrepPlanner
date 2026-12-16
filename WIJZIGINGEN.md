# PrepPlanner — wat is er veranderd

## 3.30
- In het Engels heet "Deep storage" nu "Long-term storage" (lijsten, instellingen, boodschappenlijst en uitleg bij producten). Bestaande gebruikers krijgen de nieuwe namen automatisch.

## 3.29
- "Al in huis" werkt ook voor de automatische regels: drinkwater, huishoudwater, gas voor verwarming en automatische batterijen. Klik op de naam en vul in hoeveel liter (of stuks) je al hebt.

## 3.28 — gedeeltelijke voorraad
- Bovenaan het bewerkvenster van een product staat "Al in huis: [ ] van 9 × 400 g". Vul in hoeveel verpakkingen je hebt.
- Heb je een deel, dan is het rondje half en staat bij Kopen "nog 5 × 400 g" (met "4 van 9 in huis"). De boodschappenlijst en print tonen alleen wat er nog mist.
- Alles in huis wordt vanzelf een groen vinkje. Aanvinken in de lijst onthoudt het aantal; komt er iemand bij, dan wordt het product weer half.
- Op het dashboard telt een product pas mee als het compleet is. Wie dit niet gebruikt, ziet niets anders dan eerst.

## 3.27.1
- Rijen verspringen niet meer in hoogte als je met de muis over het rondje gaat (het vinkje staat er nu altijd, onzichtbaar tot je hovert of aanvinkt).

## 3.27
- Voorbereidingschecklist (Noodplanning) heeft dezelfde opmaak als Voedsel, Gear en Verbruiksartikelen: gekleurde categoriekopjes met aantal taken, het rondje met groen vinkje, en tik op de taak om te bewerken. Verwijderen zit nu in het bewerkvenster.

## 3.26 — Metrisch of Imperial (US)
- Instellingen → Eenheden: kies Metrisch (standaard, ook in het Engels) of Imperial (US). Dan zie je gallon, fl oz, oz, lb en ft in alle lijsten, het dashboard, de boodschappenlijst en de print.
- Alleen de weergave verandert; berekeningen en projectbestand blijven metrisch. Instellingen en huisdieren kun je in Imperial invullen. Producten bewerk je in gram, ml en liter.
- De keuze geldt per apparaat.

## 3.25
- Bij Documenten & geld: "Bank- en beleggingsoverzicht (geprint)" en "Externe harde schijf of USB-stick met back-up", met uitleg. Bestaande gebruikers krijgen ze automatisch.

## 3.24
- "Diepe voorraad" heet in het Nederlands nu "Langetermijnvoorraad" (lijsten, instellingen, boodschappenlijst en uitleg bij producten). In het Engels blijft het "Deep storage".
- Doneren: de eerste tegel heeft een kaart-icoon. In het Nederlands heet hij "iDEAL" (ook kaart en Apple Pay), in het Engels "Card" (also Apple Pay).

## 3.23 — standaard Engels
- Nieuwe bezoekers starten in het Engels; met de vlaggetjes kies je Nederlands, en die keuze wordt onthouden.
- Bestaande gebruikers die nooit een taal kozen houden hun oude taal (die van het apparaat), zodat hun app niet ineens verandert.

## 3.22.1
- QR-codes hebben altijd een witte achtergrond, ook in dark mode (de Bitcoin-QR was doorzichtig en slecht te scannen).

## 3.22 — doneren via iDEAL of Bitcoin
- "Steun de maker" heeft een groen hartje en opent een venster met twee keuzes: iDEAL (ook kaart en Apple Pay, via Stripe, vanaf € 1) of Bitcoin.
- iDEAL: één knop "Doneer" naar de betaalpagina, op pc/iPad met een QR-code om met je telefoon te betalen. Bitcoin: adres, kopiëren, open in wallet en QR-code.
- Beide QR-codes zitten in de app zelf (werkt ook offline). De Stripe-link staat in app.js als DONATE_URL, de QR in qr_ideal.txt.

## 3.21 — dark mode en compacte boodschappenlijst
- Dark mode: volgt automatisch het thema van je apparaat (ook live als dat 's avonds omschakelt). Met de knop naast NL/EN kies je Automatisch → Licht → Donker; de keuze wordt onthouden. Printen blijft altijd licht.
- Boodschappenlijst printen/PDF: twee kolommen, één regel per product met wat je koopt, kleine categoriekopjes. Met de standaardlijst 2 A4 in plaats van 6.
- Bouw: het donkere thema wordt automatisch gemaakt uit styles.css (tools/make_dark.py) plus kleine handmatige aanpassingen in dark.css.

## 3.20 — code opgeschoond
- Huisdieren: kaart zonder icoon en naam (compacter); "Anders / Groot" gebruikt de waarden van een grote kat (80 g, 0,3 L).
- Stylesheet herschreven zonder stapels overschrijvingen; dode stijlen weg. Het uiterlijk is ongewijzigd (pagina voor pagina vergeleken op pc, iPad en iPhone).
- Updates van de standaardlijst voor bestaande gebruikers lopen nu via één mechanisme (STEPS, addSince, applyChanges) in plaats van negen losse blokken; in build_data.js één change()-functie.
- Ongebruikte vertalingen (40+), oude instellingen (kcal-rekeneenheid, aantal huisdieren) en oude rekenbases opgeruimd.
- Kleine fix: op de iPhone toont een lijst die niet op categorie is gesorteerd nu ook "Totaal nodig" (was "Kopen").

## 3.19 — huisdieren per dier
- Instellingen → Huisdieren: voeg elk dier apart toe (met naam), kies Kat / Hond / Anders en Klein / Groot. Voer en water per dag vullen zich in en zijn aan te passen.
- Richtwaarden: kat klein 50 g / 0,2 L, kat groot 80 g / 0,3 L, hond klein 180 g / 0,6 L, hond groot 450 g / 1,5 L, anders 50 g / 0,2 L.
- Verbruiksartikelen → Huisdieren: hondenvoer, kattenvoer, voer overige huisdieren, poepzakjes (per hond) en kattenbakvulling (0,25 kg per kat per dag), met reserve. Alleen regels die je nodig hebt worden getoond.
- Het water van huisdieren telt mee bij het drinkwater. De reismand/riem is uit de lijst gehaald.
- Wie eerder "aantal huisdieren" had ingevuld, krijgt evenveel kleine honden; pas ze daarna aan.

## 3.18
- Kolom "Bestellen" weg uit Voedsel, Gear en Verbruiksartikelen. Een productlink staat in het bewerkvenster, met een knop "Open ↗". Op de boodschappenlijst blijft "Bestellen ↗" staan.

## 3.17 — rustigere lijsten
- Status is een rustig rondje; aangevinkt wordt het een groen vinkje en de rij grijs.
- Bij Voedsel is de kolom "Voorraad" weg zolang je op categorie sorteert (de blokken hebben al een kopje).
- Rekenbasis en houdbaarheid als gewone grijze tekst, zonder vakjes.
- De knoppen Bewerken/Verwijderen zijn uit de lijst; tik op de productnaam (daar staat ook Verwijderen).
- Lichtere kolomkoppen; meer witruimte boven Diepe voorraad en Noodrantsoen (ook op de boodschappenlijst).

## 3.16
- Duidelijkere woorden op de knop: "Nog nodig" (grijs) en "✓ In huis" (groen); Engels "To buy" / "✓ In stock". Kolomkop "Status". Op de pc verschijnt een "+" als je over "Nog nodig" beweegt.
- Ook drinkwater en huishoudwater (bovenaan Verbruiksartikelen) hebben nu deze knop.
- Op de iPhone passen de lijsten beter: smallere knop en hoeveelheden mogen over twee regels.

## 3.15
- Op Voedsel, Gear en Verbruiksartikelen is het kleine vinkje vervangen door een knop: "+ Heb ik" wordt groen "✓ In huis" als je erop tikt. Kolomkop "In huis". De boodschappenlijst blijft zoals hij was.
- Op de iPhone tonen deze lijsten alleen "Totaal nodig" (niet ook "Kopen"), zodat productnamen niet meer worden afgekapt en je niet hoeft te scrollen.

## 3.14 — oplaadbaar per apparaat
- Bij elk apparaat met AA-, AAA-, C- of D-batterijen (Gear → tik op het apparaat) staat een vinkje "Gebruikt oplaadbare batterijen (NiMH)", met een link naar de batterijregel waar het meetelt.
- Per type zijn er nu twee regels bij Verbruiksartikelen: "Batterijen AA" (wegwerp) en "Oplaadbare batterijen AA (NiMH)". Een regel die op 0 uitkomt, wordt niet getoond.
- In de batterijregel zet je met één knop alle apparaten van dat type op oplaadbaar of terug op wegwerp.
- De USB-batterijlader verschijnt automatisch zodra een apparaat oplaadbare batterijen gebruikt.
- De algemene instelling "Soort batterijen" is weg; wie die op Oplaadbaar had staan, krijgt alle AA/AAA/C/D-apparaten op oplaadbaar.

## 3.13.1
- Subtitels onder de menu-items weggehaald; de beschrijving staat al op de pagina zelf. Het menu is daardoor rustiger.

## 3.13
- Zijbalk ingedeeld met kopjes: Voorraad (Voedsel, Gear, Verbruiksartikelen), Plannen (Noodplanning, Boodschappenlijst) en Beheer (Instellingen, Categorieën, Prullenbak, Project & back-up). Alleen in de brede zijbalk; het menu bovenaan op iPhone en staande iPad blijft gelijk.

## 3.12
- Batterijen: "Reservebatterijen" heet nu "Batterijen". Het getal is het totaal: 1 set in de apparaten plus de reservesets (standaard 2). De notitie legt wegwerp vs. oplaadbaar uit.
- Nieuwe instelling "Soort batterijen" (Instellingen → Gear): Zelf kiezen (standaard) of Oplaadbaar (NiMH). Bij Oplaadbaar heten AA, AAA, C en D "Oplaadbare batterijen … (NiMH)" en komt er een USB-batterijlader bij. 9V (wegwerp aangeraden), CR123A (meestal wegwerp) en 18650 (altijd oplaadbaar) veranderen niet mee.
- Nieuw bij Pro Gear: voedseldroger (dehydrator).

## 3.11
- Na "Project opslaan" verschijnt een bevestiging met uitleg waar je het bestand bewaart, plus een vriendelijke, vrijblijvende donatievraag. Die kun je met één vinkje voorgoed uitzetten; de bevestiging blijft.

## 3.10
- Babymelk: 1 liter bereide melk per baby per dag (was 0,75). Dat is het maximum volgens La Leche League (100–150 ml per kg lichaamsgewicht per dag), zodat je nooit te weinig hebt. Bereiding: 6 schepjes op 180 ml water ≈ 200 ml (135 g poeder per liter). Poeder, drinkwater en kant-en-klare flesjes rekenen automatisch mee.
- "Uitgelekt" is uit de productnamen gehaald. Gewichten van blikken zijn altijd uitlekgewicht (zonder vocht); dat staat in de uitleg bij de caloriecontrole.

## 3.9 — rekenregels nagelopen
- Calorieën: de "kcal-referentie (rekeneenheid)" is uit Instellingen gehaald (vaste interne waarde). Instellingen toont nu gewoon: "Je huishouden heeft X kcal per dag nodig."
- Luierzakjes rekenen automatisch mee met de luiers (1 zakje per luier).
- CO-melder staat bij Brand & bescherming.
- Powerstation en zonnepaneel zijn Pro Gear. Powerbanks: 1 per persoon (geen baby's), met een duidelijke notitie.
- Warme dekens en reddingsdekens: 1 per persoon.
- Pompwaterfilter (bijv. MSR Guardian) heeft een kortere naam.
- Medisch: vaste aantallen in plaats van per dag: gaasjes en pleisters 10 per persoon, wegwerphandschoenen 1 doos, pijnstillers 10 per volwassene, ORS 4 per persoon, FFP2-maskers 5 per volwassene.
- Per volwassene in plaats van per persoon (baby's tellen niet mee): zaklampen, hoofdlampen, fluitjes, thermosflessen, bandana's, high-vis hesjes, regenponcho's, kogelwerend vest en jerrycans. Werkhandschoenen 1 paar per volwassene.
- Gasmasker telt nu ook voor baby's (met notitie over een babybeschermkap); hazmatpak bleef al per persoon.
- Bestaande gebruikers: alleen waarden die ze nooit zelf hebben aangepast worden bijgewerkt.

## 3.8.1
- Kortere link: de website opent nu op https://kayrpgear.github.io/PrepPlanner/ zonder "/PrepPlanner.html". Oude links en beginschermicoontjes blijven werken en tonen ook het korte adres.

## 3.8
- Pro Gear aanzetten houdt de categoriekopjes; Pro-items staan onderaan in hun categorie. "Sorteer: Pro Gear bovenaan" toont een blok Pro Gear en een blok Gewone uitrusting, elk per categorie.
- Knop "Pro Gear tonen" ook op de pagina Verbruiksartikelen.
- Noodcontacten printen als compact noodkaartje (± pinpasbreedte, knipkader): ICE bovenaan, naam links en nummer rechts, kleine groepskopjes, schrijflijn bij contacten zonder nummer, datum onderaan.
- Nieuw: paracetamol zetpillen voor baby's (1 verpakking per baby, verborgen zonder baby's).
- Draagbaar waterfilter (Sawyer/LifeStraw) staat nu in de basislijst; nieuw bij Pro Gear: heavy-duty waterfilter voor onderweg (bijv. MSR Guardian of Katadyn Pocket).
- Korte uitleg in het notitieveld (zichtbaar bij Bewerken) bij Meshtastic, faradayzak, nachtkijker, drukinmaakpan, geigerteller, hazmatpak, tourniquet, portofoons, thermosfles, emmers en etiketten. Eigen notities blijven staan.

## 3.7 — meer Pro Gear
Nieuw bij Pro Gear (standaard uit; zet aan met "Toon Pro Gear" op de pagina Gear):
- Water en overstroming: reddingsvest per persoon, waadpak of hoge laarzen, draagbaar waterfilter per persoon, watervaten van 200 L of een regenton met filter.
- Communicatie: Meshtastic LoRa-apparaten, satellietcommunicator, wereldontvanger/kortegolfradio.
- Medisch: traumakit (IFAK).
- Zelfvoorziening: handgraanmolen, hout- of raketkacheltje, zadenvoorraad (niet-hybride), tuingereedschap.
- Overig: faradayzak, fiets met aanhanger of bakfiets, slaapzak voor vier seizoenen, tent.
- Pepperspray en stroomstootwapen, met de notitie dat ze in Nederland verboden zijn voor burgers.
- Bij de diepe voorraad: tarwekorrels (gevacumeerd). Ze staan standaard uit; zet ze aan als je een graanmolen hebt.

## 3.6
- Calorieën volgens het Voedingscentrum: 2500 kcal per man/jongen en 2000 kcal per vrouw/meisje per dag (was 2400 en 1900). Alle voedselhoeveelheden worden automatisch ongeveer 4–5% groter.
- Had je deze waarden zelf aangepast, dan blijven jouw getallen staan.

## 3.5 — inhoudelijke check van de standaardlijst
Getoetst aan de Nederlandse overheid (Denk Vooruit, 72 uur), het Voedingscentrum, het advies van Clingendael/Erasmus (8 dagen), de Duitse BBK-lijst (10 dagen) en de 10 C's van survival.

**Twee soorten voorraad, duidelijk gescheiden**
- "Normaal houdbaar" heet nu **Roulerende voorraad** (1–3 jaar houdbaar: eten dat je zelf eet, gebruiken en aanvullen).
- "Extra lang houdbaar" heet nu **Diepe voorraad** (5–30 jaar: gevacumeerd, mylar of hermetisch; wegzetten en niet aankomen).
- Voedsel, boodschappenlijst, print en Excel tonen ze als aparte blokken met uitleg.
- Elk product heeft een houdbaarheidslabel (bijv. ⏳ 2 jr, ⏳ 25–30 jr), ook zelf in te vullen.
- Standaard 7 dagen roulerend + 7 dagen diep + 3 dagen noodrantsoen (was 14 + 14 + 3). Zelf verder op te bouwen.

**Voedsel**
- Erbij: vlees in blik, makreel/zalm in blik, kant-en-klaarmaaltijd in blik, koffie en thee, zout (diepe voorraad).
- Gedroogde maïs is nu popcornmaïs (snack).
- Iets meer fruit, noten en (gevriesdroogd) vlees; calorieën blijven precies 100% per voorraad.
- Samengevoegd: twee regels peulvruchten in blik; rijst en pasta stonden er elk drie keer in (nu roulerend + diep); dubbele olie weg.

**Gear en verbruik**
- Erbij: pan of ketel die op het campingstel past, bord/beker/bestek per persoon, noodtoiletzakken, mylarzakken en zuurstofabsorbers (rekenen automatisch mee met de diepe voorraad), huishoudhandschoenen, keukenpapier, diarreeremmers en norit, zalf tegen insectenbeten en zonnebrandcrème, bandana/driehoeksdoek, reservebril/lenzen, pen en notitieblok, kaartspel en spelletjes.
- Huisdieren: nieuwe instelling "Huisdieren" met voer, poepzakjes/kattenbakvulling, reismand/riem en water per huisdier.
- Contant geld volgens overheidsadvies: €70 per persoon en €30 per baby, in kleine biljetten en munten.
- Jerrycans tellen mee met het aantal personen. Jodiumtabletten hebben een duidelijke notitie.
- Naar Pro Gear (standaard uit): kruisboog en pijlen, gasmasker en filters, aggregaat met benzine en jerrycans, brandhoutopslag, bijl, slijpsteen, vishengel en visgerei, tourniquet.
- Weg: stellingkasten.

**Bestaande gebruikers**
- Wat je zelf hebt aangepast blijft staan. Nieuwe producten komen erbij; waarden die je nooit hebt veranderd volgen de nieuwe lijst.
- Verwijderde standaardregels gaan naar de Prullenbak (terug te zetten), behalve als je ze al op voorraad had.
- Je eigen aantal voorraaddagen blijft zoals het was.

## 3.4
- Klik of tik op een productnaam om het bewerkvenster te openen; daar staan nu ook Verwijderen en Dupliceren.
- Op iPad (rechtop) en telefoon is de kolom met knoppen weg, zodat de lijst zonder opzij vegen past.
- Zijbalk: taalknoppen boven de knop "Offline versie".

## 3.3 — leesbaarheid
- Eenvoudigere voedselcategorieën op soort product (11 in plaats van 19, geen groepjes van één meer): Ontbijt & beleg; Rijst, pasta & granen; Peulvruchten; Groente & soep; Vis, vlees & ei; Fruit; Zuivel; Snacks & zoet; Olie & smaakmakers; Maaltijden & noodrantsoen; Babyvoeding.
- Gear: "Documenten, geld & veiligheid" gesplitst in "Documenten & geld" en "Brand & bescherming"; Homestead, Kennis en Recreatie samen in "Zelfvoorziening & kennis"; emmers naar Opslag & evacuatie, etiketten naar Gereedschap; kaarsen en contant geld naar de pagina Gear.
- Echte categoriekopjes: grote naam, gekleurde streep en "9 producten".
- Kolom "Norm" weg uit de lijsten (nog steeds te zien en te wijzigen via Bewerken). "Benodigd" heet "Totaal nodig", "Verpakkingen" heet "Kopen" (vetgedrukt).
- Grotere tekst in de tabellen.
- Bestaande gegevens gaan automatisch over: standaardproducten in hun oude standaardcategorie krijgen de nieuwe categorie; eigen categorieën, zelf verplaatste producten, vinkjes en aantallen blijven zoals ze zijn.

## 3.2
- Knop "Offline versie" in de zijbalk (alleen op de website, niet op iPad/iPhone): downloadt een zip met één map, met daarin alleen PrepPlanner.html en een submap "Uitleg - Info" met de uitleg.

## 3.1
- Categoriekleuren: vast palet met 9 duidelijk verschillende kleuren. Elke categorie houdt zijn eigen kleur; bij Categorieën kun je de kleur wijzigen (klik op het bolletje).
- Houdbaarheid in eigen kleuren: normaal = groen, extra lang = blauw, noodrantsoen = oranje.
- Voedsel, Gear en Verbruiksartikelen zijn gegroepeerd per categorie met tussenkopjes (bij sorteren op categorie); de categoriekolom is dan weg.
- Babyproducten zijn verborgen zolang er geen baby is ingesteld (met een melding onder de lijst).
- Voortgang per groep: "12 / 48 in huis" met balk op het dashboard en bij elke groep op de boodschappenlijst.
- "Te kopen" en "Verpakkingen" tonen nu bijvoorbeeld "3 × 1 kg" of "4 stuks".
- Startscherm bij het eerste bezoek: taal, gezin en voorraaddagen. Opnieuw te openen via Instellingen.
- "Noodrantsoen energierepen" heet nu "Lang houdbare energierepen" (het zijn geen noodrantsoenblokken).

# PrepPlanner 3.0

## 3.0.1
- Teksten "Offline · lokaal opgeslagen" en "Offline · direct herberekend" weggehaald (klopt niet meer nu de app ook als website draait). Privacymelding bij Noodplanning aangepast: je gegevens blijven op dit apparaat.

Basis: Engelse PrepPlanner 2.0 (V2) en Nederlandse Noodvoorraad 1.1 (hersteld). Uiterlijk en functies zijn gelijk gebleven; de code is opnieuw opgebouwd.

## Eén app, twee talen
- Eén bestand voor NL en EN, met vlaggetjes-knop (eigen afbeeldingen, dus ook zichtbaar op Windows). De app start in de taal van het apparaat en onthoudt de keuze.
- Alle teksten staan in één vertaallijst (418 teksten × 2 talen). Bij het bouwen wordt gecontroleerd dat elke tekst in beide talen bestaat.
- De standaardproducten, categorieën, eenheden, notities, checklist en contacten hebben een NL- én een EN-naam (gekoppeld op product-ID uit beide versies). Wat je zelf typt blijft zoals je het typt. Pas je de naam van een standaardproduct aan, dan verandert alleen de taal waarin je dat doet.

## iPad / iPhone
- Oorzaak van het witte scherm gevonden en nagebootst: de productlijst stond in een apart bestand (`App Data/default-data.js`) dat Safari niet meekrijgt. Nu zit alles in één bestand.
- WhatsApp, Mail en Bestanden tonen op iOS alleen een voorvertoning zonder JavaScript. In plaats van wit zie je nu een duidelijke melding (NL + EN) met uitleg.
- Menu op iPad rechtop: alle 10 knoppen zichtbaar in twee rijen (in V2 stond er maar één in beeld). Op iPhone een veegbaar menu.
- iPhone: compacte tabellen (“Te kopen” altijd in beeld).
- Grotere aanraakvlakken, geen `<dialog>` meer (eigen venster dat ook op oudere iPads werkt), code beperkt tot ES2017 (werkt op oudere Safari).
- Afdrukken/PDF gebeurt in de pagina zelf, zonder pop-upvenster (pop-ups worden op iPad vaak geblokkeerd).
- Website-versie: offline-cache haalt bij internet altijd de nieuwste versie op (in V2 kon een iPad op een oude versie blijven hangen).

## Rekenfouten opgelost
| Onderwerp | Was | Nu |
|---|---|---|
| Voedselporties | ~3.140 kcal per referentiepersoon per dag (bij 2.250 kcal referentie): 35–40% te veel eten | Porties herschaald: normaal en extra lang houdbaar komen precies op 100% |
| Noodrantsoenen | Ontbraken in de lijst (0 kcal, 0%) | Noodrantsoenblokken: per persoon min. 1 per dag of meer volgens kcal-behoefte (zoals in Excel V15) |
| Babyvoeding | Geen poeder en geen kant-en-klare voeding op de lijst | Zuigelingenvoeding (poeder) voor normale + lang houdbare dagen; kant-en-klare flesjes voor noodrantsoendagen |
| Toiletpapier | Eerst afgerond, dan × dagen (62 rollen bij 4 pers./31 dagen) | 0,3 rol × personen (excl. baby’s) × dagen (38 rollen) |
| “Per dag”-artikelen | Groeiden niet mee met het gezin (zeep, doekjes, verband, handschoenen, FFP2, ORS, pijnstillers, waterzuiveringstabletten) | Per persoon per dag; voor 2 personen dezelfde uitkomst als vroeger |
| Gasmaskers | Gekoppeld aan het aantal auto’s | 1 per persoon (excl. baby’s); filters = maskers × (1 + extra filters) |
| Jodiumtabletten | Vast getal 4 | 1 per gezinslid (inkoopnorm, geen dosisadvies) |
| Kruisboogpijlen | 31 per dag × 31 dagen = 961 | 1 per voorraaddag |
| Drinkwater | Baby’s telden als volwassene (3 L) én kregen babywater; geen reserve | Volwassenen 3 L, baby’s bereide voeding + extra babywater; reserve-% telt mee (zoals Excel V15) |
| Huishoudwater | Baby’s dubbel geteld | Volwassenen × 3 L + baby’s × 2 L, plus reserve |
| Batterijen | Losse systeemregels; de reservebatterij-items stonden met 0 in de lijst | Reservebatterij-items rekenen zelf (apparaten × cellen × (1 + extra sets)), met verpakking en link |
| Gasverwarming | Standaard een waarschuwing zonder dat je iets fout deed | Rustige uitleg; verwarmingsgas telt mee zodra je verbruik en branduren invult |
| Water/batterijen afgevinkt | Konden niet meer worden teruggezet | Staan bovenaan bij Verbruiksartikelen en zijn daar terug te zetten |

## Overige opgeschoonde punten
- Geen dubbele dashboardkaarten meer (er stonden twee verschillende “Gear to buy”-getallen).
- Losse Nederlandse resten uit de Engelse versie verwijderd (o.a. “Voedingscontrole”, “Bekijk”, “Import mislukt”).
- Checklist-taak bewerken via een normaal formulier in plaats van vier pop-upvragen.
- Boodschappenlijst zonder geneste scrollbalken.
- Testitem “xxxxx” uit de standaardlijst verwijderd; categorie “Lang houdbare energierepen (snack, geen noodrantsoenblokken)” heet nu “Energierepen”.
- “Standaardlijst publiceren” maakt nu een nieuwe PrepPlanner.html met jouw lijst (zonder ICE, contacten, vinkjes en prullenbak), in plaats van een los databestand.

## Oude projecten
- JSON-projecten uit Noodvoorraad 1.x en PrepPlanner 1.x/2.0 openen gewoon.
- Staan oude gegevens nog in dezelfde browser, dan worden ze bij de eerste start automatisch overgenomen.
- Normen die je zelf had aangepast blijven staan; onaangeroerde standaardnormen krijgen de gecorrigeerde waarde.

## Getest (Chrome, automatisch)
- Alle 10 pagina’s in NL en EN op pc (1440 px), iPad rechtop (820 px) en iPhone (390 px): geen fouten, geen ontbrekende vertalingen.
- 47 functietests: berekeningen met handmatig nagerekende uitkomsten, bewerken/dupliceren/verplaatsen, prullenbak, Pro Gear, afvinken, filters, checklist, ICE, Excel (gecontroleerd geopend), project opslaan/openen, oud NL-project, oude browsergegevens van V2, eigen standaardlijst delen.
- Website-versie: laden, internet uit, herladen → werkt offline met bewaarde gegevens.
- Weergave als voorvertoning zonder JavaScript → duidelijke melding.

## Niet getest (kan hier niet)
- Echte iPad/iPhone met Safari (installeren op beginscherm, bestanden openen/opslaan via Bestanden).
- Firefox en Safari op de Mac.
