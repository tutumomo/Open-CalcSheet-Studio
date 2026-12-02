/**
 * Een kleine RTF-lezer: van een RTF-bestand naar de Markdown-tekst van een blad.
 *
 * Wat meegaat:
 *   • alinea's, regeleinden (`\line`) en tabs;
 *   • vet, cursief, onderstreept, superscript en subscript (als html-tags in de
 *     Markdown: die werken ook midden in een woord of naast een leesteken);
 *   • lijsten, uit de opsommingstekens die het bestand zelf meegeeft (`\pntext`,
 *     `\listtext`), met hun niveau (`\ilvl` of de inspringing);
 *   • koppen, uit `\outlinelevel` of een stijl met de naam "heading 1" of "kop 1";
 *   • eenvoudige tabellen (`\cell`, `\row`), de eerste rij als kop;
 *   • tekens als `\uN` (unicode) en `\'hh` (codepagina, standaard 1252);
 *   • uitgelijnde tekst: zie hieronder;
 *   • midden en rechts uitlijnen (`\qc`, `\qr`);
 *   • randen boven en onder een alinea (`\brdrt`, `\brdrb`, `\box`) als lijn;
 *   • een pagina-einde (`\page`, `\pagebb`) als paginascheiding in de afdruk;
 *   • afbeeldingen: PNG en JPEG zoals ze zijn, WMF en EMF als SVG, een DIB of
 *     apparaatbitmap als BMP (rtfTekening.ts). Bij een ingesloten object
 *     (`\object`) telt de afbeelding of tekst in `\result`.
 *
 * Uitgelijnde tekst. Rekenuitvoer zet kolommen vaak onder elkaar met een vast
 * lettertype, tabs en spaties. Zo'n alinea blijft een blok met vaste breedte
 * (`rtf-vast`): de spaties blijven staan en een tab wordt spaties tot de tabstop
 * (`\tx`, ook rechts, midden en decimaal, met opvulling), of tot een veelvoud van
 * `\deftab` (zonder `\deftab`: 8 tekens). Een alinea is uitgelijnde tekst als alle
 * tekst in een vast lettertype staat (`\fmodern`, `\fprq1` of een bekende naam),
 * als hij tabstops en een tab heeft, twee tabs op een regel, of drie spaties
 * tussen tekst. Opeenvolgende alinea's vormen één blok.
 *
 * Wat niet mee kan, staat als melding in het blad (`rtf-melding`, met een
 * `data-rtf-melding` die de app vertaalt): kop- en voetteksten, voetnoten,
 * kolommen in een sectie, en een afbeelding of object dat niet om te zetten is.
 * Lettertypen, kleuren, stijlen en veldcodes (wel hun uitkomst) vallen stil weg.
 *
 * Alleen rtfTekening.ts als import: scripts/check-gekoppelde-bestanden.mjs en
 * scripts/check-rtf-uitvoer.mjs laden dit in Node.
 */
import { formaatNaam, pictNaarBeeld, type Pict, type PictSoort } from "./rtfTekening.ts";

export interface RtfUitkomst {
  /** De tekst als Markdown. */
  tekst: string;
  /** Afbeeldingen: per adres in de tekst een data-URL, zoals bij een Markdown-blad. */
  beelden: Record<string, string>;
  /** Wat niet meeging, als korte codes: "beeld:wmf", "beeld:emf", "object", "kopvoet", … */
  meldingen: string[];
}

/** Begint het bestand als RTF? Witruimte vooraf mag. */
export function lijktOpRtf(bytes: Uint8Array): boolean {
  let i = 0;
  while (i < bytes.length && (bytes[i] === 0x20 || bytes[i] === 0x0a || bytes[i] === 0x0d || bytes[i] === 0x09)) i++;
  // "{\rtf"
  return bytes[i] === 0x7b && bytes[i + 1] === 0x5c && bytes[i + 2] === 0x72 && bytes[i + 3] === 0x74 && bytes[i + 4] === 0x66;
}

/** Groepen waarvan de inhoud nooit tekst is. */
const OVERSLAAN = new Set([
  "colortbl", "info", "header", "headerl", "headerr", "headerf", "footer", "footerl", "footerr", "footerf",
  "footnote", "annotation", "atnid", "atnauthor", "objdata", "fldinst", "listtable", "listoverridetable",
  "rsidtbl", "generator", "themedata", "colorschememapping", "latentstyles", "datastore", "xmlnstbl", "pgdsctbl",
  "revtbl", "filetbl", "nonshppict", "pn", "xe", "tc", "txe", "bkmkstart", "bkmkend", "docvar", "userprops",
  "mmathPr", "wgrffmtfilter", "falt", "panose", "leveltext", "levelnumbers", "listname", "pnseclvl", "pntxta", "pntxtb",
  "template", "comment", "private", "passwordhash", "protusertbl", "fchars", "lchars", "ftnsep", "ftnsepc", "aftnsep",
  "aftnsepc", "ftncn", "aftncn", "sp", "sn", "sv", "shpinst", "shptxt", "picprop", "blipuid", "keywords",
]);

const KOP_VOET = new Set(["header", "headerl", "headerr", "headerf", "footer", "footerl", "footerr", "footerf"]);

/** Groepen met `\*` die toch inhoud hebben. */
const STER_TOCH = new Set(["shppict", "objclass"]);

/** Tekens die een eigen woord hebben. */
const SYMBOLEN: Record<string, string> = {
  emdash: "—", endash: "–", lquote: "‘", rquote: "’", ldblquote: "“", rdblquote: "”",
  bullet: "•", emspace: " ", enspace: " ", qmspace: " ", zwj: "", zwnj: "",
};

