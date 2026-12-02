import { useMemo } from "react";
import i18next, { type TFunction } from "i18next";
import { useProjectStore, type Exemplaar } from "../../../store/projectStore";
import { useBureauStore } from "../../../store/bureauProfiel";
import { projectScope, type ProjectGegevens } from "../../../store/projectGegevens";
import { evalOptiesVan } from "../../../store/projectEenheden";
import { projectBladVan } from "../../../store/projectBlad";
import { gebruikteSymbolen } from "../../../rapport/belastingBronnen";
import type { BeeldEenheden } from "../../calc/beeldEenheden";
import { useBeeldEenheden } from "../../calc/useBeeldEenheden";
import { OPENAEC_BUREAU, type BureauProfiel, type LokaleInvoer, type Rapport } from "../../../rapport/model";
import { lokaalVan, normkeuzeVan, type Normkeuze } from "../../../rapport/normen/keuze";
import { fmt, notatie } from "../../../rapport/normwaarden";
import {
  bijlageRegels,
  bijlagen as bijlagenVan,
  bladenInBijlage,
  bouwOpzet,
  inhoudsopgave,
  type Bijlage,
  type Blad,
  type Inhoudsregel,
  type Rapportknoop,
} from "../../../rapport/opzet";
import type { Invulwaarden } from "../../../rapport/invullen";
import { rekenBladDoor, zorgVoorKernstijlen } from "../../calc/bladDoorrekenen";
import { bladVoorOpzet } from "../../calc/bladSoorten";
import type { CanvasUitwerking } from "../../calc/canvasRekenen";
import type { Resultaat } from "../../calc/bladResultaat";
import { metToetsingen } from "../../../rekenen/toetsCache";
import { useToetsVersie } from "../../../rekenen/femToetsing";
import { useInvulteksten } from "../../calc/useTekstInvulling";
import { useInvulwaarden } from "../../calc/useTekstInvulling";
import { eersteDatum } from "../../../rapport/revisies";
import { STANDAARD_TW, vulKopvoet } from "../../../rapport/tw/blok";
import { bijschriften } from "../../../rapport/tw/nummering";
import { vulMarkdownIn } from "../../../rekenen/tekstInvulling";

/*
 * Alles wat de afdruk van het rapport nodig heeft, op één plek verzameld.
 *
 * De taal van de afdruk is rapport.taal, niet de taal van de app: de vaste woorden
 * (`t`), de getallen (`f`, `n`) en de rekenbladen volgen het rapport.
 *
 * Het afdrukvoorbeeld rendert <RapportAfdruk />, en die leest alleen via deze hook. Wat naar
 * de printer gaat, is een kopie van de vellen van dat voorbeeld (drukvellen.ts).
 */

/** Eén blad van het project, doorgerekend. */
export interface RapportBlad {
  ex: Exemplaar;
  html: string;
  resultaat: Resultaat;
  /** Bij een canvas-blad: de uitwerking per eenheid, met zijn positie. */
  eenheden?: CanvasUitwerking[];
}

export interface RapportWeergave {
  /** De taal van dit rapport op papier. */
  taal: string;
  /** Vaste woorden in rapport.taal: namespace "rapport". */
  t: TFunction<"rapport">;
  /** Een uitgerekend getal in de notatie van rapport.taal. */
  f: (v: number, dec: number, trim?: boolean) => string;
  /** Een getypt getal in de notatie van rapport.taal (notatie in normwaarden.ts). */
  n: (s: string) => string;
  /** Het eenhedenstelsel van het project (beeldEenheden.ts). */
  eenheden: BeeldEenheden;
  /**
   * Als `f`, voor een waarde in de eenheid `bron` ("kN/m2", "m"): in het eenhedenstelsel van
   * het project, met evenveel nauwkeurigheid. Zonder stelsel precies `f`.
   */
  fe: (v: number, bron: string, dec: number, trim?: boolean) => string;
  /** Als `n`, voor een getypte waarde in de eenheid `bron`: in het stelsel; zonder stelsel precies `n`. */
  ne: (s: string, bron: string) => string;
  rapport: Rapport;
  gegevens: ProjectGegevens;
  /** Het land en de generatie van het project, en of de Nederlandse tabellen gelden. */
  normkeuze: Normkeuze;
  /** De invoer voor dit land, voor wat buiten de Nederlandse tabellen staat. */
  lokaal: LokaleInvoer;
  projectNaam: string;
  /** Het bureau dat op het rapport staat (zie useRapportBureau). */
  bureau: BureauProfiel;
  /** Alle bladen van het project in de volgorde van de projectboom, los van een afdrukselectie. */
  bladen: RapportBlad[];
  /** De hoofdstukindeling van dit rapport: genummerd, zonder wat wegvalt. */
  knopen: Rapportknoop[];
  inhoud: Inhoudsregel[];
  /** De bladen in bijlage A voor in de inhoudsopgave; leeg zonder opmaak.bladenInInhoud. */
  inhoudBijlage: Inhoudsregel[];
  /** De bladen in bijlage A met hun nummer. Zonder hoofdstuk Berekeningen zijn dat ze allemaal. */
  bijlageBladen: { blad: Blad; nummer: string }[];
  bijlagen: Bijlage[];
  /** Waarden voor de invulvelden in de teksten. */
  invul: Invulwaarden;
  /**
   * De nummers van tabellen en figuren ("表 4-1"), op sleutel uit
   * rapport/tw/nummering.ts. Leeg als de nummering in het rapport uit staat.
   */
  bijschriften: ReadonlyMap<string, string>;
  /**
   * De kop- en voettekst van elke pagina, met de plaatshouders ingevuld
   * (tw/blok.ts). Leeg zonder kop- of voetregel.
   */
  kopvoet: { kop: string; voet: string };
  /** De symbolen van hoofdstuk 5 die een blad gebruikt: alleen die staan achter de naam (belastingBronnen.ts). */
  symbolen: ReadonlySet<string>;
}

