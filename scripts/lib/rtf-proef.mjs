/**
 * Maakt eenvoudige proeftekeningen als WMF en EMF, en een proef-RTF met
 * rekenuitvoer eromheen. Voor scripts/check-rtf-uitvoer.mjs en om met de hand te
 * bekijken. Alles is zelf gemaakt; er zit geen uitvoer van een bestaand project in.
 *
 * De tekening is een ligger op twee steunpunten met een verdeelde last, een maatlijn
 * en tekst. Alles met de gangbare records: venster, pen, penseel, lijnen,
 * polylijn, veelhoek, rechthoek, ellips en tekst.
 */

/**
 * De kolomtabel in een vast lettertype, uitgelijnd met spaties. De controle kijkt
 * of deze regels na het inlezen letterlijk zo terugkomen.
 */
export const KOLOMREGELS = [
  " Nr  Profiel      A [mm2]     Iy [mm4]     Wy [mm3]   UC",
  " --  ---------  ---------  -----------  -----------  ----",
  "  1  HEA 200         5383    3,692E+07    3,886E+05  0,63",
  "  2  HEA 220         6434    5,410E+07    5,150E+05  0,91",
  "  3  HEB 200         7808    5,696E+07    5,696E+05  0,94",
  "",
  " Maatgevend: profiel 3, UC = 0,94 < 1,00  -> voldoet",
];

/** De rijen van de tabel met tabs: label, dan rechts, decimaal en rechts uitgelijnd. */
export const TABRIJEN = [
  ["Combinatie", "M_Ed [kNm]", "V_Ed [kN]", "UC"],
  ["BGT 1", "45,0", "30,25", "0,63"],
  ["BGT 2", "112,5", "7,5", "0,91"],
  ["BGT 3 (brand)", "8,25", "112,125", "0,94"],
];

/** Tabstops voor TABRIJEN in twips (10 pt: 120 twips per teken), en de kolommen die dat geeft. */
export const TABSTOPS = String.raw`\tqr\tx3600\tqdec\tx5400\tqr\tx7200`;
export const TABKOLOMMEN = { rechts: 30, decimaal: 45, rechts2: 60 };

const rtfTekst = (s) => s.replace(/[\\{}]/g, (c) => `\\${c}`);

/**
 * Een RTF-bestand zoals rekenuitvoer eruitziet: kop- en voettekst, een titel in
 * het midden, scheidingslijnen, een kolomtabel in een vast lettertype, een tabel
 * met tabs, een opvulling met puntjes, een pagina-einde, een WMF- en een
 * EMF-tekening, een ingesloten object met en zonder `\result`, een DIB en een
 * tekening in een formaat dat niet om te zetten is.
 */
