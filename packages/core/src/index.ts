export { parse, type ParseOptions } from './parser.js';
export { evaluate, evaluateMetScope, extractScope, setAngleMode, zetProjectEenheden, projectEenheidFouten, zetProjectTekst, type EvalOpties } from './evaluator.js';
export { geldigeEenheidNaam, naarSI, vasteEenheid, gebrokenExponent } from './eenheden.js';
export type { EenheidWaarde } from './eenheden.js';
export { verwijzingNaam, vervangVerwijzingen, leesVerwijzing, verwijzingenIn, verwijzingVanNaam, verwijzingenInMelding, leesCelVerwijzing, celVerwijzingTekst, celNaam, celVerwijzingenIn, isVerwijzingInvoer } from './verwijzing.js';
export { haalGlobaalWeg, heeftGlobaal, globaleNamen, globaleRegels, waardeAlsRekentekst } from './globaal.js';
export { PROCENT_IN_NAAM, naamInScope, naamMetProcent } from './naam.js';
export { includeSleutel, includeNamen, includeNaam, includeMeldingTekst, isAbsoluutPad, leesmoment, type IncludeMelding, type IncludeSoort, type IncludeStaat } from './include.js';
export type { CelVerwijzing, CelFout, CelWaarde } from './verwijzing.js';
export { STELSELS, grootheidVan, decimalenNa, doelInStelsel, toonInvoer, invoerNaarBron, omrekenen, eenheidUitBeeld, eenheidInBeeld, type Grootheid, type Stelsel } from './eenheidstelsel.js';
export { rekenUitdrukking, uitkomstTekst } from './evaluator.js';
export { analyseerRekenblok, rekenRekenblok, rekenWaarde, type RekenblokAnalyse, type RekenblokUitkomst } from './rekenblok.js';
export type { SelectValues, AngleMode, Scope } from './evaluator.js';
export { render, defaultStyles, type RenderOpties } from './renderer.js';
export { metDecimaalKomma, taalMetKomma } from './decimaalteken.js';
export {
  TOETS_START_RE, leesToetsBlok, naarSchema, canoniek, toetsHash, leesAntwoord, bouwToets, renderToets,
  eenheidVanVeld, toetsToolToegestaan, TOETS_UITGESLOTEN, schemaHash, alsAntwoord, leesVastgelegdeToetsingen, type ToetsRekenaar,
} from './toetsBlok.js';
export { FEM_START_RE, FEM_TOOL, FEM_ENGELS, leesFemBlok, bouwFem, renderFem, femVerzoekArgumenten, femBewaar, type FemRekenaar } from './femBlok.js';
export { KERN_START_RE, leesKernBlok, bouwKern, renderKern, naarKernSchema, kernAanroepen, kernVerzoekBewaard, type KernRekenaar } from './kernBlok.js';
export { LAST_START_RE, leesLastKop, leesLastBlok, schrijfLastBlok, lastNamen, bouwLast, renderLast, type LastKop, type LastRekenaar } from './lastBlok.js';
export {
  maakFemNet, femRekenmodel, femArgumenten, femBewaar as femPlaatBewaar, femParen, femSteunknopen, femSomLast, FEM_MAX_KNOPEN,
  type FemInvoer, type FemNet, type FemPlaat, type FemVeer, type FemLijn, type FemLast, type FemGeval,
} from './femNet.js';
export {
  FemModel, femWaarde, femStrook, femSvg, femModelSvg, femVlak3D, femKleurschaal, femGrootheid, FEM_GROOTHEDEN, FEM_EENHEID,
  type FemGrootheid, type FemSet,
} from './femResultaat.js';
export {
  FEM_STAVEN_TOOL, FEM_STAVEN_MAX_KNOPEN, FEM_UIT_HET_VLAK, maakFemStaafModel, femStaafArgumenten, femStaafBewaar, femStaafSomLast, femStaafAssen,
  staafAssen, type FemStaafInvoer, type FemStaafInvoerLast,
} from './femStaven.js';
export {
  FemStaafModel, femStaafWaarde, femStaafKnoop, femStaafKrachten, femStaafSvg, femStaafModelSvg, femStaaf3D, femStaafGrootheid, femStaafEenheid,
  type FemStaafGrootheid, type FemStaafSet, type FemSnedekracht,
} from './femStaafResultaat.js';
export { FEM_STAAF_WOORDEN, FEM_GEVAL_ZONDER_NAAM, isFemStaafwerk, renderFemStaven } from './femStaafBlok.js';
export { I_TABEL, staafProfiel, STAAF_PROFIELEN, type IRegel, type StaafProfiel } from './profielTabel.js';
export { exprToLatex, nameToLatex } from './latex.js';
export {
  drieDVlakken, drieDBeeldvlak, drieDGrenzen, drieDGrootte, drieDSvg, DRIE_D_KLEUREN, type DrieDVlak,
} from './drieD.js';
export { iframeAdres, IFRAME_MIN_MM, IFRAME_MAX_MM, IFRAME_STANDAARD_MM } from './iframeBlok.js';
export { BRON_RE, leesBron, bronHtml, bronPlek, type BronVerwijzing } from './bronBlok.js';
export { jsHost, JS_BIBLIOTHEKEN } from './jsBlok.js';
export { leesIfcx, ifcxNaarScene, type IfcxElement, type IfcxGelezen } from './ifcxLezen.js';
export {
  balklaagIfcxDocument, balklaagIfcxKnopen, balklaagIfcxKnopenUitScope, balklaagInvoerUitScope, balklaagAantalBalken,
  ifcxBlokMesh, ifcxVoorBlad, BALKLAAG_IFCX_IMPORTS, BALKLAAG_IFCX_SCHEMAS, BALKLAAG_MAX_BALKEN,
  type BalklaagInvoer, type BalklaagDocumentOpties,
} from './balklaagIfcx.js';
export { parseGef, type GefData } from './gef-parser.js';
export {
  liggerOplossing, liggerReacties, liggerOmhullende, liggerOmhullendeReacties, liggerExtremen,
  liggerInterpoleer, liggerNulpunt, liggerStatus, liggerDelen, liggerVelden, liggerSvgPunten, liggerSamen,
  LIGGER_PUNT, LIGGER_LAST, LIGGER_STATUS,
} from './ligger.js';
export {
  raamwerkOplossing, raamwerkReacties, raamwerkVerplaatsingen, raamwerkStatus, raamwerkExtremen,
  raamwerkInterpoleer, raamwerkSvgPunten, raamwerkVormPunten, raamwerkKnik, raamwerkSamenvatting, raamwerkZakking,
  RAAMWERK_LAST, RAAMWERK_RICHTING, RAAMWERK_STATUS, RAAMWERK_GEEN_KNIK,
} from './raamwerk.js';
export {
  doorsnedeGrootheden, doorsnedeDeel, doorsnedePlastisch, doorsnedeStatisch, doorsnedeSvgPunten,
  DOORSNEDE_DEEL,
} from './doorsnede.js';
export {
  generateIfcx,
  generateIfc4x3Step,
  generateProjectIfcx,
  generateProjectIfc4x3Step,
  type ElementRef,
  type IfcCalcSheet,
  type IfcGenerationOptions,
  type IfcGenerationResult,
  type IfcxDocument,
  type GraafGegevens,
  type VariantenGegevens,
  type ControleGegevens,
} from './ifc-generator.js';
export type {
  IfcxBestand,
  IfcxDataType,
  IfcxGrootheid,
  IfcxImport,
  IfcxKnoop,
  IfcxKop,
  IfcxSchema,
  IfcxWaarde,
} from './ifcx/typen.js';
export {
  bouwProjectIfcx,
  isIfcxBestand,
  isProjectIfcx,
  leesProjectIfcx,
  platteKnopen,
  projectIdVan,
  type IfcxGelezenBlad,
  type IfcxBelasting,
  type IfcxGelezenProject,
  type IfcxProjectInvoer,
} from './ifcx/document.js';
export { metVreemdeGegevens, vreemdeGegevens, type IfcxVreemd } from './ifcx/vreemd.js';
export { bouwProjectStep, type StepOpties } from './ifcx/step.js';
export { ATTR as IFCX_ATTR, OCSS_SCHEMAS, ifcKlasse } from './ifcx/namespace.js';
export { afgeleideProjectId, ifcGuid, leesProjectId, nieuweProjectId, padVanElement, uuidUitIfcGuid, uuidVan } from './ifcx/identiteit.js';
export type {
  BladFiguur,
  BladOordeel,
  BladUitkomstGegevens,
  UitkomstInvoerveld,
  UitkomstStatus,
  UitkomstUnityCheck,
  UitkomstVariabele,
} from './ifcx/uitkomst.js';
export type * from './types.js';

import { parse, type ParseOptions } from './parser.js';
import { evaluate, type SelectValues, type Scope } from './evaluator.js';
import { render } from './renderer.js';

export interface ProcessOptions extends ParseOptions {
  /** Pre-bound scope variables (e.g. globals from a parent metadata sheet). */
  initialScope?: Scope;
}

/**
 * Process a calc document from source text to HTML output.
 * Convenience function that chains parse → evaluate → render.
 *
 * `options.includes` resolves `#include filename` directives at parse time —
 * the host (desktop, web) supplies a map of filename → contents.
 * `options.initialScope` seeds the evaluator with already-bound variables
 * (e.g. K_FI / windgebied uit projectgegevens) — used voor multi-sheet
 * projecten waar globals worden overgeërfd.
 */
export function process(
  source: string,
  selectValues?: SelectValues,
  options?: ProcessOptions,
  initialScope?: Scope,
): string {
  const ast = parse(source, options);
  const evaluated = evaluate(ast, selectValues, initialScope ?? options?.initialScope);
  return render(evaluated);
}