/**
 * Het bureau op papier: in het rapport en op losse bladen.
 *
 * Een rapport draagt een vastgelegde kopie van het bureauprofiel, zodat een
 * opgeleverd rapport niet verandert als het profiel later wijzigt. Zolang die
 * kopie nog leeg is (een nieuw rapport), geldt het profiel uit de
 * instellingen — anders zou een vers rapport zonder bureaunaam en huisstijl
 * op papier komen.
 */
export function useRapportBureau(): BureauProfiel {
  const bron = useProjectStore((s) => s.rapport.huisstijlBron);
  const vastgelegd = useProjectStore((s) => s.rapport.bureau);
  const profiel = useBureauStore((s) => s.profiel);
  // Een huisstijl uit het template gaat voor, ook bij een rapport zonder vastgelegd bureau.
  const huisstijl = useProjectStore((s) => s.rapport.huisstijl);
  const bureau = vastgelegd.naam ? vastgelegd : profiel;
  return useMemo(() => {
    // De huisstijl uit de app: kop, voet, voorblad en kleuren van OpenAEC; de constructeurs blijven die van het bureau.
    if (bron === "openaec") return { ...OPENAEC_BUREAU, constructeurs: bureau.constructeurs };
    return huisstijl ? { ...bureau, huisstijl } : bureau;
  }, [bron, bureau, huisstijl]);
}

/**
 * De kop- en voettekst van elke pagina, met de plaatshouders ingevuld. Los van
 * `useRapportWeergave` omdat het afdrukvoorbeeld alleen dit nodig heeft en niet
 * het hele rapport opnieuw wil doorrekenen.
 */
export function useKopvoet(): { kop: string; voet: string } {
  const rapport = useProjectStore((s) => s.rapport);
  const gegevens = useProjectStore((s) => s.gegevens);
  const projectNaam = useProjectStore((s) => s.projectNaam);
  const tw = rapport.tw ?? STANDAARD_TW;
  return useMemo(() => {
    const velden = {
      titel: rapport.titel,
      projectnaam: gegevens.project_naam || projectNaam,
      kenmerk: rapport.kenmerk,
      datum: eersteDatum(rapport.revisies),
      revisie: rapport.revisies[rapport.revisies.length - 1]?.code ?? "",
    };
    return { kop: vulKopvoet(tw.kopvoet.kop, velden), voet: vulKopvoet(tw.kopvoet.voet, velden) };
  }, [rapport.titel, rapport.kenmerk, rapport.revisies, gegevens.project_naam, projectNaam, tw.kopvoet.kop, tw.kopvoet.voet]);
}