export function maakRekenuitvoerRtf() {
  const wmf = hex(maakWmf());
  const emf = hex(maakEmf());
  const regels = [];
  const r = (s) => regels.push(s);
  r(String.raw`{\rtf1\ansi\ansicpg1252\deff0\deftab720`);
  r(String.raw`{\fonttbl{\f0\fswiss\fcharset0 Arial;}{\f1\fmodern\fprq1\fcharset0 Courier New;}{\f2\fnil\fcharset0 Lucida Console;}}`);
  r(String.raw`{\colortbl;\red0\green0\blue0;}`);
  r(String.raw`\paperw11906\paperh16838\margl1134\margr1134\margt1134\margb1134`);
  r(String.raw`{\header \pard\qr\f0\fs16 Proefproject rekenuitvoer\par}`);
  r(String.raw`{\footer \pard\qc\f0\fs16 Pagina {\field{\*\fldinst PAGE}{\fldrslt 1}}\par}`);
  r(String.raw`\pard\qc\f0\fs32\b Berekening ligger L1\b0\par`);
  r(String.raw`\pard\qr\f0\fs20\i Datum: 30-11-2026\i0\par`);
  r(String.raw`\pard\brdrb\brdrs\brdrw15\brsp20\f0\fs20\par`);
  r(String.raw`\pard\f0\fs20 Uitgangspunten: staal S235, gevolgklasse CC2.\par`);
  r(String.raw`\pard\tldot\tx6000\f0\fs20 Eigen gewicht\tab 2,50 kN/m\par`);
  r(String.raw`\pard\brdrt\brdrs\brdrw10\f0\fs20\par`);
  // Lettertype 2 is alleen aan zijn naam als vast te herkennen.
  r(String.raw`\pard\f2\fs20{\b Profielkeuze}\par`);
  for (const regel of KOLOMREGELS) r(String.raw`\pard\f1\fs20 ` + rtfTekst(regel) + String.raw`\par`);
  r(String.raw`\pard\f0\fs20\par`);
  for (const rij of TABRIJEN) r(String.raw`\pard` + TABSTOPS + String.raw`\f0\fs20 ` + rij.map(rtfTekst).join(String.raw`\tab `) + String.raw`\par`);
  r(String.raw`\pard\brdrb\brdrs\brdrw10\f0\fs20\par`);
  r(String.raw`\page`);
  r(String.raw`\pard\f0\fs20 Tekening als WMF:\par`);
  r(String.raw`\pard{\pict\wmetafile8\picw10000\pich5000\picwgoal5670\pichgoal2835 ` + wmf + String.raw`}\par`);
  r(String.raw`\pard\f0\fs20 Tekening als EMF, met een WMF als alternatief:\par`);
  r(String.raw`\pard{\*\shppict{\pict\emfblip\picw10000\pich5000\picwgoal5670\pichgoal2835 ` + emf + String.raw`}}{\nonshppict{\pict\wmetafile8\picw10000\pich5000 ` + wmf + String.raw`}}\par`);
  r(String.raw`\pard\f0\fs20 Ingesloten object met een afbeelding als uitkomst:\par`);
  r(String.raw`\pard{\object\objemb{\*\objclass Proef.Tekening}\objw5670\objh2835{\*\objdata 01050000020000000000}{\result{\pict\wmetafile8\picw10000\pich5000\picwgoal4536\pichgoal2268 ` + wmf + String.raw`}}}\par`);
  r(String.raw`\pard\f0\fs20 Kleine bitmap (DIB): {\pict\dibitmap0\picw2\pich2\picwgoal600\pichgoal600 ` + hex(maakDib()) + String.raw`}\par`);
  r(String.raw`\pard\f0\fs20 Ingesloten object zonder uitkomst:\par`);
  r(String.raw`\pard{\object\objemb{\*\objclass Proef.Grafiek}{\*\objdata 0105000002000000}}\par`);
  r(String.raw`\pard\f0\fs20 Tekening in een formaat dat niet om te zetten is:\par`);
  r(String.raw`\pard{\pict\macpict\picw100\pich100 ` + "00".repeat(12 * 1024) + String.raw`}\par`);
  r("}");
  return regels.join("\r\n");
}

/** Een schrijver voor kleine binaire bestanden in little-endian. */
class Bytes {
  constructor() {
    this.b = [];
  }
  u8(v) { this.b.push(v & 0xff); return this; }
  u16(v) { return this.u8(v).u8(v >> 8); }
  i16(v) { return this.u16(v < 0 ? v + 0x10000 : v); }
  u32(v) { return this.u16(v & 0xffff).u16((v >>> 16) & 0xffff); }
  i32(v) { return this.u32(v >>> 0); }
  f32(v) { const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, v, true); for (let i = 0; i < 4; i++) this.u8(d.getUint8(i)); return this; }
  bytes(a) { for (const x of a) this.u8(x); return this; }
  get lengte() { return this.b.length; }
  klaar() { return new Uint8Array(this.b); }
}

const RGB = (r, g, b) => r | (g << 8) | (b << 16);

/** De vormen van de ligger, in eenheden van een venster van 1000 × 500. */
function ligger() {
  return {
    venster: [1000, 500],
    lijnen: [
      // De ligger.
      { van: [100, 250], naar: [900, 250], dik: 8 },
      // Maatlijn met eindstrepen.
      { van: [100, 400], naar: [900, 400], dik: 2 },
      { van: [100, 380], naar: [100, 420], dik: 2 },
      { van: [900, 380], naar: [900, 420], dik: 2 },
    ],
    // Pijlen van de last, als polylijn.
    polylijnen: [100, 300, 500, 700, 900].map((x) => [[x, 130], [x, 240], [x - 10, 225], [x, 240], [x + 10, 225]]),
    // Twee steunpunten.
    veelhoeken: [
      [[100, 254], [70, 310], [130, 310]],
      [[900, 254], [870, 310], [930, 310]],
    ],
    rechthoek: [100, 110, 900, 130],
    ellips: [490, 240, 510, 260],
    teksten: [
      { tekst: "q = 5 kN/m", x: 440, y: 70 },
      { tekst: "L = 6,00 m", x: 440, y: 430 },
    ],
  };
}

// ── WMF ──────────────────────────────────────────────────────────────────────

