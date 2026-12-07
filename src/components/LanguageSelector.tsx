"use client";

import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { LANG_LABELS, Lang, TRANSLATIONS } from "@/data/i18n";

const LANG_STORAGE_KEY = "sycast_lang";

export function useSyCastLang() {
  const [lang, setLang] = useState<Lang>("es");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY) as Lang | null;
      if (saved && saved in TRANSLATIONS) {
        setLang(saved);
      }
    } catch {
      // Ignorar
    }

    const onStorage = () => {
      try {
        const saved = localStorage.getItem(LANG_STORAGE_KEY) as Lang | null;
        if (saved && saved in TRANSLATIONS) {
          setLang(saved);
        }
      } catch {
        // Ignorar
      }
    };
    window.addEventListener("sycast-lang-change", onStorage);
    return () => window.removeEventListener("sycast-lang-change", onStorage);
  }, []);

  const changeLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      window.dispatchEvent(new Event("sycast-lang-change"));
    } catch {
      // Ignorar
    }
  };

  return { lang, changeLang, t: TRANSLATIONS[lang] };
}

export default function LanguageSelector({
  lang,
  onChange,
}: {
  lang: Lang;
  onChange: (l: Lang) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200">
      <Globe className="h-3.5 w-3.5 text-emerald-400" />
      <select
        value={lang}
        onChange={(e) => onChange(e.target.value as Lang)}
        className="bg-transparent text-xs font-semibold outline-none cursor-pointer"
        aria-label="Language"
      >
        {(Object.keys(LANG_LABELS) as Lang[]).map((code) => (
          <option key={code} value={code} className="bg-zinc-900 text-zinc-100">
            {LANG_LABELS[code]}
          </option>
        ))}
      </select>
    </div>
  );
}
