/**
 * Een afbeelding uit een RTF-bestand (`\pict`) als afbeelding voor een blad.
 *
 *   • PNG en JPEG gaan zoals ze zijn mee;
 *   • WMF en EMF (`\wmetafile`, `\emfblip`) worden SVG, getekend door de
 *     bibliotheek wmf-emf-renderer (MIT, zonder afhankelijkheden, zonder DOM);
 *   • een DIB (`\dibitmap`) krijgt de kop van een BMP-bestand;
 *   • een apparaatbitmap (`\wbitmap`) in 1, 24 of 32 bits wordt een BMP.
 *
 * Wat niet lukt, geeft null: de lezer zet dan een plaatsaanduiding in het blad.
 * Zonder DOM, zodat de controlescripts dit in Node laden.
 */
import { detectFileType, parseMetafile, renderToSvg } from "wmf-emf-renderer";

export type PictSoort = "png" | "jpeg" | "wmf" | "emf" | "dib" | "wbitmap" | "pict" | "onbekend";

export interface Pict {
  soort: PictSoort;
  bytes: Uint8Array;
  /** `\picw` en `\pich`: pixels bij een bitmap, 0,01 mm bij een metabestand. */
  picw: number;
  pich: number;
  /** `\picwgoal` en `\pichgoal`: de gewenste maat in twips. */
  goalw: number;
  goalh: number;
  /** `\picscalex` en `\picscaley` in procenten. */
  schaalx: number;
  schaaly: number;
  /** Bij `\wbitmap`: bits per pixel en bytes per rij. */
  bitsPixel: number;
  breedteBytes: number;
}

export interface RtfBeeld {
  /** De extensie van de naam in de tekst: png, jpg, svg of bmp. */
  ext: string;
  dataUrl: string;
  /** De breedte op papier in mm, als het bestand die geeft. */
  breedteMm?: number;
}

/** Geen enkel metabestand wordt groter dan dit in het blad. */
const MAX_SVG_TEKENS = 8 * 1024 * 1024;

export function bytesNaarBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** De naam van het formaat voor een melding: "EMF", "WMF", … */
export function formaatNaam(soort: PictSoort): string {
  return { png: "PNG", jpeg: "JPEG", wmf: "WMF", emf: "EMF", dib: "BMP", wbitmap: "BMP", pict: "PICT", onbekend: "?" }[soort];
}

/** De breedte in mm uit de gegevens van `\pict`. */
function breedteMm(p: Pict): number | undefined {
  const schaal = (p.schaalx || 100) / 100;
  if (p.goalw > 0) return (p.goalw / 56.6929) * schaal;
  if ((p.soort === "wmf" || p.soort === "emf") && p.picw > 0) return (p.picw / 100) * schaal;
  return undefined;
}

function hoogteMm(p: Pict): number | undefined {
  const schaal = (p.schaaly || 100) / 100;
  if (p.goalh > 0) return (p.goalh / 56.6929) * schaal;
  if ((p.soort === "wmf" || p.soort === "emf") && p.pich > 0) return (p.pich / 100) * schaal;
  return undefined;
}

/** Tekent een WMF of EMF als SVG; null als er niets te tekenen viel. */
export function metabestandNaarSvg(bytes: Uint8Array, maat?: { breedteMm?: number; hoogteMm?: number }): string | null {
  try {
    if (detectFileType(bytes) === "unknown") return null;
    const gelezen = parseMetafile(bytes);
    if (gelezen.error || gelezen.records.length === 0) return null;
    // Op 96 dpi; een SVG schaalt daarna vrij.
    const px = (mm: number | undefined, standaard: number) => (mm && mm > 0 ? Math.max(16, Math.round((mm * 96) / 25.4)) : standaard);
    const svg = renderToSvg(bytes, { viewWidth: px(maat?.breedteMm, 800), viewHeight: px(maat?.hoogteMm, 600) });
    if (svg.length > MAX_SVG_TEKENS) return null;
    // Alleen een achtergrond is geen tekening.
    if (!/<(path|text|line|polyline|polygon|ellipse|circle|image)\b/.test(svg)) return null;
    return svg;
  } catch {
    return null;
  }
}