/** Een WMF zonder plaatsbare kop, zoals een RTF-bestand hem in `\wmetafile8` zet. */
export function maakWmf({ plaatsbaar = false } = {}) {
  const t = ligger();
  const recs = [];
  const rec = (functie, woorden = []) => {
    const b = new Bytes().u32(3 + woorden.length).u16(functie);
    for (const w of woorden) b.u16(w & 0xffff);
    recs.push(b.klaar());
  };
  const tekstWoorden = (s) => {
    const bytes = [...s].map((c) => c.charCodeAt(0));
    if (bytes.length % 2) bytes.push(0);
    const w = [];
    for (let i = 0; i < bytes.length; i += 2) w.push(bytes[i] | (bytes[i + 1] << 8));
    return w;
  };
  rec(0x0103, [8]); // SETMAPMODE: anisotroop
  rec(0x020b, [0, 0]); // SETWINDOWORG y, x
  rec(0x020c, [t.venster[1], t.venster[0]]); // SETWINDOWEXT y, x
  rec(0x0102, [1]); // SETBKMODE: doorzichtig
  // Objecten: 0 dikke pen, 1 dunne pen, 2 penseel grijs, 3 lettertype.
  const pen = (dik, kleur) => rec(0x02fa, [0, dik, 0, kleur & 0xffff, kleur >>> 16]);
  pen(8, RGB(0, 0, 0));
  pen(2, RGB(0, 0, 160));
  const k = RGB(200, 200, 200);
  rec(0x02fc, [0, k & 0xffff, k >>> 16, 0]);
  const naam = [..."Arial"].map((c) => c.charCodeAt(0));
  const font = [...naam, 0];
  while (font.length < 32) font.push(0);
  const fontWoorden = [];
  // hoogte, breedte, escapement, orientatie, gewicht
  fontWoorden.push(-36 & 0xffff, 0, 0, 0, 400);
  // cursief, onderstreept | doorgehaald, tekenset | uitvoer, knip | kwaliteit, toonhoogte
  fontWoorden.push(0, 0, 0, 0);
  for (let i = 0; i < font.length; i += 2) fontWoorden.push(font[i] | (font[i + 1] << 8));
  rec(0x02fb, fontWoorden);
  const lijn = (l) => {
    rec(0x012d, [l.dik > 4 ? 0 : 1]);
    rec(0x0214, [l.van[1], l.van[0]]);
    rec(0x0213, [l.naar[1], l.naar[0]]);
  };
  t.lijnen.forEach(lijn);
  rec(0x012d, [1]);
  for (const p of t.polylijnen) rec(0x0325, [p.length, ...p.flat()]);
  rec(0x012d, [0]);
  rec(0x012d, [2]);
  for (const p of t.veelhoeken) rec(0x0324, [p.length, ...p.flat()]);
  const [l, b, r, o] = t.rechthoek;
  rec(0x041b, [o, r, b, l]);
  const [el, eb, er, eo] = t.ellips;
  rec(0x0418, [eo, er, eb, el]);
  rec(0x012d, [3]);
  rec(0x0209, [0, 0]); // SETTEXTCOLOR zwart
  for (const s of t.teksten) rec(0x0521, [s.tekst.length, ...tekstWoorden(s.tekst), s.y, s.x]);
  rec(0x0000);

  const inhoud = recs.reduce((n, x) => n + x.length, 0);
  const kop = new Bytes().u16(1).u16(9).u16(0x0300).u32((18 + inhoud) / 2).u16(4).u32(Math.max(...recs.map((x) => x.length / 2))).u16(0);
  const delen = [kop.klaar(), ...recs];
  if (plaatsbaar) {
    const p = new Bytes().u32(0x9ac6cdd7).u16(0).i16(0).i16(0).i16(t.venster[0]).i16(t.venster[1]).u16(576).u32(0);
    const woorden = p.klaar();
    let som = 0;
    for (let i = 0; i < 20; i += 2) som ^= woorden[i] | (woorden[i + 1] << 8);
    delen.unshift(new Uint8Array([...woorden, som & 0xff, som >> 8]));
  }
  return samen(delen);
}

// ── EMF ──────────────────────────────────────────────────────────────────────