/** Namen van lettertypen met vaste tekenbreedte, als de fonttabel het niet zegt. */
const VAST_LETTERTYPE = /courier|consolas|lucida console|lucida sans typewriter|\bmono\b|fixedsys|terminal|monaco|menlo|cascadia|source code|andale|letter gothic|\bocr\b|prestige|typewriter|inconsolata|fira code|\bhack\b/i;

/** Tot deze lengte per regel blijft tekst in een vast lettertype een blok met vaste breedte. */
const MAX_VASTE_REGEL = 160;

interface Teken {
  b: boolean;
  i: boolean;
  ul: boolean;
  sup: boolean;
  sub: boolean;
  /** Het lettertype (`\f`). */
  f: number;
  /** De grootte in halve punten (`\fs`). */
  fs: number;
}

type Bestemming = "tekst" | "weg" | "lijstteken" | "beeld" | "stijl" | "font" | "objklasse";

interface Groep {
  bestemming: Bestemming;
  teken: Teken;
  /** Hoeveel tekens na `\uN` overgeslagen worden. */
  uc: number;
  /** In een stijlgroep: het nummer van de stijl. */
  stijl?: number;
  /** Een `\*` is gezien en het volgende woord bepaalt of de groep meetelt. */
  ster?: boolean;
  /** Dit is de groep waarin de bestemming begon (de afbeelding of de stijl sluit daar). */
  eigenaar?: boolean;
  /** Dit is de groep van een ingesloten object. */
  object?: boolean;
}

interface Stuk extends Teken {
  tekst: string;
}

type TabSoort = "links" | "rechts" | "midden" | "decimaal";

interface TabStop {
  /** Plek in twips vanaf de linkermarge. */
  pos: number;
  soort: TabSoort;
  /** Opvulling tot de tab: "", ".", "-" of "_". */
  leider: string;
}

interface Alinea {
  stukken: Stuk[];
  /** De tekst van het opsommingsteken uit `\pntext` of `\listtext`. */
  lijstteken: string;
  /** Een lijst volgens `\ls` zonder eigen opsommingsteken. */
  lijstNr: number;
  niveau: number | null;
  inspringing: number;
  /** `\fi`: de eerste regel, in twips ten opzichte van `\li`. */
  eersteRegel: number;
  kop: number;
  inTabel: boolean;
  uitlijning: "links" | "midden" | "rechts";
  tabs: TabStop[];
  randBoven: boolean;
  randOnder: boolean;
  paginaVoor: boolean;
}

type Blok =
  | { soort: "alinea"; md: string; uitlijning: Alinea["uitlijning"] }
  | { soort: "kop"; niveau: number; md: string }
  | { soort: "lijst"; genummerd: boolean; nummer: number; niveau: number; lijstNr: number; md: string }
  | { soort: "tabel"; rijen: string[][] }
  | { soort: "vast"; regels: string[]; breedte: number }
  | { soort: "leeg" }
  | { soort: "lijn" }
  | { soort: "pagina" };

const LEEG_TEKEN: Teken = { b: false, i: false, ul: false, sup: false, sub: false, f: 0, fs: 24 };

const zelfdeOpmaak = (a: Teken, b: Teken) => a.b === b.b && a.i === b.i && a.ul === b.ul && a.sup === b.sup && a.sub === b.sub;