export function useRapportWeergave(): RapportWeergave {
  const rapport = useProjectStore((s) => s.rapport);
  const gegevens = useProjectStore((s) => s.gegevens);
  const projectNaam = useProjectStore((s) => s.projectNaam);
  const exemplaren = useProjectStore((s) => s.exemplaren);
  const bureau = useRapportBureau();
  const eenheden = useBeeldEenheden();
  const { taal } = rapport;
  const toetsV = useToetsVersie();

  zorgVoorKernstijlen();

  // Alle bladen: het rapport kent geen selectie. Een blad dat in het
  // hoofdstuk zelf staat, telt net zo goed mee als een blad in bijlage A.
  const bladen = useMemo(() => {
    const scope = projectScope(gegevens);
    // In het eenhedenstelsel van het project, net als op het scherm.
    // Lezen: een @toets-blok zonder antwoord staat in het rapport als niet getoetst.
    const evalOpties = metToetsingen(evalOptiesVan(gegevens), "lezen", taal);
    return exemplaren.map((ex) => ({ ex, ...rekenBladDoor(ex, scope, taal, evalOpties, exemplaren) }));
    // De versie van de antwoorden van FEM Studio hoort erbij.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exemplaren, gegevens, taal, toetsV]);

  // De koppen van een Markdown-blad gaan ook met de ingevulde waarden de
  // inhoudsopgave in, zodat daar geen `{#2.R_paal}` blijft staan.
  const mdTekst = useMemo(
    () => exemplaren.filter((e) => e.md).map((e) => e.md!.tekst).join("\n\n"),
    [exemplaren],
  );
  const mdWaarden = useInvulwaarden(mdTekst, true);

  const opzet = useMemo(() => {
    // Een blad in de opmaak van het rapport (Voorblad, H1 … H6) is zelf een stuk van het rapport,
    // geen berekening: niet in hoofdstuk Berekeningen en niet in bijlage A.
    const lijst = exemplaren
      .filter((ex) => !ex.source?.includes("rpa-in-blad"))
      .map((ex) => bladVoorOpzet(ex, (t) => vulMarkdownIn(t, mdWaarden)));
    const knopen = bouwOpzet(rapport, lijst);
    const metBladen = rapport.opmaak.bladenInInhoud;
    return {
      knopen,
      inhoud: inhoudsopgave(knopen, metBladen),
      inhoudBijlage: metBladen ? bijlageRegels(rapport, lijst) : [],
      bijlageBladen: bladenInBijlage(rapport, lijst),
      bijlagen: bijlagenVan(rapport, lijst),
    };
  }, [rapport, exemplaren, mdWaarden]);

  // `{#2.R_paal}` in een rapporttekst: de waarde uit dat blad. Gezocht in het hele
  // rapport, want de teksten staan over de hele opbouw verspreid.
  const rapportTekst = useMemo(() => JSON.stringify(rapport), [rapport]);
  const verwijzingen = useInvulteksten(rapportTekst);

  const invul = useMemo<Invulwaarden>(
    () => ({
      verwijzingen,
      adviseur: bureau.naam,
      projectnummer: gegevens.project_nummer || "",
      projectnaam: gegevens.project_naam || projectNaam,
      opdrachtgever: gegevens.opdrachtgever || "",
      locatie: gegevens.locatie || "",
      verantwoordelijk: rapport.verantwoordelijk,
      uitvoerend: rapport.uitvoerend,
    }),
    [bureau.naam, gegevens, projectNaam, rapport.verantwoordelijk, rapport.uitvoerend, verwijzingen],
  );

  const woorden = useMemo(() => ({
    t: i18next.getFixedT(taal, "rapport"),
    f: (v: number, dec: number, trim = false) => fmt(v, dec, trim, taal),
    n: (s: string) => notatie(s, taal),
    eenheden,
    fe: (v: number, bron: string, dec: number, trim = false) =>
      fmt(eenheden.waarde(v, bron), eenheden.decimalen(dec, bron), trim, taal),
    ne: (s: string, bron: string) => eenheden.getypt(s, bron, (v, dec) => fmt(v, dec, false, taal)) ?? notatie(s, taal),
  }), [taal, eenheden]);

  const normkeuze = useMemo(() => normkeuzeVan(gegevens), [gegevens]);
  const lokaal = useMemo(() => lokaalVan(rapport, normkeuze), [rapport, normkeuze]);
  const symbolen = useMemo(
    () => gebruikteSymbolen(rapport.belastingen, [...exemplaren.map((ex) => ex.source), projectBladVan(gegevens)]),
    [rapport.belastingen, exemplaren, gegevens],
  );

  // De nummering van tabellen en figuren, en de kop- en voettekst: uit het
  // rapport zelf, zodat een opgeleverd rapport niet meewisselt met de app.
  // De twee reeksen staan los van elkaar: alleen wat aan staat, gaat mee.
  const tw = rapport.tw ?? STANDAARD_TW;
  const { tabellen: nummerTabellen, figuren: nummerFiguren } = tw.nummering;
  const nummers = useMemo(() => {
    if (!nummerTabellen && !nummerFiguren) return new Map<string, string>();
    const alle = bijschriften(rapport, opzet.knopen);
    if (nummerTabellen && nummerFiguren) return alle;
    const uit = new Map<string, string>();
    for (const [sleutel, waarde] of alle) {
      if (sleutel.startsWith("tabel:") === nummerTabellen) uit.set(sleutel, waarde);
    }
    return uit;
  }, [rapport, opzet.knopen, nummerTabellen, nummerFiguren]);
  const kopvoet = useKopvoet();

  return {
    taal, ...woorden, rapport, gegevens, normkeuze, lokaal, projectNaam, bureau, bladen,
    ...opzet, invul, bijschriften: nummers, kopvoet, symbolen,
  };
}
