# MCP-server: de app bedienen met een AI-assistent

De desktop-app heeft een ingebouwde MCP-server (Model Context Protocol). Een
AI-assistent, bijvoorbeeld Claude Code, kan daarmee met het open project
werken: alles wat de gebruiker in de app kan, van project openen en opslaan tot
bladen toevoegen, invoer zetten, doorrekenen, exporteren en afdrukken. Op
dezelfde brug draait een REST-API met precies dezelfde functies: zie
[api.md](api.md).

## Aanzetten en vinden

De server staat **standaard aan** en start vanzelf met de app. Alles staat in
**Instellingen › API en AI-assistent**:

| Instelling | Standaard | Toelichting |
|---|---|---|
| Server aan (MCP en REST-API) | aan | Uit = de app luistert op geen enkele poort. |
| Poort | **3879** | Vaste, hoge poort (Open Planner Studio gebruikt 3877). Na een wijziging de client opnieuw instellen. |
| Adres | `http://127.0.0.1:3879/mcp` | Alleen op deze computer bereikbaar. |
| Token | bij de eerste start gemaakt | 64 hextekens. Tonen, kopiëren en "Nieuw token" (verbreekt bestaande koppelingen). |
| Alleen lezen | uit | Lezen en doorrekenen mag; project, instellingen en bestanden wijzigen niet. |
| Pauzeren | uit | Tijdelijk (tot de app sluit): elke tool geeft een melding in plaats van een antwoord. |
| REST-API | — | Basisadres `http://127.0.0.1:3879/api/v1`, OpenAPI en een curl-voorbeeld om te kopiëren. |

De tab werkt direct, buiten Opslaan en Annuleren om. De statusbalk toont de
toestand klein rechtsonder: `MCP: live`, `uit`, `poort bezet`, `fout`, met
"gepauzeerd" of "alleen lezen" erachter als dat zo staat. In een gewone
browser (`npm run dev` zonder Tauri) bestaat de server niet; de app toont dan
"alleen desktop".

