/**
 * Controle van RTF-rekenuitvoer als blad (store/rtfLezer.ts, store/rtfTekening.ts).
 *
 * Rekenuitvoer heeft kolommen die met een vast lettertype, tabs en spaties onder
 * elkaar staan, scheidingslijnen, pagina-einden en tekeningen in WMF of EMF. Dit
 * script maakt zelf een proef-RTF met dat alles (scripts/lib/rtf-proef.mjs) en
 * toetst:
 *
 *   1  uitlijning: de regels van een kolomtabel in een vast lettertype komen teken
 *      voor teken terug; een tabel met tabstops (rechts, decimaal, opvulling) zet
 *      de getallen op dezelfde tekenpositie; een vast lettertype herkend aan
 *      `\fmodern`, `\fprq1` of de naam; gewone tekst met één tab blijft gewone tekst;
 *   2  opmaak: lijnen uit `\brdrb` en `\brdrt` (één lijn onder een reeks), een
 *      pagina-einde, midden en rechts uitgelijnd, vet en cursief, en meldingen voor
 *      kop- en voetteksten en kolommen;
 *   3  tekeningen: WMF en EMF worden SVG met de lijnen en de tekst van de tekening,
 *      een ingesloten object geeft zijn `\result`, een DIB en een apparaatbitmap
 *      worden BMP, `\bin` werkt; wat niet lukt (PICT, een kapotte EMF, een object
 *      zonder uitkomst) geeft een plaatsaanduiding met formaat en grootte;
 *   4  scherm en papier: de html met blokken van vaste breedte, de regels op papier
 *      los met het aantal tekens voor de lettergrootte, de paginascheiding als
 *      nieuw vel, en de meldingen in de taal van de app;
 *   5  de export naar DOCX en ODT: een lijn onder een alinea en een eigen
 *      lettergrootte voor uitgelijnde tekst.
 *
 * Draaien:  node scripts/check-rtf-uitvoer.mjs
 *           node scripts/check-rtf-uitvoer.mjs --schrijf <map>
 *             schrijft ook de proef-RTF, de tekeningen als SVG en een projectbestand
 *             met de uitvoer als blad, om te bekijken in de app of met rapport-pdf.mjs.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { rtfNaarMarkdown } from "../packages/desktop/src/store/rtfLezer.ts";
import { metabestandNaarSvg } from "../packages/desktop/src/store/rtfTekening.ts";
import { maakOpschoner } from "../packages/desktop/src/components/calc/uitwerkingRegels.ts";
import { markdownVoorPapier, markdownVoorScherm } from "../packages/desktop/src/components/calc/markdownRegels.ts";
import { bouwDocx } from "../packages/desktop/src/rapport/document/docx.ts";
import { bouwOdt } from "../packages/desktop/src/rapport/document/odt.ts";
import { MARKDOWN_BLAD } from "../packages/desktop/src/store/markdownBlad.ts";
import { bouwProjectBestand, PROJECT_FORMAAT_VERSIE } from "../packages/desktop/src/store/projectBestand.ts";
import { bladenVoorIfc } from "../packages/desktop/src/store/projectIfcx.ts";
import { legeGegevens } from "../packages/desktop/src/store/projectGegevens.ts";
import { KOLOMREGELS, maakEmf, maakRekenuitvoerRtf, maakWmf, TABKOLOMMEN, TABRIJEN } from "./lib/rtf-proef.mjs";

let fouten = 0;
function meld(ok, tekst, detail) {
  console.log(`  ${ok ? "✓" : "✗"}  ${tekst}${ok || detail === undefined ? "" : `   (${JSON.stringify(detail)})`}`);
  if (!ok) fouten++;
}

const { window } = new JSDOM("");
globalThis.DOMParser = window.DOMParser;
const schoon = maakOpschoner(createDOMPurify(window));
const lees = (h) => new window.DOMParser().parseFromString(h, "text/html").body;
const scherm = (md, beelden, rtfTekst) => lees(markdownVoorScherm(md, beelden, schoon, rtfTekst));
const rtf = (body, fonts = String.raw`{\f0\fswiss Arial;}{\f1\fmodern\fprq1 Courier New;}`) =>
  String.raw`{\rtf1\ansi\ansicpg1252\deff0{\fonttbl` + fonts + "}" + body + "}";
const svgUit = (dataUrl) => Buffer.from(dataUrl.split(",")[1], "base64").toString("utf8");

const proef = maakRekenuitvoerRtf();
const uit = rtfNaarMarkdown(proef);
const dom = scherm(uit.tekst, uit.beelden);
const regels = [...dom.querySelectorAll(".rtf-vast .rtf-regel")].map((r) => r.textContent);

// ── 1 Uitlijning ──────────────────────────────────────────────────────────────

console.log("\n1  Uitlijning");
{
  const begin = regels.indexOf(KOLOMREGELS[0]);
  const terug = regels.slice(begin, begin + KOLOMREGELS.length);
  meld(begin >= 0 && JSON.stringify(terug) === JSON.stringify(KOLOMREGELS), "de kolomtabel in een vast lettertype komt teken voor teken terug", terug);
  const kop = KOLOMREGELS[0];
  const kolom = (regel, woord) => regel.indexOf(woord) + woord.length;
  meld(["5383", "6434", "7808"].every((w, i) => kolom(terug[2 + i] ?? "", w) === kolom(kop, "A [mm2]")), "de getallen staan rechts onder hun kop (zelfde tekenpositie)");
  const blok = [...dom.querySelectorAll(".rtf-vast")].find((b) => b.textContent?.includes("HEA 200"));
  const inBlok = blok ? [...blok.querySelectorAll(".rtf-regel")].map((x) => x.textContent) : [];
  meld(KOLOMREGELS.every((k) => inBlok.includes(k)), "de hele tabel staat in één blok met vaste breedte (rtf-vast)");
  meld(regels.includes("Profielkeuze") && dom.querySelector(".rtf-regel strong")?.textContent === "Profielkeuze", "een lettertype dat alleen aan zijn naam vast is, en vet blijft vet");

  const rijen = TABRIJEN.slice(1).map((r) => regels.find((x) => x.startsWith(r[0])) ?? "");
  const eind = (regel, w) => regel.indexOf(w, regel.indexOf(" ")) + w.length;
  meld(rijen.every((r, i) => eind(r, TABRIJEN[i + 1][1]) === TABKOLOMMEN.rechts), "tabstop rechts: de getallen eindigen in dezelfde kolom", rijen);
  meld(rijen.every((r, i) => r.indexOf(",", r.indexOf(TABRIJEN[i + 1][2])) === TABKOLOMMEN.decimaal), "tabstop decimaal: de komma's staan onder elkaar", rijen.map((r, i) => r.indexOf(TABRIJEN[i + 1][2])));
  meld(rijen.every((r, i) => r.lastIndexOf(TABRIJEN[i + 1][3]) + TABRIJEN[i + 1][3].length === TABKOLOMMEN.rechts2), "tweede tabstop rechts: de laatste kolom sluit gelijk");
  const kopregel = regels.find((x) => x.startsWith("Combinatie")) ?? "";
  meld(eind(kopregel, "M_Ed [kNm]") === TABKOLOMMEN.rechts, "de kop van de tabel staat aan dezelfde tabstop", kopregel);
  meld(/^Eigen gewicht\.{10,} 2,50 kN\/m$/.test(regels.find((x) => x.startsWith("Eigen")) ?? ""), "een tabstop met puntjes als opvulling", regels.find((x) => x.startsWith("Eigen")));
  meld(!/\t/.test(regels.join("")), "geen tabs meer in de tekst: alles is spaties");

  const zonderTabstops = rtfNaarMarkdown(rtf(String.raw`\pard\f0 a\tab b\tab c\par\pard\f0 Een\tab twee\par`));
  const r2 = [...scherm(zonderTabstops.tekst).querySelectorAll(".rtf-regel")].map((x) => x.textContent);
  meld(JSON.stringify(r2) === JSON.stringify(["a       b       c"]), "twee tabs zonder tabstops: om de 8 tekens; één tab in gewone tekst blijft gewone tekst", r2);
  const deftab = rtfNaarMarkdown(String.raw`{\rtf1\ansi\deftab480{\fonttbl{\f1\fprq1 Eigen;}}\pard\f1\fs20 a\tab b\par}`);
  meld(scherm(deftab.tekst).querySelector(".rtf-regel")?.textContent === "a   b", "\\fprq1 is een vast lettertype; \\deftab geeft de standaardtab (480 twips = 4 tekens)", deftab.tekst);
  const proza = rtfNaarMarkdown(rtf(String.raw`\pard\f1 ` + "Lange tekst in een vast lettertype. ".repeat(6) + String.raw`\par`));
  meld(!proza.tekst.includes("rtf-vast"), "een lange alinea lopende tekst in een vast lettertype blijft gewone tekst", proza.tekst.slice(0, 60));
  const spaties = rtfNaarMarkdown(rtf(String.raw`\pard\f0 Breedte   b   =   300 mm\par`));
  meld(spaties.tekst.includes("rtf-vast") && scherm(spaties.tekst).querySelector(".rtf-regel")?.textContent === "Breedte   b   =   300 mm", "drie of meer spaties tussen tekst: uitgelijnd, de spaties blijven");
  const tabel = rtfNaarMarkdown(rtf(String.raw`\trowd\cellx2000\cellx4000\pard\intbl\f1 A\cell B\cell\row\trowd\cellx2000\cellx4000\pard\intbl\f1 1\cell 2\cell\row\pard\f0 Na.\par`));
  meld(scherm(tabel.tekst).querySelectorAll("table td, table th").length === 4 && !tabel.tekst.includes("rtf-vast"), "een echte RTF-tabel blijft een tabel, ook in een vast lettertype");
}

// ── 2 Opmaak ──────────────────────────────────────────────────────────────────

console.log("\n2  Lijnen, pagina-einde en opmaak");
{
  meld(dom.querySelectorAll("hr.rtf-lijn").length === 3, "drie scheidingslijnen uit \\brdrb en \\brdrt", dom.querySelectorAll("hr").length);
  meld(dom.querySelectorAll(".rtf-pagina").length === 1, "een pagina-einde uit \\page");
  meld(dom.querySelector(".rtf-midden strong")?.textContent === "Berekening ligger L1", "de titel staat in het midden en is vet");
  meld(dom.querySelector(".rtf-rechts em")?.textContent === "Datum: 30-11-2026", "de datum staat rechts en is cursief");
  meld(dom.querySelector('[data-rtf-melding="kopvoet"]') !== null && uit.meldingen.includes("kopvoet"), "kop- en voetteksten: een melding in het blad");
  meld(!uit.tekst.includes("Proefproject rekenuitvoer") && !uit.tekst.includes("Pagina 1"), "de kop- en voettekst zelf staan niet in de tekst");
  const reeks = rtfNaarMarkdown(rtf(String.raw`\pard\brdrb\brdrs a\par b\par\pard c\par`));
  meld((reeks.tekst.match(/rtf-lijn/g) ?? []).length === 1 && reeks.tekst.indexOf("rtf-lijn") > reeks.tekst.indexOf("b"), "twee alinea's met dezelfde rand onder: één lijn, onder de tweede", reeks.tekst);
  const geen = rtfNaarMarkdown(rtf(String.raw`\pard\brdrb\brdrnone a\par`));
  meld(!geen.tekst.includes("rtf-lijn"), "\\brdrnone heft de rand op");
  const kolommen = rtfNaarMarkdown(rtf(String.raw`\sectd\cols2\pard\f0 Tekst in twee kolommen.\par`));
  meld(scherm(kolommen.tekst).querySelector('[data-rtf-melding="kolommen"]')?.getAttribute("data-aantal") === "2", "kolommen in een sectie: een melding met het aantal");
  const pagina = rtfNaarMarkdown(rtf(String.raw`\pard a\par\pard\pagebb b\par\page`));
  meld((pagina.tekst.match(/rtf-pagina/g) ?? []).length === 1, "\\pagebb geeft een pagina-einde; een pagina-einde aan het eind valt weg", pagina.tekst);
}

// ── 3 Tekeningen ──────────────────────────────────────────────────────────────

console.log("\n3  Tekeningen");
{
  const svgs = Object.entries(uit.beelden).filter(([k]) => k.endsWith(".svg"));
  meld(svgs.length === 3, "drie tekeningen als SVG: WMF, EMF en de uitkomst van het object", Object.keys(uit.beelden));
  for (const [naam, url] of svgs) {
    const svg = svgUit(url);
    const paden = (svg.match(/<path\b/g) ?? []).length;
    meld(/<text[^>]*>q = 5 kN\/m<\/text>/.test(svg) && /<text[^>]*>L = 6,00 m<\/text>/.test(svg) && paden >= 12, `${naam}: de lijnen (${paden} paden) en de tekst van de tekening`);
  }
  const emf = svgUit(uit.beelden["rtf-beeld-2.svg"] ?? "data:,");
  meld(/#a00000/i.test(emf), "de EMF is gekozen boven het WMF-alternatief (de rode maatlijn van de EMF)");
  meld(/ A /.test(emf) && /Z"/.test(emf), "ellips en veelhoeken uit de EMF");
  const img = dom.querySelector('img[src^="data:image/svg+xml"]');
  meld(img?.getAttribute("style")?.includes("width:100mm"), "de maat uit \\picwgoal (5670 twips = 100 mm) staat op de afbeelding", img?.getAttribute("style"));
  meld(uit.beelden["rtf-beeld-4.bmp"]?.startsWith("data:image/bmp;base64,Qk"), "een DIB wordt een BMP");
  const object = [...dom.querySelectorAll("p")].find((p) => p.textContent?.includes("met een afbeelding als uitkomst"));
  const naObject = object?.nextElementSibling;
  meld(
    naObject?.tagName === "IMG" && naObject.getAttribute("src") === uit.beelden["rtf-beeld-3.svg"] && naObject.getAttribute("style")?.includes("width:80mm"),
    "het ingesloten object geeft de afbeelding uit \\result, met zijn eigen maat",
    naObject?.outerHTML?.slice(0, 80),
  );

  const plekken = [...dom.querySelectorAll('.rtf-melding[data-rtf-melding="beeld"], .rtf-melding[data-rtf-melding="object"]')];
  meld(plekken.some((p) => p.getAttribute("data-formaat") === "PICT" && p.getAttribute("data-kb") === "12" && p.textContent === "Tekening (PICT, 12 kB) kon niet worden weergegeven."), "een tekening in PICT: een plaatsaanduiding met formaat en grootte", plekken.map((p) => p.textContent));
  meld(plekken.some((p) => p.getAttribute("data-rtf-melding") === "object" && p.textContent?.includes("Proef.Grafiek")), "een object zonder uitkomst: een plaatsaanduiding met zijn klasse");
  meld(uit.meldingen.includes("beeld:pict") && uit.meldingen.includes("object"), "en beide staan in de meldingen van de lezing", uit.meldingen);

  const kapot = rtfNaarMarkdown(rtf(String.raw`\pard{\pict\emfblip 0100000058000000ffffffff}\par`));
  meld(scherm(kapot.tekst).querySelector('.rtf-melding[data-formaat="EMF"]') !== null && Object.keys(kapot.beelden).length === 0, "een kapotte EMF: een plaatsaanduiding, geen lege afbeelding", kapot.tekst);
  const wbm = rtfNaarMarkdown(rtf(String.raw`\pard{\pict\wbitmap0\wbmbitspixel1\wbmplanes1\wbmwidthbytes2\picw8\pich2 ff00 00ff}\par`));
  meld(Object.values(wbm.beelden)[0]?.startsWith("data:image/bmp"), "een apparaatbitmap van 1 bit wordt een BMP", wbm.tekst);
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d];
  const bin = rtfNaarMarkdown(rtf(String.raw`\pard{\pict\pngblip\bin${png.length} ` + String.fromCharCode(...png) + String.raw`}\par`));
  meld(Object.values(bin.beelden)[0]?.startsWith("data:image/png;base64,iVBORw0KGgo"), "een afbeelding met \\bin: de bytes zoals ze staan", Object.values(bin.beelden)[0]?.slice(0, 40));
  meld(metabestandNaarSvg(maakWmf({ plaatsbaar: true }))?.includes("q = 5 kN/m"), "een WMF met plaatsbare kop wordt ook getekend");
  meld(metabestandNaarSvg(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])) === null, "onzin is geen tekening: null");
}

// ── 4 Scherm en papier ────────────────────────────────────────────────────────

console.log("\n4  Scherm en papier");
{
  const papier = lees(markdownVoorPapier({ tekst: uit.tekst, beelden: uit.beelden }, { id: "b", naam: "Rekenuitvoer" }, schoon));
  const losse = [...papier.querySelectorAll(":scope > .rtf-regel, .ifc-calc > .rtf-regel")];
  const alle = papier.querySelectorAll(".rtf-regel");
  meld(alle.length === regels.length && papier.querySelector(".rtf-vast") === null, "op papier is elke regel een eigen blok", { papier: alle.length, scherm: regels.length, losse: losse.length });
  meld([...alle].every((r) => /--rtf-tekens:\s*\d+/.test(r.getAttribute("style") ?? "")), "elke regel kent de breedte van zijn blok (--rtf-tekens)");
  meld(alle[0]?.classList.contains("rtf-eerste") && [...alle].some((r) => r.classList.contains("rtf-laatste")), "de eerste en laatste regel van een blok zijn gemerkt");
  meld(papier.querySelector(".rtf-pagina")?.classList.contains("print-nieuw-vel"), "het pagina-einde begint op papier een nieuw vel (print-nieuw-vel)");
  meld(papier.querySelector("p.rtf-midden strong")?.textContent === "Berekening ligger L1", "op papier draagt de alinea zelf de uitlijning");
  meld(papier.querySelector(".rtf-pagina")?.textContent === "", "het pagina-einde heeft op papier geen tekst");
  const vertaal = (soort, w) => ({ beeld: `Drawing (${w.formaat}, ${w.kb} kB) could not be displayed.`, pagina: "Page break" })[soort];
  const en = scherm(uit.tekst, uit.beelden, vertaal);
  meld(en.querySelector('[data-formaat="PICT"]')?.textContent === "Drawing (PICT, 12 kB) could not be displayed.", "de plaatsaanduiding volgt de taal van de app");
  meld(en.querySelector(".rtf-pagina")?.textContent === "Page break" && en.querySelector('[data-rtf-melding="object"]')?.textContent?.startsWith("Ingesloten"), "het pagina-einde op het scherm vertaald; zonder vertaling blijft de tekst uit de lezer");
  meld(dom.querySelector(".rtf-regel")?.closest(".rtf-vast")?.getAttribute("style")?.includes("--rtf-tekens"), "het blok op het scherm draagt zijn breedte");
  meld(!/<script|onerror|javascript:/i.test(uit.tekst), "geen scripts of event-attributen in de tekst");
  const vies = rtfNaarMarkdown(rtf(String.raw`\pard\f1 <img src=x onerror=alert(1)>   a\tab b\par`));
  const v = scherm(vies.tekst);
  meld(v.querySelector("img") === null && v.querySelector(".rtf-regel")?.textContent?.startsWith("<img"), "html in uitgelijnde tekst blijft tekst", vies.tekst);
}

// ── 5 DOCX en ODT ─────────────────────────────────────────────────────────────

console.log("\n5  Export naar DOCX en ODT");
{
  const doc = {
    titel: "Proef", taal: "nl", voettekst: "Proef", lettertype: "Arial", gemaakt: new Date(0).toISOString(), beelden: [],
    blokken: [
      { soort: "alinea", runs: [{ soort: "tekst", tekst: "Kop van de uitvoer" }] },
      { soort: "alinea", runs: [], lijn: true },
      { soort: "alinea", stijl: "code", grootte: 7.5, runs: [{ soort: "tekst", tekst: "  1  HEA 200         5383", mono: true }] },
      { soort: "alinea", stijl: "code", grootte: 7.5, nieuwePagina: true, runs: [{ soort: "tekst", tekst: "na het pagina-einde", mono: true }] },
    ],
  };
  const docx = strFromU8(unzipSync(bouwDocx(doc))["word/document.xml"]);
  meld(/<w:pBdr><w:bottom w:val="single"/.test(docx), "DOCX: een lijn onder de alinea (w:pBdr)");
  meld(/<w:sz w:val="15"\/>/.test(docx) && docx.includes("  1  HEA 200         5383"), "DOCX: uitgelijnde tekst in 7,5 pt, met de spaties", docx.slice(0, 300));
  meld(/<w:pageBreakBefore\/>/.test(docx), "DOCX: het pagina-einde");
  const odt = strFromU8(unzipSync(bouwOdt(doc))["content.xml"]);
  meld(/fo:border-bottom="0.75pt solid #000000"/.test(odt), "ODT: een lijn onder de alinea");
  meld(/<style:text-properties fo:font-size="7.5pt"\/>/.test(odt) && /<text:s text:c="2"\/>1<text:s text:c="2"\/>HEA 200<text:s text:c="9"\/>5383/.test(odt), "ODT: uitgelijnde tekst in 7,5 pt, met de spaties", odt.slice(-600));
  for (const [naam, xml] of [["DOCX", docx], ["ODT", odt]]) {
    const d = new window.DOMParser().parseFromString(xml, "application/xml");
    meld(d.getElementsByTagName("parsererror").length === 0, `${naam}: de XML is goed gevormd`);
  }
}

// ── Proefbestanden wegschrijven ───────────────────────────────────────────────

const i = process.argv.indexOf("--schrijf");
if (i > 0 && process.argv[i + 1]) {
  const map = process.argv[i + 1];
  mkdirSync(map, { recursive: true });
  writeFileSync(join(map, "rekenuitvoer.rtf"), proef, "latin1");
  writeFileSync(join(map, "rekenuitvoer.md"), uit.tekst);
  writeFileSync(join(map, "ligger.wmf"), maakWmf());
  writeFileSync(join(map, "ligger.emf"), maakEmf());
  for (const [naam, url] of Object.entries(uit.beelden)) if (naam.endsWith(".svg")) writeFileSync(join(map, naam), svgUit(url));
  const project = {
    versie: PROJECT_FORMAAT_VERSIE,
    naam: "Proef RTF-rekenuitvoer",
    gegevens: legeGegevens(),
    rapport: undefined,
    exemplaren: [
      { id: "ex-rtf", naam: "Rekenuitvoer ligger", templateId: MARKDOWN_BLAD, source: "", waarden: {}, elementen: [], md: { bestandsnaam: "rekenuitvoer.rtf", tekst: uit.tekst, beelden: uit.beelden } },
    ],
  };
  writeFileSync(join(map, "rtf-uitvoer.ifcx"), bouwProjectBestand(project, bladenVoorIfc(project)));
  console.log(`\nProefbestanden in ${map}`);
}


console.log(fouten === 0 ? "\nAlle controles geslaagd." : `\n${fouten} controle(s) gezakt.`);
process.exit(fouten === 0 ? 0 : 1);
