# De rekentaal

Een rekenblad is tekst: elke regel is een toewijzing, een tekstregel of een opdracht. De
kern (`packages/core`) rekent de regels van boven naar beneden door en toont bij elke
uitkomst `naam = formule = ingevulde waarden = resultaat`. Bestanden met de extensie `.cpd`
zijn in deze taal geschreven.

## Referentieversie

Referentieversie: **1.0** (26-11-2026, kern 2026.48.0).

Wat de rekentaal doet, ligt vast in een openbare set gevallen:
`scripts/fixtures/rekentaal-referentie/`. Elk geval is een `.cpd` met de rekentekst en een
`.json` met de verwachte uitkomst: de uitkomst als tekst (`"22.5 kN m"`), de eenheid, het
onafgeronde getal, een foutmelding, of wat er in de uitwerking staat. Versie 1.0 heeft 59
gevallen over tekst en koppen, rekenen, eenheden, invoervelden en keuzelijsten,
voorwaarden, herhalingen, functies, macro's en `#include`, matrices, opzoeken, namen,
opmaak, verwijzingen naar een ander blad, `@last`, grafieken en fouten. Bij elk geval staat
in de omschrijving de handberekening.

- **Controle:** `scripts/check-rekentaal-referentie.mjs` draait alle gevallen, bij elke
  wijziging (onderdeel van `check-alles` en dus van CI). Een ander programma dat deze
  rekentaal leest, kan dezelfde gevallen gebruiken.
- **De versie:** `referentie.json` in de map houdt de versies bij, elk met de sha256 van
  de gevallen. Verandert er een geval of komt er een bij, dan zakt de controle tot er een
  nieuwe versie in `referentie.json` staat, met dezelfde versie hierboven. Een verwachting
  wijzigen betekent dat de taal anders rekent: een nieuwe referentieversie, met in
  `wijziging` wat er anders is. `--hash` geeft de hash van de gevallen zoals ze nu zijn.
- **Wat de set vastlegt dat je misschien niet verwacht:** een uitkomst staat op vier
  significante cijfers (`666700 mm^3`), `:F2` verandert alleen de weergave, een
  variabele gaat voor een eenheid met dezelfde naam (met `m = 2` is `10 m` gelijk aan 20),
  een regel binnen `#hide` komt niet in de uitwerking, en `1/0` is `∞` en geen fout.

## Rekenen

- **Formules met eenheden:** `mm`, `kN`, `N/mm²`, `mm⁴`, … via de eenheden van mathjs.
- **Eenheden vereenvoudigen vanzelf:** `b*h` geeft direct `mm²`, zonder `to`.
- **Wiskundige opmaak:** KaTeX, met echte breuken, superscripts, subscripts en Griekse letters.
- **Lange regels breken af**, op het scherm en op papier: liefst na een `=`, anders na een `+`,
  `−` of `·` op het hoogste niveau. De vervolgregels springen in, de uitkomst blijft aan het
  eind. Een breuk of matrix breekt niet binnen zichzelf.
- **Live:** de editor is CodeMirror 6, de uitkomst volgt terwijl je typt.
- **Meerdere bladen:** dezelfde module kan er meerdere keren in, elk met eigen invoer; de
  projectgegevens gelden voor alle bladen.

## Eenheden

- **Metrisch en Amerikaans:** naast de eenheden van mathjs (`mm`, `kN`, `in`, `ft`, `lbf`,
  `kip`, `psi`, …) kent de kern `ksi`, `psf`, `ksf`, `plf`, `klf` en `pcf`. `lb` is massa;
  kracht is `lbf` of `kip`. Alle eenheden staan in `packages/core/src/eenheden.ts`.
- **Eigen eenheden:** `.naam = uitdrukking`, zoals in het `.cpd`-formaat. `.EUR = 1` maakt een
  nieuwe basiseenheid, `.kipf = 1000 lbf` een eenheid uit een andere. De eenheid geldt vanaf
  die regel tot het einde van het blad. Een naam die al een eenheid of variabele is, of een
  getal zonder eenheid anders dan 1, geeft een fout.
- **Eigen eenheden van het project:** in de projectgegevens, onder Units. Ze gelden in elk
  blad zonder `.naam =`. Een blad kan zo'n eenheid niet opnieuw maken: `.naam =` met
  dezelfde naam geeft de fout dat hij al bestaat.
- **Invoervelden (`?`):** je kunt een eenheid meetypen. `5 m` in een veld in mm wordt
  5000 mm, `3/4` geldt in de eenheid naast het veld, en een eenheid die niet past of nog
  niet af is, krijgt een rode rand en wordt niet opgeslagen. Opgeslagen wordt altijd in de
  eenheid van de bladtekst.