De instellingen staan in `preferences.json` in de app-gegevensmap
(`%APPDATA%\studio.openstructuralcalculation.app\` op Windows) onder
`mcpAan`, `mcpPoort`, `mcpToken` en `mcpAlleenLezen`.

Een dev-build (`npm run build:dev-exe`, `src-tauri/tauri.dev.conf.json`) heeft de
identifier `studio.openstructuralcalculation.dev`. Hij leest en schrijft daardoor
zijn eigen `preferences.json` (`%APPDATA%\studio.openstructuralcalculation.dev\`),
met een eigen token, en luistert standaard op poort 3880. Zo draait hij naast de
geïnstalleerde app, die op 3879 blijft.

## Verbinden

Op de tab staan beide regels kant-en-klaar, met het juiste token en de juiste
poort, en een knop Kopiëren.

**Claude Code** (de header moet achteraan: `--header` neemt meerdere waarden):

```
claude mcp add --transport http --scope user open-calcsheet-studio http://127.0.0.1:3879/mcp --header "Authorization: Bearer <token>"
```

**JSON** voor clients die een `mcpServers`-blok lezen:

```json
{
  "mcpServers": {
    "open-calcsheet-studio": {
      "type": "http",
      "url": "http://127.0.0.1:3879/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

De app moet draaien om bereikbaar te zijn. Het token staat in deze regels in
leesbare tekst: deel ze niet.

## Tools

60 tools; beschrijvingen en veldnamen zijn Engels (de client vertaalt zelf).
De volledige lijst met argumenten en de bijbehorende REST-routes staat in
[api.md](api.md#routes). In het kort:

| Onderwerp | Tools |
|---|---|
| App | `app_info` |
| Project | `project_get`, `project_new`, `project_open`, `project_save`, `project_save_as`, `recent_files`, `project_set_name`, `project_set_data`, `project_set_visibility`, `session_new`, `session_close` |
| Rapport | `report_get`, `report_set` |
| Geschiedenis | `undo`, `redo` |
| Modules | `modules_list`, `module_schema`, `library_list`, `library_install`, `library_remove` |
| Bladen | `sheets_list`, `sheet_add`, `sheet_add_pdf`, `sheet_get`, `sheet_set_source`, `sheet_set_input`, `sheet_reset_input`, `sheet_set_pdf`, `sheet_set_markdown`, `sheet_set_graph`, `sheet_set_drawing`, `sheet_set_spreadsheet`, `sheet_set_jupyter`, `sheet_set_marimo`, `sheet_rename`, `sheet_duplicate`, `sheet_move`, `sheet_remove`, `sheet_select`, `sheet_evaluate`, `sheet_read`, `sheet_run`, `sheet_drawing`, `sheet_insert_formula` |
| Rekenen | `calc_evaluate`, `calc_evaluate_batch`, `job_start`, `job_status`, `job_cancel` |
| Formules | `formulas_list`, `formula_get` |
| Export en afdrukken | `ifc_get`, `export_ifc`, `export_pdf`, `report_export_pdf`, `print` |
| Weergave en instellingen | `view_get`, `view_set`, `settings_get`, `settings_set` |

`id` is een blad-id uit `project_get` of `sheets_list`. Elke wijziging van het
project loopt via de bestaande acties van de projectstore: ze staat in de
geschiedenis (Ctrl+Z, of `undo`) en zet het project op "niet opgeslagen".
Opslaan blijft een aparte stap (`project_save`). Waar de app een vraag stelt
(wijzigingen weggooien bij nieuw of openen) weigert de tool met `CONFLICT`,
tenzij `force: true`.

`sheet_add` maakt elke soort blad: `kind` kiest `calculation` (standaard),
`markdown` (`text`), `graph` (`graph`), `drawing` (`paper`, `orientation`),
`spreadsheet` (XLSX als `path` of `base64`), `jupyter` (ZIP-werkmap) of
`marimo` (`code`, een `.py` met `marimo.App()`). `sheet_get` geeft van elke
soort de inhoud; `full: true` geeft bij een tekenblad het hele vel met de
vormen en bij Marimo de bewaarde uitvoer per cel. De `sheet_set_*`-tools
vervangen die inhoud en lopen net als de rest via de geschiedenis.

Doorrekenen gaat synchroon via dezelfde route als de afdruk (inlezen met de
includes, `evaluate` met de invoer van het blad en de projectgegevens als
scope, `leesResultaat`/`leesGetallen`), niet via de rekenworker van de
werkruimte. Een UC in `project_get` is "bekend" als het blad via deze server is
doorgerekend en de invoer sindsdien niet veranderde.

Een fout komt terug als toolresultaat met `isError: true` en een code:
`VALIDATION`, `NOT_FOUND`, `CONFLICT`, `READ_ONLY`, `PAUSED`, `CALC_ERROR`,
`UNIT_WARNING`, `NOT_AVAILABLE` of `INTERNAL`. Een PDF schrijven naar een pad kan alleen met de
rapportengine; anders opent `print` de printdialoog (zie
[api.md](api.md#wat-er-niet-helemaal-kan)).

Elke regel uit `calc_evaluate` (en uit `sheet_evaluate` met `lines: true`) is
machineleesbaar: `name`, `expr`, `value`, `unit`, `si_value`/`si_unit`, `clause`
(het normartikel dat de bron op die regel noemt), en `check` met `pass`, `fail`
of `unchecked`, plus `uc` bij een UC. Een `@toets`- of `@fem`-blok zonder
antwoord is altijd `unchecked`, nooit `pass`.

Een `@toets`-blok met antwoord geeft daarnaast het volledige antwoord van FEM
Studio: `version`, `date`, `resultStatus` (`Ok`/`NotOk`/`NotApplicable`),
`passes`, `governing` en `items[]` (per toets `id`, `clause`, `title`, `uc`,
`status`), plus `members[]` als het antwoord per staaf of plaat komt. Een
`@fem`-blok geeft `version`, `date`, `model` (knopen, elementen, maas, veren,
lijnsteunen, dikten), `cases[]` (naam, totaalbelasting, totaalreactie) en
`extremes[]` (per geval of combinatie `mx`/`my`/`mxy` in kN m/m, `deflection` in
mm, `reaction` in kN, elk met `max`, `min` en `unit`). Zonder antwoord staan die
velden er niet. `conventionalUnits: true` geeft
daarnaast de gebruikelijke eenheid waar die bestaat (`kN/mm^2` → `MPa`,
`tf/m^2` → `kPa`). Een gebroken exponent in de dimensie (`R^(2/3)` → `m^0.667`)
geeft een waarschuwing in `warnings[]` met code, regel en naam; met `strict:
true` is zo'n waarschuwing een fout (`UNIT_WARNING`).

`module_schema` geeft van een module de invoervelden (naam, label, eenheid,
standaard, keuzes), de normen en artikelen die de tekst noemt, en per veld de
regels die het vergelijken (`guards`). De rekentaal kent geen vaste min/max;
de tool verzint ze dus niet.

Een begrensde lus: `#while voorwaarde max=N` stopt na N rondes, en
`#iterate x tol=… max=…` (standaard `tol=1e-9`, `max=100`) herhaalt tot
|x_k − x_(k−1)| ≤ tol (in SI). Haalt de lus zijn grens zonder klaar te zijn,
dan staat er een regel met `code: "NOT_CONVERGED"` (met `iterations`, `max`,
`condition` of `name`/`tol`/`residual`), komt hij in `notConverged[]` en is
het oordeel `check: "unchecked"`. `#while` zonder `max=` werkt als voorheen.

Een Taiwanees rapport (`opzetSoort: "tw"`) heeft naast de gewone velden een
blok `tw`: `report_set` zet met `tw.handtekening.{naam,vakgebied,nummer,
instantie,bureau,datum,beeld,tonen}` het blok van de ondertekenende ingenieur op
het voorblad, met `tw.kopvoet.{kop,voet}` de doorlopende kop- en voettekst
(plaatshouders `{titel}`, `{projectnaam}`, `{kenmerk}`, `{datum}`, `{revisie}`)
en met `tw.nummering.tabellen` de tabelnummers (`表 4-1`), met
`tw.nummering.figuren` de figuurnummers in de titelhoek van een tekening in het
hoofdstuk zelf (`圖 6-1`; een tekening in bijlage A houdt `A.3`). `report_get`
leest ze terug, ook per pad. Een leeg blok print niets, dus een oud rapport
verandert niet.

`calc_evaluate_batch` rekent meerdere teksten in één verzoek (elk item zoals
`calc_evaluate`, fouten per item). Voor werk langer dan de time-out van de brug
(120 s): `job_start` geeft meteen een `jobId`, `job_status` de voortgang en
antwoorden, `job_cancel` stopt na het lopende item. Jobs staan alleen in het
geheugen van de app.

Een blad onthoudt de **opgeleverde invoer**: wat `sheet_add` en
`sheet_set_input` erin zetten. Wijzigt de gebruiker daarna in de app een veld,
dan geven `sheet_get` (per veld `modified` en `original`, en de lijst
`modifiedInputs`) en `sheet_evaluate` (`modifiedInputs`) dat terug, naast de
uitkomst met de nieuwe waarde. Een veld dat nooit is gezet, is opgeleverd met
de standaardwaarde van de rekentekst; `5` en `5.0` gelden als gelijk.
`sheet_set_input` met `design: false` wijzigt zoals een gebruiker en laat de
opgeleverde waarde staan. `sheet_reset_input` zet de gewijzigde velden (of
alleen `names`) terug, in één stap voor ongedaan maken. Een blad dat in de app
is ingevoegd en nooit via de API is ingevuld, houdt niets bij: `modified` is
dan `false`, `original` ontbreekt en `sheet_reset_input` geeft `tracked: false`.
In de app toont het invoerscherm van zo'n blad de gewijzigde velden gemarkeerd,
met een knop per veld en voor alles, en een melding als het blad met de
opgeleverde invoer voldeed en nu niet meer. De opgeleverde invoer staat in het
projectbestand (`ocss::blad::ontwerp`).

`sheet_read` geeft de inhoud van elk soort blad als gegevens: van een
spreadsheet de gevulde cellen (adres, soort, waarde, formule; een formule met
de uitkomst van de rekenkern), van een graaf per node de uitgangen, fouten en
meldingen plus de bekijk-tabel, van een Jupyter-notebook per cel de bron, het
`executionCount` (`null` = nooit gedraaid) en de bewaarde uitvoer (tekst,
uitkomsten, fouten zonder kleurcodes; afbeeldingen alleen als MIME-type), van
Marimo per cel de code en de uitvoer als tekst, en van een rekenblad de regels
zoals `sheet_evaluate` met `lines: true`. Van een Markdown-blad komt de bron onder
`markdown.text`; noemt die waarden uit andere bladen (`{#2.R_paal}`), dan staat de
tekst zoals de app hem toont onder `markdown.filled` en elke verwijzing met waarde,
eenheid of fout in `markdown.references`. `sheet_run` laat een Jupyter- of
Marimo-blad in de app draaien (het blad gaat open; alleen in de desktop-app) en
geeft daarna dezelfde inhoud terug; `completed: false` betekent dat de ronde
niet op tijd klaar was en de uitvoer niet te vertrouwen is. Een graaf,
spreadsheet of rekenblad rekent al bij het lezen. Een tekenblad geeft bij
`sheet_read` zijn views (soorten elementen, grenzen in mm) en elke koppeling met
de waarde uit het rekenblad; wat het blad niet kan uitrekenen staat in `unbound`.

`sheet_drawing` schrijft een tekenblad als SVG of DXF uit, met de maten en
`{{…}}`-teksten die aan het rekenblad hangen ingevuld (een maat `L/2` volgt de
waarde van `L`). De coördinaten zijn millimeters in het echt; de SVG zegt dat in
het bestand zelf (`data-eenheid="mm"`, breedte en hoogte in mm) en de DXF in
`$INSUNITS` (4 = mm, 6 = m; `unit` kiest welke). In DXF staat de y-as omhoog,
zoals DXF het wil. Wat geen lijn, cirkel of tekst is (een parametrisch symbool,
een boog) zou als losse entiteit verkeerd uitkomen: dat wordt geteld in
`skipped` en niet stil weggelaten zonder melding.

De **AI-zijbalk** in de app gebruikt dezelfde registry, in-process: `voerToolUit`
met `MCP_TOOLS`, zonder HTTP. Wat een MCP-client kan, kan de assistent dus ook,
met dezelfde schema's en dezelfde foutcodes; de schakelaars voor pauze en
alleen-lezen gelden er net zo goed. Elke aanroep is een eigen stap in de
geschiedenis (dus één keer ongedaan maken), en verwijderen, opslaan, een nieuw
project en het overschrijven van bestaande inhoud vraagt de gebruiker eerst om
toestemming — bij overschrijven met het verschil in beeld. De sleutel van de
aanbieder staat in de sleutelbos van het systeem, nooit in `preferences.json`.
Zonder venster (`--headless`) laadt de zijbalk niet.

## In de app werken, niet eromheen

De server geeft de assistent bij het verbinden instructies mee (`MCP_INSTRUCTIES` in
`mcp/dispatcher.ts`). Daarin staat dat hij in het geopende project werkt, via de tools:
een nieuw blad met `sheet_add`, de tekst met `sheet_set_source`, de invoer met
`sheet_set_input` en een bestaand blad aanpassen in plaats van kopiëren. Hij schrijft
zelf geen `.ifccalculation`- of `.cpd`-bestanden en bouwt geen project met een eigen
script: dan opent de gebruiker een nieuw bestand en raakt hij de open stand, de
geschiedenis en de vastgelegde antwoorden van Open FEM Studio kwijt. Ontbreekt er een
tool, dan zegt hij dat in plaats van om de app heen te werken.

## Hoe het werkt

```
AI-client ──POST /mcp──────▶ Rust-brug (127.0.0.1:3879) ──event mcp://request──▶ webview
script    ──/api/v1/…──────▶                            ◀─event mcp://response──  src/mcp/
```

- **Rust** (`packages/desktop/src-tauri/src/mcp_bridge.rs`): een dun
  `tiny_http`-doorgeefluik zonder MCP-kennis. Bindt uitsluitend op 127.0.0.1,
  controleert het Bearer-token in constante tijd (401), weigert elk request met
  een `Origin`-header (403, tegen DNS-rebinding vanuit een browser), alleen
  `POST /mcp` en `/api/v1/…` (GET/POST/PUT/PATCH/DELETE; anders 405/404),
  body hooguit 50 MiB (413), requests strikt na elkaar, time-out 120 s (504).
  Een REST-request gaat met `kind: "rest"`, methode en pad naar de webview; de
  status die de webview kiest gaat terug. Alleen `GET /api/v1/openapi.json` mag
  zonder token. Elk antwoord met `Connection: close`. Commando's
  `mcp_bridge_start` / `mcp_bridge_stop`, status-event `mcp://status`.
- **TypeScript** (`packages/desktop/src/mcp/`):
  - `requestHandler.ts` — sessies volgens MCP streamable HTTP
    (`Mcp-Session-Id`: `initialize` geeft er een, zonder sessie 400, onbekend
    404) en een wachtrij;
  - `dispatcher.ts` — JSON-RPC (`initialize`, `ping`, `tools/list`,
    `tools/call`, notificaties); `rest.ts` — de REST-routes;
    `openapi.ts` — de OpenAPI-specificatie;
  - `uitvoeren.ts` — één tool uitvoeren (schema, pauze, alleen-lezen), voor
    MCP en REST;
  - `tools.ts` — de registry (`tools/project.ts`, `tools/bladen.ts`,
    `tools/overig.ts`), op een `McpOmgeving` (`omgeving.ts` koppelt die aan de
    stores en de Tauri-plugins); `rekenen.ts` — het synchrone doorrekenen;
  - `appKoppeling.ts` — weergave en thema uit de state van App, voor
    `view_get`/`view_set`/`settings_set`;
  - `brug.ts` — instellingen, starten/stoppen, de events; `useMcpBrug.ts` —
    de hook in `App.tsx` die de brug bij het opstarten start;
  - `koppeling.ts` — standaardpoort, adres, token, client-configuratie;
  - `status.ts` + `McpStatusItem.tsx` — de toestand en de statusbalk.
  - De instellingentab: `components/settings/McpTab.tsx`.

Herkomst: de Rust-brug en de opzet van de TS-laag komen uit Open Planner Studio
(OpenAEC Foundation, LGPL-3.0-or-later), ingekort tot wat deze app nodig heeft.

## Controle

- `node scripts/check-mcp.mjs` en `node scripts/check-api.mjs` (ook in
  `npm run check`): koppeling, dispatcher, schema, sessies, de REST-routes en
  statussen, de OpenAPI-specificatie, alle tools op een nagebouwde app
  (`scripts/lib/mcpproef.mjs`), MCP en REST gelijk, pauze en alleen-lezen —
  zonder webview.
- `cargo test --lib mcp_bridge` in `packages/desktop/src-tauri`: token
  (constante tijd), Origin, loopback-adres, sessie-id, antwoorden, welke paden
  REST zijn, de openbare specificatie, REST-statussen.
  Op Windows start een Tauri-testbinary zonder common-controls-manifest niet
  (`STATUS_ENTRYPOINT_NOT_FOUND`); zet dan een extern manifest met
  `Microsoft.Windows.Common-Controls` 6.0 naast een kopie van de testbinary.

## Zonder app: de rekendienst

Dezelfde tools, voor zover ze zonder venster en zonder bestanden op paden zinnig zijn,
biedt ook de rekendienst zonder venster aan, over HTTP (`POST /mcp`, met sessies) of
stdio, met API-sleutels: zie [rekendienst.md](rekendienst.md). Elke sessie heeft daar
een eigen project in het geheugen.

## In de werkplek van de OpenAEC SuperCloud

In de werkplek van een SuperCloud-omgeving draait de platformbouw van de app
(`npm run build:platform`, uitvoer in `packages/desktop/dist-platform/`) in een
afgeschermd frame; zie [supercloud-werkplek.md](supercloud-werkplek.md). De assistent van
de SuperCloud krijgt daar dezelfde tools als deze MCP-server, via
`window.__OPDS_APP__` (`src/mcp/werkplek.ts`): `tools()`, `definitions()` en
`run(naam, argumenten)`, door dezelfde `voerToolUit`.

- De tools die bestanden schrijven (soort `file`) staan er niet bij: openen en
  opslaan doet de gebruiker zelf, via Docs. `project_open` en `recent_files`
  ook niet: die werken met paden op deze computer. Een aanroep van een tool die
  er niet bij staat, geeft `niet_in_browser: <naam>`.
- Een tool die het project wijzigt (soort `mutate`) heeft `bevestigen: true`:
  de SuperCloud vraagt de gebruiker eerst om toestemming.
- De definities staan ook als bestand naast de bundel, `mcp-tools.json`
  (`packages/desktop/public/`). `node scripts/werkplek-tools.mjs` schrijft het;
  `check-werkplek-tools.mjs` in `check-alles` controleert dat het bijgewerkt is.

Openen, Opslaan en Opslaan als gaan in de werkplek naar Docs, via het
hostcontract `window.openaecHost` (`src/tauri/fileOps.ts`, paden `docs:<id>`).
De taal komt van de SuperCloud. Wat de platformbouw verder anders doet, staat
in [supercloud-werkplek.md](supercloud-werkplek.md). Het contract staat in de
OpenAEC Blueprint, `docs/supercloud-koppeling.md`.
