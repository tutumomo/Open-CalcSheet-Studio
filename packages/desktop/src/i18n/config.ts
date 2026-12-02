import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { getSetting } from "../store";
import { IN_WERKPLEK } from "../werkplek/werkplek";

import { NAMESPACES, RESOURCES } from "./bundels";
import { BRONTAAL, TALEN } from "./talen";

/** De keuzes voor de taal van de app: automatisch, en dan de talen uit talen.ts. */
export const LANGUAGES = [
  { code: "auto", name: "Auto-detect" },
  ...TALEN.map((t) => ({ code: t.code, name: t.naam })),
];

/**
 * De taal waarin de app start zolang de gebruiker niets kiest: 繁體中文（台灣版）。
 * Met "auto" in de instellingen volgt de app de taal van het systeem.
 */
export const STANDAARD_TAAL = "zh-TW";

// De namespaces zijn de bestanden in locales/<taal>/ (bundels.ts): van de sjabloon common,
// ribbon, backstage, settings, feedback; van deze app onder meer werkruimte, rapport,
// rapportteksten (wat het rapport meelevert), rekentaal, beelden, tekenen, library en gewichten.
// In de werkplek geen taaldetectie: het frame heeft geen opslag, en de host geeft de taal.
(IN_WERKPLEK ? i18next : i18next.use(LanguageDetector))
  .use(initReactI18next)
  .init({
    resources: RESOURCES,
    ns: NAMESPACES,
    // Meteen in de standaardtaal beginnen; de bewaarde keuze volgt hieronder.
    lng: STANDAARD_TAAL,
    defaultNS: "common",
    fallbackLng: BRONTAAL,
    interpolation: { escapeValue: false },
    detection: {
      order: ["navigator"],
      caches: [],
    },
  });

i18next.on("languageChanged", (lng) => {
  document.documentElement.setAttribute("lang", lng);
});

// Load saved language from Tauri store on startup
// In de werkplek van de SuperCloud gaat de taal van de gebruiker daar voor; een
// taal die de app niet kent, wordt Engels. Verandert hij daar, dan meldt de host
// dat met `openaec-host-preferences`.
const hostTaal = (): string | undefined => {
  const taal = (window as { openaecHost?: { taal?: string } }).openaecHost?.taal;
  if (!taal) return undefined;
  return Object.keys(i18next.options.resources || {}).includes(taal) ? taal : "en";
};
getSetting("language", STANDAARD_TAAL).then((lang) => {
  changeLanguage(hostTaal() ?? lang);
});
if (IN_WERKPLEK) {
  window.addEventListener("openaec-host-preferences", () => {
    const taal = hostTaal();
    if (taal) void changeLanguage(taal);
  });
}

export function changeLanguage(lang: string) {
  if (lang === "auto") {
    // 優先精確匹配（例如 zh-TW），次之依語系前綴（例如 zh 匹配 zh-TW），最後英文。
    const raw = typeof navigator !== "undefined" ? navigator.language || "" : "";
    const codes = TALEN.map((t) => t.code);
    const exact = codes.find((c) => c.toLowerCase() === raw.toLowerCase());
    const prefix = raw.startsWith("zh") ? codes.find((c) => c.startsWith("zh")) : undefined;
    const short = codes.find((c) => c === raw.split("-")[0]);
    return i18next.changeLanguage(exact ?? prefix ?? short ?? BRONTAAL);
  }
  return i18next.changeLanguage(lang);
}

export default i18next;