- **Temperatuur** rekent niet om naar een ander stelsel: in een blad is het bijna altijd
  een verschil. Voet-en-inch met breuken (5'-6 ½") komt later.
  - `20 degC to K` is 293,15 K, `68 degF to degC` is 20 °C, en `20 degC + 10 K` is 30 °C.
  - In een product geldt een temperatuur als verschil: `α_T*(30 degC - 10 degC)` met
    `α_T = 1.2e-5/K` is 2,4·10⁻⁴, met α in 1/K of in 1/degC.
  - Let op: `30 degC - 10 degC` blijft 20 °C, en `to K` maakt daar 293,15 K van, een
    absolute temperatuur. Schrijf een verschil daarom in K (`ΔT = 20 K`).
- **Toerental:** `rpm` is een frequentie, omwentelingen per minuut: `1500 rpm to Hz` is
  25 Hz. Een hoeksnelheid schrijf je als `ω = 2*pi*n to 1/s` (157,1 1/s), zonder `rad`:
  dat heeft in de rekenbibliotheek een eigen dimensie, en dan rekent `M*ω` niet meer naar
  kW (0,5 kNm · 157,1 1/s = 78,54 kW).
- **Elektrisch:** `V`, `A`, `W`, `VA`, `ohm` (met voorvoegsels: `kohm`), `C` en `kWh`, ook met
  voorvoegsels als `mA` en `kV`. Het teken Ω kan niet als eenheid: schrijf `ohm`. Pas op met
  een variabele die zo heet: een variabele gaat voor een eenheid met dezelfde naam, dus na
  `A = 300 mm^2` is `10 A` geen stroom meer.
- **Nul:** `0 kN` blijft een kracht en rekent overal mee (`0 kN to N`, `0 kN/(2 m)`); een
  deling door nul geeft ∞ en `0/0` geeft NaN, geen fout.
- **Controle:** `scripts/check-eenheden-randgevallen.mjs` (nul, temperatuur, toerental,
  elektrisch, met de handberekeningen bovenin).
- **Eenhedenstelsel:** `evaluate(nodes, waarden, scope, { stelsel })` toont elke waarde in de
  eenheid van zijn grootheid (`STELSELS` in `eenheidstelsel.ts`: SI (mm), SI (m) en US
  customary). Alleen de weergave verandert: `result`, `unit` en `waarde` blijven in de
  eenheid van het blad, de omgerekende vorm staat in `inStelsel`. Zie
  [het ontwerp](superpowers/specs/2026-11-06-eenheden-design.md).

## Waarden uit een ander blad

- **Het kenmerk:** elk blad in een project heeft een kort, vast kenmerk, een nummer dat
  de app geeft bij het toevoegen. Het staat in de projectboom naast de naam (`#2`) en
  verandert niet als je bladen verplaatst of verwijdert.
- **Verwijzen:** `#2.R_paal` in een formule neemt de waarde `R_paal` uit blad 2 over, met
  zijn eenheid: `V_Ed = 1.1*#2.R_paal`. Een naam met een komma-index mag ook
  (`#2.V_b,0`). In beeld en op papier staat de verwijzing als `#2.R_paal`.
- **In een invoerveld:** typ `#2.R_paal` in plaats van een getal. Het veld rekent de
  waarde om naar zijn eigen eenheid; past die niet, of bestaat blad 2 of de naam daarin
  niet, dan rekent het veld met zijn standaardwaarde en staat er een melding onder.
- **Doorrekenen:** de app rekent het blad waarnaar verwezen wordt eerst door, met zijn
  eigen invoer, ook via via (blad 3 vraagt iets van 2, en 2 van 1). Verandert de invoer
  van blad 2, dan rekent het blad dat ernaar verwijst vanzelf opnieuw. Een kring (1 vraagt
  iets van 2, en 2 van 1) rekent niet rond en geeft een foutmelding.
- **In gewone tekst:** in een Markdown-blad en in een rapporttekst schrijf je dezelfde
  verwijzing tussen accolades: `{#2.R_paal}`. Er komt de waarde met eenheid te staan,
  zoals de uitwerking van dat blad hem toont (`450 kN`); `{#2.M:1}` geeft één decimaal.
  In Markdown blijft een verwijzing tussen backticks of in een codeblok staan als
  voorbeeld. Levert de verwijzing niets op (onbekend blad of naam, een fout in het blad),
  dan blijft ze letterlijk staan, zodat een tikfout opvalt; `sheet_read` noemt per
  verwijzing de waarde en de reden (`references[].error`).
- **Waar:** de kern zet `#2.R_paal` bij het inlezen om in de naam `ref__2__R_paal`
  (`packages/core/src/verwijzing.ts`); de app zet de waarde onder die naam in de scope
  (`packages/desktop/src/rekenen/verwijzingen.ts`). Een losse module verwijst nooit naar
  een ander blad: dat doet de constructeur in zijn eigen project.
- **Een cel uit een spreadsheet-blad:** typ in een invoerveld `#3.Blad1!B4`: blad 3,
  werkblad Blad1, cel B4. Een werkblad met een spatie of leesteken staat tussen enkele
  aanhalingstekens, zoals in een spreadsheet: `#3.'Lasten vloer'!B4`. Het invoerscherm
  heeft naast elk veld een knop om het blad, het werkblad en de cel te kiezen; daar staan
  ook de bron, de waarde waarmee gerekend is en *Koppeling verwijderen* (het veld houdt
  dan het laatste getal uit de cel). Alleen in een invoerveld, niet in een formule, en
  alleen van de spreadsheet naar het rekenblad.
- **Eenheid van de cel:** zet de eenheid van het getal in de cel achter de verwijzing:
  `#3.Blad1!B4 kN`. Het veld rekent het dan om naar zijn eigen eenheid (12,5 kN in een
  veld in N wordt 12 500 N). Zonder eenheid achter de verwijzing krijgt het getal de
  eenheid van het veld, en in een veld zonder eenheid blijft het een kaal getal. Past de
  eenheid niet (12,5 m in een veld in kN), of staat er een eenheid bij een veld zonder,
  dan is dat een fout: er wordt nooit stil omgerekend.
- **Wat er uit de cel komt:** een getal, of de uitkomst van een formule zoals de
  spreadsheet die bij het bewaren in de werkmap zette. Een lege cel, tekst, een ja/nee-
  waarde, een formulefout (`#DIV/0!`), een formule zonder uitkomst (uit een bestand van
  elders: open het spreadsheet-blad één keer), een werkblad dat er niet is of een blad dat
  er niet (meer) is of geen spreadsheet is, geeft een melding onder het veld, op het blad
  en in het rapport. Anders dan bij `#2.R_paal` rekent het veld dan niet met zijn
  standaardwaarde: het staat niet in de scope, wat ervan afhangt rekent niet, en het blad
  krijgt geen UC en geen oordeel.
- **Verandert de cel:** het blad rekent opnieuw; de waarde van de cel hoort bij de
  doorrekening zoals de invoer. Een cel die nog openstaat in de spreadsheet gaat eerst
  naar het project zodra je het blad verlaat, opslaat of de kiezer opent. Het kenmerk van
  het blad (`#3`) blijft bij een nieuwe naam van het blad. De editor kan een werkblad niet
  hernoemen; een andere werkmap inlezen vraagt eerst bevestiging als er velden aan het blad
  hangen, en een werkblad dat daarna ontbreekt geeft de melding hierboven.
- **Waar:** de kern leest de verwijzing (`leesCelVerwijzing` in
  `packages/core/src/verwijzing.ts`) en maakt het veld (`celInvoer` in `evaluator.ts`); de app
  leest de cel uit de XLSX (`packages/desktop/src/rekenen/spreadsheetCellen.ts`) en zet de
  waarde of de fout onder `celNaam` in de scope (`verwijzingen.ts`). Controle:
  `scripts/check-spreadsheet-invoer.mjs`.

## Plaat op palen

Dit is de eigen kern van CalcSheet, alleen nog als terugval en ter vergelijking. Een
plaat van verschillende dikten, met veren, lijnsteunen en combinaties, rekent het blok
`@fem` hieronder door Open FEM Studio.

- **Model:** een vlakke plaat op verende palen in een regelmatig raster, `n_x × n_y` velden van
  `L_x × L_y`, met een paal op elk snijpunt; de rand van het model is vrij. De plaat rekent met
  driehoekige DKT-elementen (Batoz, Bathe & Ho, 1980), de veer van een paal is verdeeld over
  de knopen binnen de paalkop. Elk veld heeft een eigen belasting, dus volle belasting en
  schaakbord zijn dezelfde som (`packages/core/src/plaat.ts`).
- **Invoer:** `geo = [L_x; L_y; n_x; n_y; t; E; ν; k; d_kop; n_el]` (een maat met eenheid wordt
  omgerekend; kaal in m, kN/m² en kN/m) en `last`, een matrix met per veld de belasting in
  kN/m², een rij per veld in y (de onderste eerst).
- **Functies:** `plaat_palen(geo; last)` geeft [m<sub>x,veld</sub>; m<sub>y,veld</sub>; m<sub>x,steun</sub>; m<sub>y,steun</sub>;
  m<sub>x,ks</sub>; m<sub>y,ks</sub>; w<sub>max</sub>; R<sub>max</sub>; R<sub>midden</sub>] in kNm/m, mm en kN, met de
  momenten uit de binnenste velden en m<sub>ks</sub> gemiddeld over de kolomstrook;
  `plaat_R` de reactie per paal, `plaat_w(geo; last; x; y)` de doorbuiging op een punt en
  `plaat_svg(geo; last; grootheid; x0; y0; schaal)` een kleurenbeeld (1 = w, 2 = m<sub>x</sub>,
  3 = m<sub>y</sub>) om in een `<svg>` te zetten.
- **Controle:** `scripts/check-plaat.mjs` (Navier, evenwicht, symmetrie en een binnenveld).

## Syntax

- `"Title`, `'tekst`, `// commentaar`
- `#if … #else if … #else … #end if`, `#hide / #show / #pre / #post`
- `and(…)`, `or(…)` en `xor(…)` met twee of meer delen, gelijk aan `And(…)`, `Or(…)` en `Xor(…)`:
  `#if and(a ≡ 1; b ≡ 2; c ≠ 4)` is onwaar zodra één deel onwaar is, op welke plaats ook
- `#repeat n … #end repeat` en `#for var = lo : hi … #loop`, ook genest
- `#while voorwaarde … #loop`; met `max=N` aan het eind begrensd. `#iterate x tol=… max=… … #loop`
  herhaalt tot |x_k − x_(k−1)| ≤ tol (in SI; standaard `tol=1e-9`, `max=100`). Een begrensde lus die
  zijn grens haalt zonder klaar te zijn, geeft een foutregel `NOT_CONVERGED` (via MCP met rondes en residu)
- `#def name(p1; p2; …) … #end def` voor macro's, `#def Name$ = literal` voor constanten
- `#include bestand.cpd` voegt een ander rekentaalbestand in: een ingebouwd bestand of een
  bestand op schijf (zie hieronder)
- `$Plot{ … @ x = lo : hi }` voor grafieken in het blad
- Komma's in een index (`V_b,0`, `n_Int,support,points`), `$`-verwijzingen, matrix `[a;b|c;d]`
- Opmaak (`:F2`), namen met punt of procent (`Cs.Cd`, `F_0.9G50%TotalWeight`). Een procent
  hoort bij de naam: `F_1%50` en `F_1_50` zijn twee variabelen, en in de uitwerking staat
  F<sub>1%50</sub>. Een komma of punt in een naam wordt wél een liggend streepje
  (`V_b,0` is `V_b_0`, `Cs.Cd` is `Cs_Cd`). Een procent zonder letter of cijfer direct
  erna blijft een operator: `50%` is 0,5 en `n % 5` is de rest na delen. Ook een waarde
  uit een ander blad mag een procent hebben: `#1.F_1%50`. (In de scope staat het procent
  als de letter `ǂ`, zie `packages/core/src/naam.ts`; typ die niet zelf.)
- `take`, `hlookup`, `hlookup_ge`, `hlookup_le`, `vlookup`, `get`, ook op matrices
- `@select var "Label" … @end` voor een keuzelijst, bijvoorbeeld een materiaal
- `@bron #4 p. 57 "NEN-EN 1995-1-1, 6.1.7"` voor een verwijzing naar een pagina in een eigen PDF

## Een normartikel in een eigen PDF: `@bron`

Een regel koppelt een normartikel aan de pagina in een PDF van de gebruiker:

```text
@bron #4 p. 57 "NEN-EN 1995-1-1, 6.1.7(2)"
@bron "D:\Normen\NEN-EN 1993-1-1.pdf" p. 41 "NEN-EN 1993-1-1, 6.2.5"
@bron https://voorbeeld.nl/norm.pdf p. 3 "Norm"
```

- **Het doel:** het kenmerk van een PDF-blad in het project (`#4`), een pad op schijf of een
  adres (http of https). Een pad met spaties staat tussen dubbele aanhalingstekens. Daarna
  de pagina (`p. 57`, `p.57`, `pagina 57`, `page 57`) en tussen aanhalingstekens de norm en
  het artikel. Pagina en omschrijving mogen weg. Alleen nummers en een eigen omschrijving:
  geen normtekst in het blad.
- **Op het scherm** staat *Bron:* met de omschrijving als link, en erachter het PDF-blad met
  zijn naam (of de bestandsnaam) en de pagina. Een klik op een PDF-blad opent dat blad op
  die pagina; een adres opent in de browser met `#page=`; een pad op schijf opent in de
  app in een venster op die pagina (alleen een `.pdf`, en alleen in de app op de computer:
  de browser kan geen pad lezen). Een blad dat er niet is of geen PDF is, geeft een melding.
- **Op papier** staat dezelfde regel als bronvermelding, zonder link:
  *Bron: NEN-EN 1995-1-1, 6.1.7(2) (blad #4 Normtekst hout, p. 57)*.
- **Rekenen** verandert er niet door; binnen `#hide` staat de regel er niet. Het pad of adres
  blijft letterlijk (de kern leest er geen namen of verwijzingen in).
- **Samenhang met de normbestanden:** het tabblad *Normbestanden* bewaart PDF's alleen op
  deze computer; een PDF-blad gaat mee in het projectbestand. Voor een verwijzing die bij
  een collega ook werkt: een PDF-blad (let op het auteursrecht van de norm), of een pad op
  een gedeelde schijf.
- **Waar:** `packages/core/src/bronBlok.ts` (lezen en de html), in de app
  `components/calc/bronnen.ts` (invullen en openen) en `BronVenster.tsx`. Controle:
  `scripts/check-bronnen.mjs`.

## Keuzes uit de nationale bijlage: `//@nb`

Een blad merkt een waarde die uit de nationale bijlage komt met een commentaarregel:

```text
γ_M0 = 1.0
//@nb γ_M0 6.1(1)
```

- **De regel:** `//@nb naam artikel`, op een eigen regel, meestal direct onder de toekenning.
  Voor de rekentaal is het commentaar (zoals `//@eenheid` van het canvas-blad): het rekenen
  verandert er niet door. Schrijf in het artikel alleen nummers (`6.1(1)`, `NB.2 – A1.1`),
  geen normtekst.
- **De waarde** is de laatste uitkomst van die naam, ook als hij verborgen staat (`#hide`).
  Een merkteken in een tak van `#if` die niet geldt, of bij een naam die het blad niet
  uitrekent, telt niet mee: zo merkt de ligger γ_M0 en γ_M1 voor staal, en staan ze bij hout
  niet in de tabel. Een verkeerd gespelde naam verdwijnt daardoor ook uit de tabel.
- **Uit de projectgegevens** komen erbij: `K_FI`, `windgebied` en `terreincategorie`, als de
  rekentekst ze noemt (niet in commentaar).
- **In beeld:** onder de uitwerking een tabel *Gekozen waarden uit de nationale bijlage*
  (symbool, waarde, artikel), met daarboven de nationale bijlage die de projectgegevens voor
  de normen van het blad vastleggen ([projectmodel.md](projectmodel.md#normen-en-nationale-bijlagen)).
  Op papier staat de tabel onder het blad, alleen bij een blad met een merkteken: een blad
  zonder blijft op papier gelijk.
- **In de modules:** de ligger merkt γ_M0 en γ_M1 (staal), de balklaag ψ_0 en ψ_2.
- **Samenhang met de landenkeuze (pull request #30):** #30 zegt per blad of het op een andere
  norm of bijlage rust dan het land van het project. Deze tabel laat zien wélke waarden uit
  een bijlage komen; met #30 erbij is dat het lijstje dat in een ander land opnieuw moet
  worden bekeken.
- **Waar:** `components/calc/nbKeuzes.ts` (lezen, ook in de rekenworker) en `NbKeuzesTabel`
  in `components/calc/BladNormen.tsx`. Controle: `scripts/check-nb-keuzes.mjs`.

## `#include` van een bestand op schijf

Vaste waarden en macro's in een eigen `.cpd`-bestand, voor meerdere bladen:

```text
project/
├── main.ifcx
└── lib/
    ├── constants.cpd
    └── more.cpd
```

```text
#include lib/constants.cpd
my_pi
```

- **Pad:** een relatief pad geldt vanaf de map van het projectbestand; in een ingevoegd
  bestand vanaf de map van dat bestand (`#include more.cpd` in `lib/constants.cpd` leest
  `lib/more.cpd`). Een absoluut pad (`C:\data\x.cpd`, `/home/…/x.cpd`) geldt zoals het er
  staat. De ingebouwde bestanden van de app gaan voor.
- **Genest** mag; elk bestand komt één keer in het blad. Een kring (a voegt b in, b voegt a
  in) wordt herkend: de tweede keer komt er een melding in plaats van het bestand.
- **Opslaan:** de `#include` blijft een verwijzing; het bestand op schijf is de bron. Het
  project bewaart van elk ingevoegd bestand wel een kopie van de laatst gelezen tekst
  (`ocss::blad::includes`, [projectmodel.md](projectmodel.md)). Zo opent en rekent het
  project ook zonder het bestand.
- **Bijwerken:** de desktop-app leest de bestanden bij openen, bij focus van het venster,
  vóór afdrukken en elke twee seconden (dezelfde wachter als de gekoppelde bestanden).
- **Meldingen**, op het scherm en op papier, in de taal van de uitvoer:
  - een bestand dat niet bestaat en geen kopie heeft: een rode regel met het gevraagde pad
    en waar gezocht is;
  - een kring: een rode regel met de keten;
  - het bestand is weg, het blad staat in de webversie (die leest niets van schijf) of het
    project is nog niet opgeslagen: met een kopie rekent het blad daarmee en zegt een gele
    regel van wanneer de kopie is; zonder kopie een rode regel met wat te doen.
- **Code:** `packages/core/src/include.ts` (sleutels, invoegen, meldingen),
  `packages/desktop/src/store/includes.ts` (lezen en kopieën) en
  `packages/desktop/src/components/calc/includeBestanden.ts` (de wachter in de app).
  Controle: `scripts/check-include.mjs`.

## Tekeningen in het blad

- **SVG met waarden uit het blad:** `'<line x1="'a'" y1="'b'"/>`
- **`@svg … @end`:** handgeschreven SVG
- **`@img(file.svg)`:** een SVG-bestand komt in het blad, via dezelfde weg als `#include`
- **`@img(file.png|jpg|…)`:** een afbeelding
- **`@iframe https://… hoogte=120mm`:** een externe pagina, laadt pas na bevestiging, in een
  sandbox
- **`@js hoogte=90mm titel="…" bibliotheek=three … @end`:** JavaScript met de waarden van het
  blad als `calc`, pas na bevestiging, afgeschermd en zonder netwerk. Een draaibaar model kan
  met `calc.wereld3d()`, een knop met `addEventListener` (geen `onclick=`)

## Een lijnlast of puntlast uit belastingen: `@last`

Een blad rekent de last op een ligger of kolom uit door belastingen te vermenigvuldigen
met een belastingbreedte, oppervlak of lengte en ze op te tellen, gescheiden in blijvend
(G) en veranderlijk (Q). De belastingen uit hoofdstuk 5 van het rapport bestaan in elk
blad onder hun symbool (`g_v3 = 7.75 kN/m^2`); een regel mag ook een eigen uitdrukking
zijn.

```text
@last q_L1 "Ligger L1, as 2" lijn
  g_v3; 3.6 m
  g_w1; 1
  Q: q_k1; 3.6 m; "vloer, categorie A"
  25 kN/m^3*0.3 m*0.5 m
@end
q_Ed = 1.2*q_L1,G + 1.5*q_L1,Q
```

- **De kop:** `@last symbool "naam" lijn` of `… punt`. De naam en de soort mogen weg;
  zonder soort is het een lijnlast. `lijn` geeft een kracht per lengte (kN/m), `punt` een
  kracht (kN).
- **Een regel:** `[G:|Q:] bron; factor; …; "omschrijving"`. De bron en elke factor zijn
  uitdrukkingen met eenheden; hun product is de bijdrage van de regel. Zonder voorvoegsel
  is een regel blijvend, met `Q:` veranderlijk. Een laatste deel tussen aanhalingstekens
  is de omschrijving. Zonder omschrijving staat bij een belasting uit het project haar
  naam uit hoofdstuk 5 (`EvalOpties.project.namen`). Lege regels en regels met `//` tellen
  niet; `#if` en `#for` werken in dit blok niet. Een waarde uit een ander blad mag:
  `#2.R_A; 1`.
- **De uitkomst:** `q_L1` is de som, `q_L1,G` het blijvende en `q_L1,Q` het veranderlijke
  deel. Een symbool zonder liggend streepje krijgt `_G` en `_Q` (`Gk_G`, `Gk_Q`). Beide
  delen bestaan altijd, ook als ze 0 zijn.
- **Controle:** het product van elke regel moet een kracht per lengte zijn (lijn) of een
  kracht (punt). Klopt dat niet, is een naam onbekend of rekent een regel niet, dan staat
  het blok als NIET GEREKEND met het regelnummer en de reden, en bestaan de uitkomsten
  niet.
- **Op het blad:** een tabel met een raster en een gekleurde kop. In de kop staat het
  symbool, daarna de kolommen b, l, p_rep, G en Q. Per regel: de omschrijving, de eerste
  maat (b), de tweede (l; bij een lijnlast zonder tweede maat een 1), de belasting (p_rep)
  en de bijdrage in de kolom G of Q. Een kolom zet zijn eenheid in de kop als elke cel
  dezelfde heeft; anders staat de eenheid bij de cel. Een regel zonder omschrijving die
  geen belasting uit het project is, heeft een witte cel. Getallen in een kolom staan met
  hun decimaalteken onder elkaar. Onder de tabel staat de som: Σ, G, Q
  en de eenheid. De tabel staat ook op papier en in het eenhedenstelsel.
- **Waar:** `packages/core/src/lastBlok.ts`; `leesLastBlok` en `schrijfLastBlok` lezen en
  schrijven het blok als structuur, zonder te rekenen. De controle:
  `scripts/check-last-blok.mjs`.

## Een plaatmodel: `@fem`

Een blad bouwt een plaatmodel op en laat het door Open FEM Studio rekenen
(`solve_open_fem_3d`): platen van verschillende dikte die tegen elkaar liggen, veren,
lijnsteunen, belastinggevallen en combinaties. Daarna rekent het blad verder met de
uitersten per combinatie, de veerreacties en de waarde op een punt of over een strook.
Alles staat in [fem-model.md](fem-model.md); in het kort:

```text
@fem vloer
  materiaal 33 GPa; 0.2
  maas 0.5 m
  plaat 0; 0; 10 m; 10 m; 250 mm
  plaat 4.5 m; 4.5 m; 1 m; 1 m; 450 mm
  veren 0; 0; 3; 3; 5 m; 5 m; 200 MN/m; 400 mm
  geval G
    eigengewicht 25 kN/m^3
  geval Q
    vlaklast 5 kN/m^2; 0; 0; 5 m; 10 m
  combinatie UGT = 1.2*G + 1.5*Q
  beeld UGT mx
@end
m_Ed = vloer.UGT.mx_max
m_ks = -fem_strook(vloer; "UGT"; "mx"; 5 m; 3.75 m; 5 m; 6.25 m)
```

Het antwoord wordt opgezocht en vastgelegd zoals bij `@toets` hieronder; zonder antwoord
staat het blok als NIET GEREKEND, nooit met een uitkomst.

## Een staafwerk: `@fem` met staven

Hetzelfde blok rekent een staafwerk, vlak (x en z) of ruimtelijk: een ligger, een
portaal, een kap. Het blad schrijft de doorsneden, de knopen en staven met hun
scharnieren, de opleggingen en de lasten; Open FEM Studio rekent alle gevallen in één
aanroep (`solve_open_fem_3d_batch`) en het blad rekent verder met N, V, M, de doorbuiging,
de reacties en de knikfactor. Alles staat in
[fem-model.md](fem-model.md#een-staafwerk-staven-in-fem). Een ligger kan in vijf regels:
een profiel (`doorsnede HEA200`, staal), twee knopen, een staaf, twee steunen en een
lijnlast, zonder geval; het blok tekent dan zelf de lasten, M, V en de doorbuiging, en
`ligger.s1.M_max` is het grootste moment. De woorden mogen ook in het Engels (`node`,
`beam`, `support`, `pin`, `roller`, `lineload`). Een groter voorbeeld:

```text
@fem kap
  materiaal 11000 N/mm^2; 690 N/mm^2
  rechthoek spoor: 59 mm; 156 mm
  knoop A: 0; 0
  knoop B: L; 0
  knoop nok: L/2; h_nok
  staaf spoor_l: A; nok; spoor; scharnier eind
  staaf spoor_r: nok; B; spoor
  steun A; scharnier
  steun B; scharnier
  geval G
    eigengewicht 4.2 kN/m^3
  geval S
    lijnlast spoor_l; q_s; projectie
    lijnlast spoor_r; q_s; projectie
  combinatie UGT = 1.2*G + 1.5*S
  beeld UGT M
@end
M_Ed = kap.UGT.spoor_l.M_max
H = kap.UGT.A.Rx
V_2 = fem_staaf(kap; "UGT"; "spoor_l"; "V"; 2 m)
```

- Een staaf loopt door over een knoop op zijn as: een hanenbalk hangt zo aan een spoor.
- Een lijnlast gaat omlaag (`z`), langs `x`, loodrecht op de staaf (`lokaal`) of per meter
  grondvlak (`projectie`, voor sneeuw); een puntlast staat op een knoop of op een staaf.
- `analyse tweede-orde` rekent elke combinatie apart; `knikvormen n` geeft
  `kap.UGT.alpha_cr`.
- `fem_krachten(kap; "spoor_l"; "UGT")` geeft de snedekrachten van een staaf als
  `forces_envelope` voor een `@toets`-blok, bijvoorbeeld de houttoets
  `check_timber_beams`.

## Een rekentool met geneste invoer: `@kern`

Een rekentool van Open FEM Studio waarvan de uitkomst uit getallen bestaat, zoals de
rekenkernen van `solve_native_fem` (het drielagenmodel voor de wapening van een plaat, de
scheurwijdte volgens NEN-EN 1992-1-1 7.3.4). Elke regel is `pad = uitdrukking`; een pad
met punten bouwt de geneste invoer op. Daarna rekent het blad verder met de getallen uit
het antwoord. Alles staat in [fem-kernen.md](fem-kernen.md); in het kort:

```text
@kern drie = solve_native_fem
  inputs.kind = "threeLayer"
  inputs.input.forces = {nx: 0, ny: 0, nxy: 0, mx: m_x/(1 kN), my: 0, mxy: 0, vx: 0, vy: 0}
  inputs.input.thicknessMm = h
  inputs.input.topSkinMm = 2*a_b
  inputs.input.bottomSkinMm = 2*a_o
  inputs.input.topReinforcement = {asX: 524, asY: 524}
  inputs.input.bottomReinforcement = {asX: 754, asY: 754}
  inputs.input.fcdMpa = f_cd
  inputs.input.fydMpa = f_yd
  inputs.input.nuPrime = 0.88
  inputs.input.compressionModel = "ec2AnnexF"
@end
A_sx = drie.result.bottom.requiredAsXmm2PerM*mm^2
```

- Eenheden volgen het einde van de naam van het veld (`thicknessMm`, `fcdMpa`,
  `length_m`); een veld zonder eenheid in zijn naam krijgt een getal.
- Met `per k = 1 : n` doet het blok een reeks aanroepen, en is elke uitkomst een vector
  met een waarde per aanroep. Een k zonder velden wordt overgeslagen.
- `lijst[k].veld = …` met `#for … #loop` bouwt een lijst van objecten op.
- Het blok geeft geen oordeel en rekent niets zelf. Het antwoord wordt opgezocht en
  vastgelegd zoals bij `@toets`; zonder antwoord staat het blok als NIET GEREKEND en
  bestaan de uitkomsten niet.

## Normtoetsen: `@toets`

Een normtoets komt uit één bron: Open FEM Studio, dat headless in CalcSheet zit. Een
blad schrijft de toets niet zelf, maar laat hem doen:

```text
@toets kolom = check_steel_beam
  beam_id = 1
  profile_name = "HEA200"
  steel_grade = "S235"
  length_m = h
  forces_envelope = [1; 0; N_Ed; 0; V_Ed; 0; M_Ed; 0 | 1; h; N_Ed; 0; V_Ed; 0; M_Ed; 0]
  lateral_bracing = {top_flange_positions: [0; 1], bottom_flange_positions: [0; 1]}
  deflection_limit_class = "Roof"
  deflection_limit_numerator = 250
  deflection_actual_max_mm = w_max
  is_cantilever = false
  consequence_class = "CC2"
@end
UC_max = kolom.uc_max
```

- **De velden.** Na `@toets` komen de naam van de uitkomst en een tool van FEM Studio. Elke
  rekentool uit `tools/list` van de server mag, ook een die er later bij komt
  (`check_*`, `concrete_*`, `compute_*`, `list_*`, `solve_*`, `validate_fem_model`, …). Niet:
  de tools die de app van FEM Studio sturen of het project en het model in die app
  bijhouden (`gui_*`, `app_*`, `project_*`, `model3d_*`, `extensions_*`), en de tools die
  bestanden lezen of schrijven (`load_*`, `generate_*`, de IFC-import en -export). De
  lijst staat als `TOETS_UITGESLOTEN` in `toetsBlok.ts`, en gelijk in de Rust-kant. Elke regel is
  `veld = uitdrukking`, met de veldnamen uit het schema van die tool. Een uitdrukking
  rekent met het blad: invoer, projectgegevens en `#id`-verwijzingen. Tekst staat tussen
  dubbele aanhalingstekens, ja en nee zijn `true` en `false`, en een object schrijf je als
  `{naam: waarde, …}`.
- **Eenheden.** Die volgen het einde van de veldnaam: `_m`, `_mm`, `_mm2`, `_mm4`, `_mm6`,
  `_kn`, `_knm`, `_mpa`, `_n_per_mm`, `_kn_per_m`. `length_m = 6000 mm` gaat als 6.
  - Een getal zonder eenheid gaat zoals het is.
  - Een grootheid in een veld zonder eenheid in de naam is een fout op die regel.
  - `forces_envelope` mag een matrix zijn, met per rij één station: combinatie, x (mm),
    N, V_y, V_z (kN), M_t, M_y, M_z (kNm). Ook in een staaf van een lijst
    (`inputs = [{…, forces_envelope: …}]`, zoals `check_timber_beams` die neemt), en
    `fem_krachten` geeft die matrix uit een staafwerk.
- **Een veld over meer regels.** Een veld loopt door op de volgende regels zolang er een
  haak openstaat, met commentaar (`//`) ertussen. Zo staat een staaf van `inputs` met één
  veld per regel in het blok; zie het voorbeeld van de houttoets in
  [fem-model.md](fem-model.md#de-houttoets-check_timber_beams).
- **De uitkomst.** Na het blok gelden de volgende variabelen. Een punt in een naam is in
  de rekentaal een liggend streepje, dus `kolom.uc_max` is `kolom_uc_max`.
  - `kolom.uc_max`: de hoogste UC.
  - `kolom.voldoet`: 1 of 0.
  - `kolom.status`: `Ok`, `NotOk` of `NotApplicable` (niet volledig getoetst).
  - Per toets `kolom.uc_6_3_2_ltb`: de punten in het id worden liggende streepjes.
  - Bij een model `kolom.uc_staaf`: een vector met een UC per staaf.
- **Op het blad.** Het blok staat als tabel: per toets het artikel, de titel, de UC en het
  oordeel, met de maatgevende rij vet. Een toets die niet van toepassing is, staat grijs.
  De afleiding (formule, waarden, toelichting) staat alleen op het scherm.
- **Rekenen in rondes.** De werkruimte stuurt het verzoek naar FEM Studio en rekent het
  blad opnieuw zodra het antwoord er is. Wat van het blok afhangt, is tot dan onbekend.
- **Niet getoetst.** Het rapportpaneel, de API en de export vragen zelf niets aan FEM
  Studio. Een blok zonder antwoord staat daar als NIET GETOETST, nooit als "voldoet". Zo
  staat het ook als FEM Studio een fout gaf, bijvoorbeeld een profiel dat het niet kent.
- **Vóór het afdrukken** toetst de app eerst de blokken die nog geen antwoord hebben, en
  wacht daarop (hoogstens twee minuten). Een blok dat dan nog geen antwoord heeft, staat
  als NIET GETOETST op papier.
- **Hetzelfde antwoord.** Het antwoord hoort bij de invoer op het blad, niet bij de eenheid
  waarin die getypt is: `h = 6 m` en `h = 6000 mm` vinden hetzelfde antwoord.
- **Vastgelegd bij het blad.** Elk antwoord gaat mee in het projectbestand, bij het blad
  (`ocss::blad::toetsing`): het verzoek, het antwoord, de datum en waarmee getoetst is (de
  versie en de sha256 van de server, en een hash van het schema van de tool). Bij het
  openen rekent het blad met die antwoorden, en gaat er niets naar FEM Studio zolang de
  invoer gelijk blijft. Een opgeleverd blad toont zo zijn uitkomst ook op een computer
  zonder FEM Studio.
  - Verandert de invoer, dan gaat er een nieuw verzoek uit. Een antwoord dat het blad
    niet meer gebruikt, valt bij het opslaan weg.
  - Een fout wordt niet vastgelegd: na opnieuw openen mag het weer.
  - Twee bladen met dezelfde invoer delen hun antwoord.
- **Opnieuw toetsen.** Is een antwoord gemaakt met een andere versie van FEM Studio, of
  met een ander schema van de tool, dan blijft het gelden. Op het scherm staat dan wel
  "Getoetst met versie 2026.44.2; deze CalcSheet heeft FEM Studio 2026.46.1." en de knop
  **Opnieuw toetsen**. Die knop staat ook bij een blok met een fout. Opnieuw toetsen
  gebeurt nooit vanzelf. Lukt het niet, dan blijft het oude antwoord staan, met de fout
  erbij.
- **Op papier** staat de versie van FEM Studio één keer bij het eerste blok, als alle
  blokken van het blad dezelfde versie hebben, en anders bij elk blok. De datum staat
  alleen op het scherm.

## Voorbeeld

```text
"Voorbeeldproject

#include svg_drawing.cpd

# 1. Invoer
b = 300 mm
h = 500 mm
N_Ed = ?*(kN)
fck = 30 N/mm^2

# 2. Geometrie
A = b*h          // mm² — automatisch
W_y = b*h^2/6    // mm³

# 3. Toetsing
sigma = N_Ed/A to N/mm^2

#if sigma ≤ fck/1.5
    'Voldoet ✓
#else
    'Voldoet NIET ✗
#end if

# 4. Detail-tekening
@img(detail-D1.svg)

# 5. Belasting-diagram
$Plot{f(x) @ x = 0 : L}
```