/** Escapes voor gewone tekst in Markdown: dan blijft het gewone tekst. */
function escape(tekst: string): string {
  return tekst.replace(/[\\`*_[\]<>|~&]/g, (t) => `\\${t}`);
}

/** Tekst in html: alleen de tekens die html anders leest. */
function html(tekst: string): string {
  return tekst.replace(/[&<>"]/g, (t) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[t]!);
}

/** Een tekst aan het begin van een regel die anders een kop, lijst of citaat wordt. */
function escapeBegin(md: string): string {
  return md.replace(/^(\s*)([#+=>-]|\d+[.)])/, (_, ws: string, t: string) => `${ws}${t.replace(/([#+=>.)-])$/, "\\$1")}`);
}

/** Een stuk tekst met zijn opmaak als html-tags. */
function metTags(kern: string, s: Teken): string {
  if (s.sub) kern = `<sub>${kern}</sub>`;
  if (s.sup) kern = `<sup>${kern}</sup>`;
  if (s.ul) kern = `<u>${kern}</u>`;
  if (s.i) kern = `<em>${kern}</em>`;
  if (s.b) kern = `<strong>${kern}</strong>`;
  return kern;
}

function stukkenNaarMd(stukken: Stuk[]): string {
  // Aaneengesloten stukken met dezelfde opmaak samenvoegen; een tab is hier een spatie.
  const samen: Stuk[] = [];
  for (const s of stukken) {
    const vorige = samen[samen.length - 1];
    const tekst = s.tekst.replace(/\t/g, " ");
    if (vorige && zelfdeOpmaak(vorige, s)) vorige.tekst += tekst;
    else samen.push({ ...s, tekst });
  }
  let uit = "";
  for (const s of samen) {
    // Een regeleinde staat als \n in de tekst; witruimte blijft buiten de tags.
    const delen = s.tekst.split("\n");
    uit += delen
      .map((deel) => {
        const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(deel)!;
        const kern = escape(m[2]);
        if (kern === "") return deel.replace(/\s+/g, " ");
        return `${m[1] ? " " : ""}${metTags(kern, s)}${m[3] ? " " : ""}`;
      })
      .join("<br>");
  }
  return uit.replace(/ {2,}/g, " ").trim();
}

/** De tekens 0x80–0x9F van codepagina 1252; de rest is gelijk aan Latin-1. */
const CP1252_80 = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";

/** Codepagina 1252 met de hand: niet elke omgeving decodeert 0x80–0x9F goed. */
const CP1252 = { decode: (b: Uint8Array) => Array.from(b, (c) => (c >= 0x80 && c <= 0x9f ? CP1252_80[c - 0x80] : String.fromCharCode(c))).join("") };

/** Een decoder voor de codepagina van het bestand; 1252 als die onbekend is. */
function decoderVoor(codepagina: number): { decode: (b: Uint8Array) => string } {
  if (codepagina === 1252) return CP1252;
  try {
    return new TextDecoder(codepagina === 65001 ? "utf-8" : `windows-${codepagina}`);
  } catch {
    return CP1252;
  }
}

/** Een getal met de lijstnummering ("3." of "3)") of een opsommingsteken. */
function leesLijstteken(teken: string): { genummerd: boolean; nummer: number } {
  const m = /^\(?(\d+)[.)]?$/.exec(teken.trim());
  return m ? { genummerd: true, nummer: Number(m[1]) } : { genummerd: false, nummer: 0 };
}

/** De plek van het decimaalteken in een getal, of -1. */
function decimaalPlek(tekst: string): number {
  const m = /\d[.,]\d/.exec(tekst);
  return m ? m.index + 1 : -1;
}

/**
 * De regels van een alinea met uitgelijnde tekst, met de tabs als spaties. Elke
 * regel is html: de tekst met zijn opmaak, zonder escapes van Markdown.
 * `tekenbreedte` geeft de breedte van één teken in twips voor een grootte (`\fs`).
 */
function vasteRegels(a: Alinea, standaardTab: (tekenTwips: number) => number): { regels: string[]; breedte: number } {
  const fs = a.stukken.find((s) => s.tekst.trim() !== "")?.fs ?? 24;
  // Een teken in een vast lettertype is ongeveer 0,6 em breed; fs is in halve punten.
  const tw = Math.max(1, 6 * fs);
  const tabTekens = Math.max(1, standaardTab(tw));
  const stops = a.tabs
    .map((t) => ({ ...t, kolom: Math.round(t.pos / tw) }))
    .sort((x, y) => x.kolom - y.kolom);

  // Per regel de tekens met hun opmaak.
  const regels: { c: string; t: Teken }[][] = [[]];
  for (const s of a.stukken) {
    for (const c of s.tekst) {
      if (c === "\n") regels.push([]);
      else regels[regels.length - 1].push({ c, t: s });
    }
  }

  const uit: string[] = [];
  let breedte = 0;
  regels.forEach((tekens, r) => {
    const inspring = Math.max(0, Math.round((a.inspringing + (r === 0 ? a.eersteRegel : 0)) / tw));
    const regel: { c: string; t: Teken }[] = Array.from({ length: inspring }, () => ({ c: " ", t: LEEG_TEKEN }));
    // De stukken tussen de tabs.
    const delen: (typeof tekens)[] = [[]];
    for (const k of tekens) {
      if (k.c === "\t") delen.push([]);
      else delen[delen.length - 1].push(k);
    }
    delen.forEach((deel, d) => {
      if (d > 0) {
        const plek = regel.length;
        const stop = stops.find((s) => s.kolom > plek);
        const kolom = stop?.kolom ?? (Math.floor(plek / tabTekens) + 1) * tabTekens;
        const soort = stop?.soort ?? "links";
        const tekst = deel.map((k) => k.c).join("");
        let begin = kolom;
        if (soort === "rechts") begin = kolom - tekst.length;
        else if (soort === "midden") begin = kolom - Math.floor(tekst.length / 2);
        else if (soort === "decimaal") {
          const p = decimaalPlek(tekst);
          begin = kolom - (p >= 0 ? p : tekst.length);
        }
        // Nooit over de tekst ervoor heen; na tekst minstens één spatie.
        begin = Math.max(begin, plek + (plek > inspring ? 1 : 0));
        const vul = stop?.leider || " ";
        for (let p = plek; p < begin; p++) regel.push({ c: p === begin - 1 && vul !== " " ? " " : vul, t: LEEG_TEKEN });
      }
      regel.push(...deel);
    });
    while (regel.length && regel[regel.length - 1].c === " ") regel.pop();
    breedte = Math.max(breedte, regel.length);
    // Als html, met de opmaak per groep tekens.
    let h = "";
    let i = 0;
    while (i < regel.length) {
      let j = i;
      while (j < regel.length && zelfdeOpmaak(regel[j].t, regel[i].t)) j++;
      const tekst = regel.slice(i, j).map((k) => k.c).join("");
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(tekst)!;
      h += m[2] ? `${m[1]}${metTags(html(m[2]), regel[i].t)}${m[3]}` : tekst;
      i = j;
    }
    uit.push(h);
  });
  return { regels: uit, breedte };
}

export function rtfNaarMarkdown(invoer: Uint8Array | string): RtfUitkomst {
  // Elke byte wordt één teken; `\'hh` en hoge bytes gaan door de codepagina.
  const s = typeof invoer === "string" ? invoer : Array.from(invoer, (b) => String.fromCharCode(b)).join("");
  let decoder = decoderVoor(1252);
  const beelden: Record<string, string> = {};
  const meldingen: string[] = [];
  const blokken: Blok[] = [];
  const stijlKoppen = new Map<number, number>();
  /** Html voor in de tekst (afbeelding, melding): het merkteken in de tekst is het nummer. */
  const invoegsels: string[] = [];
  /** Meldingen bovenaan het blad: kop- en voetteksten, voetnoten, kolommen. */
  const bovenaan = new Map<string, Record<string, string>>();

  // De fonttabel: welke lettertypen een vaste tekenbreedte hebben.
  const vasteFonts = new Set<number>();
  let font = { nr: -1, vast: false, naam: "" };
  let deff = 0;
  let deftab = 0;

  const stapel: Groep[] = [];
  let groep: Groep = { bestemming: "tekst", teken: { ...LEEG_TEKEN }, uc: 1 };
  let overslaan = 0;
  let bytes: number[] = [];

  const nieuweAlinea = (): Alinea => ({
    stukken: [], lijstteken: "", lijstNr: 0, niveau: null, inspringing: 0, eersteRegel: 0, kop: 0, inTabel: false,
    uitlijning: "links", tabs: [], randBoven: false, randOnder: false, paginaVoor: false,
  });
  let alinea = nieuweAlinea();
  // Eigenschappen van de alinea blijven tot \pard; het opsommingsteken en de tekst niet.
  let alineaStijl = 0;
  // De tabstop in opbouw: soort en opvulling komen vóór `\tx`.
  let tabSoort: TabSoort = "links";
  let tabLeider = "";
  // Welke rand de woorden na `\brdrt` of `\brdrb` gelden.
  let rand: "boven" | "onder" | null = null;
  // De randen van de vorige alinea, en waar zijn lijn eronder staat: een reeks alinea's met dezelfde rand krijgt één lijn.
  let vorigeRand = { boven: false, onder: false, lijnOnder: -1 };

  let tabelRij: string[] = [];
  let tabelRijen: string[][] = [];
  let celTekst: string[] = [];

  // Afbeelding in opbouw.
  let pict: Pict = leegPict();
  let beeldHex: string[] = [];
  let beeldBin: number[] = [];
  // Ingesloten objecten in opbouw, van buiten naar binnen.
  const objecten: { klasse: string; inhoud: boolean }[] = [];
  // Stijl in opbouw.
  let stijlNaam = "";

  const invoegsel = (h: string) => {
    invoegsels.push(h);
    return `\u0000${invoegsels.length - 1}\u0000`;
  };

  const lettertypeKlaar = () => {
    if (font.nr >= 0 && (font.vast || VAST_LETTERTYPE.test(font.naam))) vasteFonts.add(font.nr);
    font = { nr: -1, vast: false, naam: "" };
  };

  const voegTekstToe = (tekst: string) => {
    if (tekst === "") return;
    if (groep.bestemming === "lijstteken") {
      alinea.lijstteken += tekst;
      return;
    }
    if (groep.bestemming === "stijl") {
      stijlNaam += tekst;
      return;
    }
    if (groep.bestemming === "font") {
      for (const c of tekst) {
        if (c === ";") lettertypeKlaar();
        else font.naam += c;
      }
      return;
    }
    if (groep.bestemming === "objklasse") {
      if (objecten.length) objecten[objecten.length - 1].klasse += tekst;
      return;
    }
    if (groep.bestemming !== "tekst") return;
    if (objecten.length && tekst.trim()) objecten[objecten.length - 1].inhoud = true;
    const laatste = alinea.stukken[alinea.stukken.length - 1];
    const t = groep.teken;
    if (laatste && zelfdeOpmaak(laatste, t) && laatste.f === t.f && laatste.fs === t.fs) laatste.tekst += tekst;
    else alinea.stukken.push({ ...t, tekst });
  };

  const spoelBytes = () => {
    if (bytes.length === 0) return;
    const tekst = decoder.decode(new Uint8Array(bytes));
    bytes = [];
    voegTekstToe(tekst);
  };

  /** Een stuk html in de lopende tekst, buiten de opmaak. */
  const voegInvoegselToe = (h: string) => {
    voorTekst();
    alinea.stukken.push({ ...LEEG_TEKEN, tekst: invoegsel(h) });
    if (objecten.length) objecten[objecten.length - 1].inhoud = true;
  };

  /** Een melding in de lopende tekst: wat niet weer te geven is. */
  const voegMeldingToe = (soort: string, waarden: Record<string, string>, tekst: string) => {
    const attr = Object.entries(waarden).map(([k, v]) => ` data-${k}="${html(v)}"`).join("");
    voegInvoegselToe(`<span class="rtf-melding" data-rtf-melding="${soort}"${attr}>${html(tekst)}</span>`);
  };

  /** Het niveau van een lijstalinea: `\ilvl`, anders uit de inspringing (360 twips per stap). */
  const niveauVan = (a: Alinea) => Math.max(0, Math.min(6, a.niveau ?? Math.round(a.inspringing / 360) - 1));

  /** Is deze alinea uitgelijnde tekst (zie de uitleg bovenaan)? */
  const isVast = (a: Alinea): boolean => {
    const tekst = a.stukken.map((x) => x.tekst).join("");
    if (tekst.includes("\u0000") || tekst.trim() === "") return false;
    const regels = tekst.split("\n");
    const allesVast = a.stukken.every((x) => x.tekst.trim() === "" || vasteFonts.has(x.f));
    if (allesVast && regels.every((r) => r.length <= MAX_VASTE_REGEL)) return true;
    if (a.tabs.length > 0 && tekst.includes("\t")) return true;
    if (regels.some((r) => (r.match(/\t/g)?.length ?? 0) >= 2)) return true;
    return /\S {3,}\S/.test(tekst);
  };

  const standaardTab = (tw: number) => (deftab > 0 ? Math.round(deftab / tw) : 8);

  const sluitAlinea = () => {
    spoelBytes();
    const a = alinea;
    const md = stukkenNaarMd(a.stukken);
    if (a.inTabel) {
      if (md) celTekst.push(md);
    } else {
      if (md || a.randBoven || a.randOnder || a.paginaVoor) voorTekst();
      if (a.paginaVoor) blokken.push({ soort: "pagina" });
      // Een lijn boven, tenzij de alinea ervoor dezelfde rand had: dan is het één kader.
      if (a.randBoven && !vorigeRand.boven) blokken.push({ soort: "lijn" });
      if (a.lijstteken.trim() !== "" || a.lijstNr > 0) {
        const { genummerd, nummer } = leesLijstteken(a.lijstteken);
        if (md) blokken.push({ soort: "lijst", genummerd, nummer, niveau: niveauVan(a), lijstNr: a.lijstNr, md });
      } else if (md) {
        const kop = a.kop || stijlKoppen.get(alineaStijl) || 0;
        if (kop > 0) blokken.push({ soort: "kop", niveau: Math.min(kop, 6), md });
        else if (isVast(a)) blokken.push({ soort: "vast", ...vasteRegels(a, standaardTab) });
        else blokken.push({ soort: "alinea", md: escapeBegin(md), uitlijning: a.uitlijning });
      } else blokken.push({ soort: "leeg" });
      // Eén lijn onder een reeks alinea's met dezelfde rand: de vorige lijn vervalt.
      if (a.randOnder) {
        if (vorigeRand.onder && vorigeRand.lijnOnder >= 0 && blokken[vorigeRand.lijnOnder]?.soort === "lijn") blokken.splice(vorigeRand.lijnOnder, 1);
        blokken.push({ soort: "lijn" });
      }
      vorigeRand = { boven: a.randBoven, onder: a.randOnder, lijnOnder: a.randOnder ? blokken.length - 1 : -1 };
    }
    alinea = nieuweAlinea();
    for (const k of ["niveau", "inspringing", "eersteRegel", "kop", "inTabel", "lijstNr", "uitlijning", "randBoven", "randOnder", "paginaVoor"] as const) {
      (alinea as unknown as Record<string, unknown>)[k] = a[k];
    }
    alinea.tabs = a.tabs;
  };

  const sluitCel = () => {
    sluitAlinea();
    tabelRij.push(celTekst.join("<br>"));
    celTekst = [];
  };

  const sluitRij = () => {
    if (alinea.stukken.length > 0) sluitCel();
    if (tabelRij.length > 0) tabelRijen.push(tabelRij);
    tabelRij = [];
  };

  const sluitTabel = () => {
    if (tabelRij.length > 0 || celTekst.length > 0) sluitRij();
    if (tabelRijen.length > 0) blokken.push({ soort: "tabel", rijen: tabelRijen });
    tabelRijen = [];
  };

  const sluitBeeld = () => {
    const hex = beeldHex.join("").replace(/[^0-9a-f]/gi, "");
    let data: Uint8Array;
    if (beeldBin.length > 0) data = new Uint8Array(beeldBin);
    else {
      data = new Uint8Array(Math.floor(hex.length / 2));
      for (let i = 0; i < data.length; i++) data[i] = parseInt(hex.slice(2 * i, 2 * i + 2), 16);
    }
    beeldHex = [];
    beeldBin = [];
    const p: Pict = { ...pict, bytes: data };
    pict = leegPict();
    // Alleen een afbeelding in de lopende tekst; niet een in een overgeslagen groep.
    if (stapel[stapel.length - 1]?.bestemming !== "tekst") return;
    const beeld = pictNaarBeeld(p);
    if (!beeld) {
      meldingen.push(`beeld:${p.soort === "dib" || p.soort === "wbitmap" ? "bmp" : p.soort}`);
      const formaat = formaatNaam(p.soort);
      const kb = String(Math.max(1, Math.round(data.length / 1024)));
      voegMeldingToe("beeld", { formaat, kb }, `Tekening (${formaat}, ${kb} kB) kon niet worden weergegeven.`);
      return;
    }
    const nr = Object.keys(beelden).length + 1;
    const naam = `rtf-beeld-${nr}.${beeld.ext}`;
    beelden[naam] = beeld.dataUrl;
    // Met een maat uit het bestand als html, anders als Markdown.
    voegInvoegselToe(beeld.breedteMm ? `<img src="${naam}" alt="" style="width:${beeld.breedteMm}mm">` : `![](${naam})`);
  };

  const sluitObject = () => {
    const o = objecten.pop();
    if (!o || o.inhoud) return;
    meldingen.push("object");
    const klasse = o.klasse.replace(/;\s*$/, "").trim();
    voegMeldingToe("object", klasse ? { klasse } : {}, `Ingesloten object${klasse ? ` (${klasse})` : ""} kon niet worden weergegeven.`);
  };

  const sluitStijl = () => {
    const naam = stijlNaam.replace(/;\s*$/, "").trim();
    stijlNaam = "";
    const m = /^(?:heading|kop)\s*(\d)$/i.exec(naam);
    if (m && groep.stijl !== undefined) stijlKoppen.set(groep.stijl, Number(m[1]));
  };

  const pagina = () => {
    if (alinea.inTabel) return;
    voorTekst();
    blokken.push({ soort: "pagina" });
  };

  const woord = (naam: string, param: number | null) => {
    // Na `\*`: alleen bekende groepen lezen.
    if (groep.ster) {
      groep.ster = false;
      if (!STER_TOCH.has(naam)) {
        groep.bestemming = "weg";
        return;
      }
    }
    if (groep.bestemming === "weg") return;
    if (KOP_VOET.has(naam)) bovenaan.set("kopvoet", {});
    else if (naam === "footnote") bovenaan.set("voetnoten", {});
    if (OVERSLAAN.has(naam)) {
      spoelBytes();
      groep.bestemming = "weg";
      return;
    }
    if (naam === "fonttbl") {
      groep.bestemming = "font";
      return;
    }
    if (groep.bestemming === "font") {
      if (naam === "f" && param !== null) font = { nr: param, vast: false, naam: "" };
      else if (naam === "fmodern" || (naam === "fprq" && param === 1)) font.vast = true;
      return;
    }
    if (naam === "stylesheet") {
      groep.bestemming = "stijl";
      return;
    }
    if (groep.bestemming === "stijl") {
      if (naam === "s" && param !== null) {
        groep.stijl = param;
        groep.eigenaar = true;
      }
      return;
    }
    if (naam === "objclass") {
      groep.bestemming = "objklasse";
      return;
    }
    if (naam === "object" && groep.bestemming === "tekst") {
      spoelBytes();
      groep.object = true;
      objecten.push({ klasse: "", inhoud: false });
      return;
    }
    if (naam === "pict") {
      spoelBytes();
      groep.bestemming = "beeld";
      groep.eigenaar = true;
      pict = leegPict();
      beeldHex = [];
      beeldBin = [];
      return;
    }
    if (groep.bestemming === "beeld") {
      const soort: Record<string, PictSoort> = {
        pngblip: "png", jpegblip: "jpeg", emfblip: "emf", wmetafile: "wmf", dibitmap: "dib", wbitmap: "wbitmap", macpict: "pict", pmmetafile: "onbekend",
      };
      if (soort[naam]) pict.soort = soort[naam];
      const n = param ?? 0;
      if (naam === "picw") pict.picw = n;
      else if (naam === "pich") pict.pich = n;
      else if (naam === "picwgoal") pict.goalw = n;
      else if (naam === "pichgoal") pict.goalh = n;
      else if (naam === "picscalex") pict.schaalx = n;
      else if (naam === "picscaley") pict.schaaly = n;
      else if (naam === "wbmbitspixel") pict.bitsPixel = n;
      else if (naam === "wbmwidthbytes") pict.breedteBytes = n;
      return;
    }
    if (naam === "pntext" || naam === "listtext") {
      spoelBytes();
      groep.bestemming = "lijstteken";
      return;
    }
    if (naam === "ansicpg" && param !== null) {
      decoder = decoderVoor(param);
      return;
    }
    if (naam === "deff" && param !== null) {
      deff = param;
      groep.teken.f = param;
      return;
    }
    if (naam === "deftab" && param !== null) {
      deftab = param;
      return;
    }
    if (naam === "cols" && (param ?? 1) > 1) {
      bovenaan.set("kolommen", { aantal: String(param) });
      return;
    }
    if (naam === "uc" && param !== null) {
      groep.uc = Math.max(0, param);
      return;
    }
    if (naam === "u" && param !== null) {
      spoelBytes();
      voorTekst();
      voegTekstToe(String.fromCharCode(param < 0 ? param + 65536 : param));
      overslaan = groep.uc;
      return;
    }
    const aan = param !== 0;
    switch (naam) {
      case "b": spoelBytes(); groep.teken.b = aan; return;
      case "i": spoelBytes(); groep.teken.i = aan; return;
      case "ul": spoelBytes(); groep.teken.ul = aan; return;
      case "ulnone": spoelBytes(); groep.teken.ul = false; return;
      case "super": spoelBytes(); groep.teken.sup = true; groep.teken.sub = false; return;
      case "sub": spoelBytes(); groep.teken.sub = true; groep.teken.sup = false; return;
      case "nosupersub": spoelBytes(); groep.teken.sup = false; groep.teken.sub = false; return;
      case "plain": spoelBytes(); groep.teken = { ...LEEG_TEKEN, f: deff }; return;
      case "f": spoelBytes(); groep.teken.f = param ?? deff; return;
      case "fs": spoelBytes(); groep.teken.fs = param ?? 24; return;
    }
    if (groep.bestemming === "lijstteken") {
      if (naam === "tab") return;
      if (SYMBOLEN[naam] !== undefined) voegTekstToe(SYMBOLEN[naam]);
      return;
    }
    if (groep.bestemming !== "tekst") return;
    switch (naam) {
      // In een cel: een nieuwe regel in dezelfde cel (sluitAlinea zet hem bij de cel).
      case "par":
      case "sect":
        sluitAlinea();
        return;
      case "page":
        sluitAlinea();
        pagina();
        return;
      case "pard":
        // Een tabel eindigt pas bij tekst zonder \intbl ervoor; na \pard volgt dat vaak nog.
        spoelBytes();
        alinea.niveau = null;
        alinea.inspringing = 0;
        alinea.eersteRegel = 0;
        alinea.kop = 0;
        alinea.inTabel = false;
        alinea.lijstNr = 0;
        alinea.uitlijning = "links";
        alinea.tabs = [];
        alinea.randBoven = false;
        alinea.randOnder = false;
        alinea.paginaVoor = false;
        alineaStijl = 0;
        tabSoort = "links";
        tabLeider = "";
        rand = null;
        return;
      case "intbl": alinea.inTabel = true; return;
      case "cell": case "nestcell": sluitCel(); return;
      case "row": case "nestrow": sluitRij(); return;
      case "ilvl": alinea.niveau = param ?? 0; return;
      case "li": alinea.inspringing = param ?? 0; return;
      case "fi": alinea.eersteRegel = param ?? 0; return;
      case "ls": alinea.lijstNr = Math.max(0, param ?? 0); return;
      case "outlinelevel": alinea.kop = (param ?? 0) + 1; return;
      case "s": alineaStijl = param ?? 0; return;
      case "ql": case "qj": alinea.uitlijning = "links"; return;
      case "qc": alinea.uitlijning = "midden"; return;
      case "qr": alinea.uitlijning = "rechts"; return;
      case "pagebb": alinea.paginaVoor = true; return;
      case "tqr": tabSoort = "rechts"; return;
      case "tqc": tabSoort = "midden"; return;
      case "tqdec": tabSoort = "decimaal"; return;
      case "tldot": case "tlmdot": tabLeider = "."; return;
      case "tlhyph": tabLeider = "-"; return;
      case "tlul": case "tlth": case "tleq": tabLeider = naam === "tleq" ? "=" : "_"; return;
      case "tx":
        alinea.tabs = [...alinea.tabs, { pos: param ?? 0, soort: tabSoort, leider: tabLeider }];
        tabSoort = "links";
        tabLeider = "";
        return;
      case "brdrt": rand = "boven"; alinea.randBoven = true; return;
      case "brdrb": rand = "onder"; alinea.randOnder = true; return;
      case "box": rand = null; alinea.randBoven = true; alinea.randOnder = true; return;
      case "brdrl": case "brdrr": case "brdrbtw": case "brdrbar": rand = null; return;
      case "brdrnone": case "brdrnil":
        if (rand === "boven") alinea.randBoven = false;
        if (rand === "onder") alinea.randOnder = false;
        return;
      case "line": spoelBytes(); voegTekstToe("\n"); return;
      case "tab": spoelBytes(); voegTekstToe("\t"); return;
    }
    // Randen van een cel of rij gelden niet voor de alinea.
    if (/^(cl|tr)brdr/.test(naam)) {
      rand = null;
      return;
    }
    if (SYMBOLEN[naam] !== undefined) {
      spoelBytes();
      voegTekstToe(SYMBOLEN[naam]);
    }
  };

  // Tekst buiten een tabel sluit de tabel af.
  const voorTekst = () => {
    if (!alinea.inTabel && (tabelRijen.length > 0 || tabelRij.length > 0) && groep.bestemming === "tekst") sluitTabel();
  };

  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "{") {
      spoelBytes();
      // Elke stijl in de stijlenlijst heeft een eigen groep, met zijn naam aan het eind.
      if (groep.bestemming === "stijl") stijlNaam = "";
      stapel.push(groep);
      groep = { ...groep, teken: { ...groep.teken }, ster: false, eigenaar: false, object: false };
      i++;
      continue;
    }
    if (c === "}") {
      spoelBytes();
      if (groep.eigenaar && groep.bestemming === "beeld") sluitBeeld();
      if (groep.eigenaar && groep.bestemming === "stijl") sluitStijl();
      if (groep.bestemming === "font" && stapel[stapel.length - 1]?.bestemming === "font") lettertypeKlaar();
      const wasObject = groep.object;
      groep = stapel.pop() ?? groep;
      if (wasObject) sluitObject();
      i++;
      continue;
    }
    if (c === "\\") {
      const volgend = s[i + 1] ?? "";
      if (/[a-zA-Z]/.test(volgend)) {
        let j = i + 1;
        while (j < s.length && /[a-zA-Z]/.test(s[j]) && j - i <= 32) j++;
        const naam = s.slice(i + 1, j);
        let param: number | null = null;
        const m = /^-?\d{1,10}/.exec(s.slice(j, j + 11));
        if (m) {
          param = Number(m[0]);
          j += m[0].length;
        }
        if (s[j] === " ") j++;
        i = j;
        if (naam === "bin" && param !== null) {
          // Binaire gegevens: bij een afbeelding zijn dat de bytes, anders overslaan.
          const n = Math.max(0, param);
          if (groep.bestemming === "beeld") for (let k = i; k < Math.min(s.length, i + n); k++) beeldBin.push(s.charCodeAt(k) & 0xff);
          i += n;
          continue;
        }
        if (overslaan > 0 && naam !== "u") {
          // Een woord telt als één teken van de vervanging na \uN.
          overslaan--;
          continue;
        }
        woord(naam, param);
        continue;
      }
      if (volgend === "'") {
        const hex = s.slice(i + 2, i + 4);
        i += 4;
        if (overslaan > 0) {
          overslaan--;
          continue;
        }
        if (groep.bestemming === "beeld") continue;
        if (/^[0-9a-f]{2}$/i.test(hex)) {
          voorTekst();
          bytes.push(parseInt(hex, 16));
        }
        continue;
      }
      i += 2;
      if (volgend === "*") {
        groep.ster = true;
        continue;
      }
      if (overslaan > 0 && volgend !== "\\" && volgend !== "{" && volgend !== "}") {
        overslaan--;
        continue;
      }
      spoelBytes();
      if (volgend === "\\" || volgend === "{" || volgend === "}") {
        if (overslaan > 0) {
          overslaan--;
          continue;
        }
        voorTekst();
        voegTekstToe(volgend);
      } else if (volgend === "~") voegTekstToe(" ");
      else if (volgend === "_") voegTekstToe("-");
      else if (volgend === "\n" || volgend === "\r") woord("par", null);
      continue;
    }
    if (c === "\r" || c === "\n") {
      i++;
      continue;
    }
    if (groep.bestemming === "beeld") {
      // Hex-gegevens van de afbeelding, tot het volgende stuurteken.
      let j = i;
      while (j < s.length && s[j] !== "\\" && s[j] !== "{" && s[j] !== "}") j++;
      beeldHex.push(s.slice(i, j));
      i = j;
      continue;
    }
    if (overslaan > 0) {
      overslaan--;
      i++;
      continue;
    }
    if (groep.bestemming === "tekst" && c !== " ") voorTekst();
    const code = c.charCodeAt(0);
    if (code >= 0x80) bytes.push(code);
    else {
      spoelBytes();
      voegTekstToe(c);
    }
    i++;
  }
  spoelBytes();
  // Een afgebroken bestand: open objecten en de laatste alinea toch afsluiten.
  while (objecten.length) sluitObject();
  if (alinea.stukken.length > 0 || alinea.lijstteken) sluitAlinea();
  sluitTabel();
  for (const soort of bovenaan.keys()) meldingen.push(soort);

  const tekst = blokkenNaarMd(blokken, bovenaan).replace(/\u0000(\d+)\u0000/g, (_, n: string) => invoegsels[Number(n)] ?? "");
  return { tekst, beelden, meldingen: [...new Set(meldingen)] };
}

function leegPict(): Pict {
  return { soort: "onbekend", bytes: new Uint8Array(0), picw: 0, pich: 0, goalw: 0, goalh: 0, schaalx: 100, schaaly: 100, bitsPixel: 0, breedteBytes: 0 };
}

/** Een cel in een Markdown-tabel: geen regeleinden, en `|` als teken. */
function cel(md: string): string {
  return md.replace(/\n/g, " ").trim() || " ";
}

/**
 * De niveaus van een reeks lijstregels: de ondiepste wordt 0, en een regel gaat
 * ten hoogste één niveau dieper dan de vorige. Anders wordt een ingesprongen lijst
 * in Markdown een codeblok.
 */
function maakNiveausRecht(blokken: Blok[]): void {
  let i = 0;
  while (i < blokken.length) {
    if (blokken[i].soort !== "lijst") {
      i++;
      continue;
    }
    let j = i;
    const nr = (blokken[i] as Extract<Blok, { soort: "lijst" }>).lijstNr;
    while (j < blokken.length && blokken[j].soort === "lijst" && (blokken[j] as Extract<Blok, { soort: "lijst" }>).lijstNr === nr) j++;
    const reeks = blokken.slice(i, j) as Extract<Blok, { soort: "lijst" }>[];
    const min = Math.min(...reeks.map((b) => b.niveau));
    let vorige = -1;
    for (const b of reeks) {
      b.niveau = Math.min(b.niveau - min, vorige + 1);
      vorige = b.niveau;
    }
    i = j;
  }
}

/**
 * Voegt opeenvolgende blokken uitgelijnde tekst samen, met lege alinea's ertussen
 * als lege regels. Andere lege alinea's en een paginascheiding aan begin of eind
 * of direct na een andere vallen weg.
 */
function voegVastSamen(blokken: Blok[]): Blok[] {
  const uit: Blok[] = [];
  let leeg = 0;
  for (const b of blokken) {
    if (b.soort === "leeg") {
      leeg++;
      continue;
    }
    const vorige = uit[uit.length - 1];
    if (b.soort === "vast" && vorige?.soort === "vast") {
      vorige.regels.push(...Array.from({ length: leeg }, () => ""), ...b.regels);
      vorige.breedte = Math.max(vorige.breedte, b.breedte);
    } else if (b.soort === "pagina") {
      if (vorige && vorige.soort !== "pagina") uit.push(b);
    } else uit.push(b.soort === "vast" ? { ...b, regels: [...b.regels] } : b);
    leeg = 0;
  }
  while (uit[uit.length - 1]?.soort === "pagina") uit.pop();
  return uit;
}

/** De teksten van de meldingen bovenaan, in het Nederlands; de app zet ze in zijn taal. */
function meldingBovenaan(soort: string, waarden: Record<string, string>): string {
  const tekst = soort === "kopvoet"
    ? "Kop- en voetteksten uit het bestand zijn niet overgenomen."
    : soort === "voetnoten"
      ? "Voetnoten uit het bestand zijn niet overgenomen."
      : `De tekst stond in ${waarden.aantal} kolommen; hier staat hij in één kolom.`;
  const attr = Object.entries(waarden).map(([k, v]) => ` data-${k}="${html(v)}"`).join("");
  return `<div class="rtf-melding" data-rtf-melding="${soort}"${attr}>${html(tekst)}</div>`;
}

function blokkenNaarMd(alle: Blok[], bovenaan: Map<string, Record<string, string>>): string {
  maakNiveausRecht(alle);
  const blokken = voegVastSamen(alle);
  const regels: string[] = [];
  for (const [soort, waarden] of bovenaan) {
    if (regels.length > 0) regels.push("\n\n");
    regels.push(meldingBovenaan(soort, waarden));
  }
  let vorige: Blok | undefined;
  for (const b of blokken) {
    // Regels van dezelfde lijst onder elkaar; een andere lijst begint na een witregel.
    const losVanVorige = !(vorige?.soort === "lijst" && b.soort === "lijst" && vorige.lijstNr === b.lijstNr);
    let md: string;
    if (b.soort === "alinea") {
      // Midden of rechts: een html-blok om de alinea, met witregels zodat de Markdown erin blijft werken.
      md = b.uitlijning === "links" ? b.md : `<div class="rtf-${b.uitlijning}">\n\n${b.md}\n\n</div>`;
    } else if (b.soort === "kop") md = `${"#".repeat(b.niveau)} ${b.md}`;
    else if (b.soort === "lijst") {
      const teken = b.genummerd ? `${b.nummer}.` : "-";
      md = `${"    ".repeat(b.niveau)}${teken} ${b.md}`;
    } else if (b.soort === "vast") {
      // Een html-blok zonder lege regels: Markdown laat de inhoud dan zoals hij is.
      md = [`<div class="rtf-vast" style="--rtf-tekens:${Math.max(1, b.breedte)}">`, ...b.regels.map((r) => `<div class="rtf-regel">${r}</div>`), "</div>"].join("\n");
    } else if (b.soort === "lijn") md = '<hr class="rtf-lijn">';
    else if (b.soort === "pagina") md = '<div class="rtf-pagina" data-rtf-melding="pagina"></div>';
    else if (b.soort === "tabel") {
      const breedte = Math.max(...b.rijen.map((r) => r.length));
      const rij = (r: string[]) => `| ${Array.from({ length: breedte }, (_, k) => cel(r[k] ?? "")).join(" | ")} |`;
      const [kop, ...rest] = b.rijen;
      md = [rij(kop), `|${" --- |".repeat(breedte)}`, ...rest.map(rij)].join("\n");
    } else continue;
    if (regels.length > 0) regels.push(losVanVorige ? "\n\n" : "\n");
    regels.push(md);
    vorige = b;
  }
  return `${regels.join("")}\n`.replace(/^\n+/, "");
}