export function maakEmf() {
  const t = ligger();
  const recs = [];
  const rec = (type, vul) => {
    const b = new Bytes();
    vul?.(b);
    while (b.lengte % 4) b.u8(0);
    recs.push(new Bytes().u32(type).u32(8 + b.lengte).bytes(b.klaar()).klaar());
  };
  rec(17, (b) => b.u32(8)); // SETMAPMODE anisotroop
  rec(9, (b) => b.i32(t.venster[0]).i32(t.venster[1])); // SETWINDOWEXTEX
  rec(10, (b) => b.i32(0).i32(0)); // SETWINDOWORGEX
  rec(11, (b) => b.i32(t.venster[0]).i32(t.venster[1])); // SETVIEWPORTEXTEX
  rec(12, (b) => b.i32(0).i32(0)); // SETVIEWPORTORGEX
  rec(18, (b) => b.u32(1)); // SETBKMODE doorzichtig
  rec(38, (b) => b.u32(1).u32(0).i32(8).i32(0).u32(RGB(0, 0, 0))); // CREATEPEN 1
  rec(38, (b) => b.u32(2).u32(0).i32(2).i32(0).u32(RGB(160, 0, 0))); // CREATEPEN 2
  rec(39, (b) => b.u32(3).u32(0).u32(RGB(200, 200, 200)).u32(0)); // CREATEBRUSHINDIRECT 3
  rec(82, (b) => {
    // EXTCREATEFONTINDIRECTW 4
    b.u32(4).i32(-36).i32(0).i32(0).i32(0).i32(400).u8(0).u8(0).u8(0).u8(0).u8(0).u8(0).u8(0).u8(0);
    const naam = [..."Arial"].map((c) => c.charCodeAt(0));
    for (let i = 0; i < 32; i++) b.u16(naam[i] ?? 0);
  });
  const kies = (n) => rec(37, (b) => b.u32(n));
  for (const l of t.lijnen) {
    kies(l.dik > 4 ? 1 : 2);
    rec(27, (b) => b.i32(l.van[0]).i32(l.van[1])); // MOVETOEX
    rec(54, (b) => b.i32(l.naar[0]).i32(l.naar[1])); // LINETO
  }
  kies(2);
  const grens = (b, p) => {
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    b.i32(Math.min(...xs)).i32(Math.min(...ys)).i32(Math.max(...xs)).i32(Math.max(...ys));
  };
  for (const p of t.polylijnen) rec(87, (b) => { grens(b, p); b.u32(p.length); for (const [x, y] of p) b.i16(x).i16(y); });
  kies(1);
  kies(3);
  for (const p of t.veelhoeken) rec(86, (b) => { grens(b, p); b.u32(p.length); for (const [x, y] of p) b.i16(x).i16(y); });
  rec(43, (b) => { for (const v of t.rechthoek) b.i32(v); }); // RECTANGLE
  rec(42, (b) => { for (const v of t.ellips) b.i32(v); }); // ELLIPSE
  kies(4);
  rec(24, (b) => b.u32(RGB(0, 0, 0))); // SETTEXTCOLOR
  for (const s of t.teksten) {
    rec(84, (b) => {
      // EXTTEXTOUTW: grens, grafische stand, schaal, dan de tekst.
      b.i32(0).i32(0).i32(-1).i32(-1).u32(1).f32(0).f32(0);
      const offTekst = 8 + 28 + 40;
      const lengte = s.tekst.length;
      const offDx = offTekst + Math.ceil((lengte * 2) / 4) * 4;
      b.i32(s.x).i32(s.y).u32(lengte).u32(offTekst).u32(0).i32(0).i32(0).i32(-1).i32(-1).u32(offDx);
      for (const c of s.tekst) b.u16(c.charCodeAt(0));
      while ((b.lengte + 8) % 4) b.u8(0);
      for (let i = 0; i < lengte; i++) b.u32(18);
    });
  }
  rec(14, (b) => b.u32(0).u32(16).u32(20)); // EOF
  const inhoud = recs.reduce((n, x) => n + x.length, 0);
  const kop = new Bytes()
    .u32(1).u32(88)
    .i32(0).i32(0).i32(t.venster[0]).i32(t.venster[1]) // grens in pixels
    .i32(0).i32(0).i32(10000).i32(5000) // kader in 0,01 mm
    .u32(0x464d4520).u32(0x10000).u32(88 + inhoud).u32(recs.length + 1).u16(5).u16(0)
    .u32(0).u32(0).u32(0)
    .i32(1000).i32(1000) // apparaat in pixels
    .i32(100).i32(100); // apparaat in mm
  return samen([kop.klaar(), ...recs]);
}

function samen(delen) {
  const uit = new Uint8Array(delen.reduce((n, x) => n + x.length, 0));
  let p = 0;
  for (const d of delen) {
    uit.set(d, p);
    p += d.length;
  }
  return uit;
}

export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").replace(/(.{128})/g, "$1\n");

/** Een DIB (BITMAPINFOHEADER en de pixels) van 2 × 2 in 24 bits, zoals `\dibitmap0`. */
export function maakDib() {
  const b = new Bytes().u32(40).i32(2).i32(2).u16(1).u16(24).u32(0).u32(16).i32(2835).i32(2835).u32(0).u32(0);
  // Van onder naar boven, elke rij op 4 bytes: blauw-groen-rood.
  b.bytes([0, 0, 255, 0, 255, 0, 0, 0]);
  b.bytes([255, 0, 0, 255, 255, 255, 0, 0]);
  return b.klaar();
}
