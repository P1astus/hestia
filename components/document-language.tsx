"use client";

import { useEffect } from "react";
import { useLocale } from "@/lib/i18n/locale";

export function DocumentLanguage() {
  const { locale, setLocale } = useLocale();

  useEffect(() => {
    document.documentElement.lang = locale;
    if (typeof BroadcastChannel === "undefined") return;

    // Demo panes have separate React trees but share the same preference cookie.
    const channel = new BroadcastChannel("hestia_lang");
    function refreshLocale() {
      const language = document.cookie.match(/(?:^|;\s*)hestia_lang=(en|pl)(?:;|$)/)?.[1];
      if ((language === "en" || language === "pl") && language !== locale) {
        setLocale(language);
      }
    }

    channel.addEventListener("message", refreshLocale);
    channel.postMessage(null);
    return () => channel.close();
  }, [locale, setLocale]);

  return null;
}