/** Een BMP-bestand uit een DIB: de kop van 14 bytes ervoor. */
function dibNaarBmp(dib: Uint8Array): Uint8Array | null {
  if (dib.length < 40) return null;
  const d = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
  const kop = d.getUint32(0, true);
  if (kop < 12 || kop > dib.length) return null;
  const bits = kop === 12 ? d.getUint16(10, true) : d.getUint16(14, true);
  const compressie = kop >= 40 ? d.getUint32(16, true) : 0;
  const gebruikt = kop >= 40 ? d.getUint32(32, true) : 0;
  const kleuren = gebruikt || (bits <= 8 ? 1 << bits : 0);
  const maskers = kop === 40 && (compressie === 3 || compressie === 6) ? (compressie === 3 ? 12 : 16) : 0;
  const pixels = 14 + kop + maskers + kleuren * (kop === 12 ? 3 : 4);
  const uit = new Uint8Array(14 + dib.length);
  const v = new DataView(uit.buffer);
  uit[0] = 0x42;
  uit[1] = 0x4d;
  v.setUint32(2, uit.length, true);
  v.setUint32(10, pixels, true);
  uit.set(dib, 14);
  return uit;
}

/** Een apparaatbitmap (`\wbitmap`) als BMP; alleen 1, 24 en 32 bits. */
function apparaatNaarBmp(p: Pict): Uint8Array | null {
  const b = p.picw;
  const h = p.pich;
  const bits = p.bitsPixel || 1;
  if (!(b > 0 && h > 0) || ![1, 24, 32].includes(bits)) return null;
  const bron = p.breedteBytes || Math.ceil((b * bits) / 16) * 2;
  if (p.bytes.length < bron * h) return null;
  const rij = Math.ceil((b * bits) / 32) * 4;
  const palet = bits === 1 ? 8 : 0;
  const dib = new Uint8Array(40 + palet + rij * h);
  const v = new DataView(dib.buffer);
  v.setUint32(0, 40, true);
  v.setInt32(4, b, true);
  // Negatief: van boven naar onder, zoals de apparaatbitmap.
  v.setInt32(8, -h, true);
  v.setUint16(12, 1, true);
  v.setUint16(14, bits, true);
  v.setUint32(20, rij * h, true);
  if (bits === 1) dib.set([0, 0, 0, 0, 255, 255, 255, 0], 40);
  for (let y = 0; y < h; y++) dib.set(p.bytes.subarray(y * bron, y * bron + Math.min(bron, rij)), 40 + palet + y * rij);
  return dibNaarBmp(dib);
}

/** De afbeelding voor het blad, of null als het formaat niet om te zetten is. */
export function pictNaarBeeld(p: Pict): RtfBeeld | null {
  if (p.bytes.length < 4) return null;
  const breedte = breedteMm(p);
  const metBreedte = <T extends object>(b: T) => (breedte && breedte > 0 ? { ...b, breedteMm: Math.round(breedte * 10) / 10 } : b);
  switch (p.soort) {
    case "png":
      return metBreedte({ ext: "png", dataUrl: `data:image/png;base64,${bytesNaarBase64(p.bytes)}` });
    case "jpeg":
      return metBreedte({ ext: "jpg", dataUrl: `data:image/jpeg;base64,${bytesNaarBase64(p.bytes)}` });
    case "wmf":
    case "emf": {
      const svg = metabestandNaarSvg(p.bytes, { breedteMm: breedte, hoogteMm: hoogteMm(p) });
      if (!svg) return null;
      return metBreedte({ ext: "svg", dataUrl: `data:image/svg+xml;base64,${bytesNaarBase64(new TextEncoder().encode(svg))}` });
    }
    case "dib": {
      const bmp = dibNaarBmp(p.bytes);
      return bmp ? metBreedte({ ext: "bmp", dataUrl: `data:image/bmp;base64,${bytesNaarBase64(bmp)}` }) : null;
    }
    case "wbitmap": {
      const bmp = apparaatNaarBmp(p);
      return bmp ? metBreedte({ ext: "bmp", dataUrl: `data:image/bmp;base64,${bytesNaarBase64(bmp)}` }) : null;
    }
    default:
      return null;
  }
}
