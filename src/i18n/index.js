import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { DEFAULT_LANGUAGE, readSavedLanguage } from "./languagePreferences";
const localeBackend = {
  type: 'backend',
  init() {},
  read(language, namespace, callback) {
    const load = /^(no|nb|nn)/i.test(language) ? import('./locales/no') : import('./locales/en');
    load.then(module => callback(null, module.default), error => callback(error, false));
  },
};

if (!i18n.isInitialized) {
  i18n.use(localeBackend).use(initReactI18next).init({
    lng: readSavedLanguage(),
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: {
      escapeValue: false,
    },
  });
}

if (typeof document !== "undefined") {
  document.documentElement.lang = i18n.language || readSavedLanguage();
  document.documentElement.translate = false;
  document.documentElement.classList.add("notranslate");
  document.body?.classList.add("notranslate");
}

i18n.on("languageChanged", (language) => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
    document.documentElement.translate = false;
    document.documentElement.classList.add("notranslate");
    document.body?.classList.add("notranslate");
  }
});

export default i18n;
