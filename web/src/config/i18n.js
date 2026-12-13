import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import enTranslation from "../assets/json/en.json";
import arTranslation from "../assets/json/ar.json";

const storedLang =
  typeof window !== "undefined"
    ? window.localStorage.getItem("lang") || window.localStorage.getItem("i18nextLng")
    : null;
const savedLang = storedLang === "ar" ? "ar" : "en";

export function applyDocumentLocale(lng) {
  if (typeof document === "undefined") return;
  const normalized = lng === "ar" ? "ar" : "en";
  document.documentElement.setAttribute("lang", normalized);
  document.documentElement.setAttribute("dir", normalized === "ar" ? "rtl" : "ltr");
}

const resources = {
  en: { translation: enTranslation },
  ar: { translation: arTranslation },
};

i18n.use(initReactI18next).init({
  resources,
  lng: savedLang,
  fallbackLng: "en",
  keySeparator: false,
  interpolation: {
    escapeValue: false,
  },
});

applyDocumentLocale(savedLang);

export default i18n;
