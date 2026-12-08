"use client";

import { useEffect, useState } from "react";
import { Radio, Tv, ArrowRight, Heart, X, QrCode, ShieldCheck, Download } from "lucide-react";
import HostStudio from "@/components/HostStudio";
import ViewerScreen from "@/components/ViewerScreen";
import LanguageSelector, { useSyCastLang } from "@/components/LanguageSelector";

export default function Home() {
  const [modo, setModo] = useState<"inicio" | "host" | "viewer">("inicio");
  const [codigoSala, setCodigoSala] = useState("");
  const [mostrarApoyo, setMostrarApoyo] = useState(false);
  const { lang, changeLang, t } = useSyCastLang();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sala = params.get("sala");
    if (sala) {
      const limpio = sala.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 16);
      if (limpio) {
        setCodigoSala(limpio);
        setModo("viewer");
      }
    }
  }, []);

  if (modo === "host") {
    return <HostStudio onVolver={() => setModo("inicio")} />;
  }

  if (modo === "viewer" && codigoSala) {
    return (
      <ViewerScreen salaId={codigoSala} onVolver={() => setModo("inicio")} />
    );
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-4 pt-16 pb-12">
      <div className="absolute top-4 left-4 flex items-center gap-2 sm:top-6 sm:left-6">
        <a href="/" className="flex items-center gap-2">
          <img src="/icon.svg" alt="SyCast" className="h-7 w-7 rounded-lg" />
          <span className="text-sm font-bold tracking-tight text-white">SyCast</span>
        </a>
      </div>
      <div className="mb-4 flex justify-center sm:absolute sm:top-6 sm:right-6 sm:mb-0">
        <LanguageSelector lang={lang} onChange={changeLang} />
      </div>

      <div className="w-full max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-400">
          {t.badge}
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
          SyCast
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
          {t.subtitle}
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <button
            onClick={() => setModo("host")}
            className="group flex flex-col items-start rounded-3xl border border-zinc-800 bg-zinc-900 p-7 text-left transition hover:border-emerald-500"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              <Radio className="h-6 w-6" />
            </div>
            <h2 className="mt-5 text-xl font-bold">{t.hostTitle}</h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              {t.hostDesc}
            </p>
            <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 group-hover:translate-x-1 transition-transform">
              {t.hostCta} <ArrowRight className="h-4 w-4" />
            </span>
          </button>

          <div className="flex flex-col items-start rounded-3xl border border-zinc-800 bg-zinc-900 p-7 text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
              <Tv className="h-6 w-6" />
            </div>
            <h2 className="mt-5 text-xl font-bold">{t.joinTitle}</h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              {t.joinDesc}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const limpio = codigoSala
                  .trim()
                  .toUpperCase()
                  .replace(/[^A-Z0-9-]/g, "")
                  .slice(0, 16);
                if (limpio) {
                  setCodigoSala(limpio);
                  setModo("viewer");
                }
              }}
              className="mt-5 flex w-full gap-2"
            >
              <input
                type="text"
                required
                maxLength={16}
                value={codigoSala}
                onChange={(e) => setCodigoSala(e.target.value.toUpperCase())}
                placeholder="Ej. A7K2"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm font-mono uppercase outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-400"
              >
                {t.joinBtn}
              </button>
            </form>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/SyCast-v1.1.apk"
            download="SyCast-v1.1.apk"
            className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-xs font-bold text-zinc-950 shadow-lg transition hover:bg-emerald-400"
          >
            <Download className="h-4 w-4" />
            Descargar para Android / TV Box (APK)
          </a>
          <button
            onClick={() => setMostrarApoyo(true)}
            className="inline-flex items-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/10 px-5 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
            {t.donateBtn}
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            {t.encrypted}
          </span>
        </div>

        <p className="mt-6 text-xs text-zinc-500">
          SyCast <strong className="text-zinc-300">v1.1</strong> ·{" "}
          <strong className="text-zinc-300">hckrmn</strong>
        </p>
      </div>

      {mostrarApoyo && (
        <div
          onClick={() => setMostrarApoyo(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center shadow-2xl"
          >
            <button
              onClick={() => setMostrarApoyo(false)}
              className="absolute top-4 right-4 rounded-full p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              aria-label={t.close}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <Heart className="h-6 w-6 fill-rose-400" />
            </div>
            <h3 className="mt-3 text-xl font-bold text-white">
              {t.donateTitle}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              {t.donateDesc}
            </p>

            <div className="mt-5 space-y-3">
              <a
                href="https://ko-fi.com/hckrmn"
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF5E5B] py-3 text-xs font-bold text-white shadow-lg transition hover:brightness-110"
              >
                <Heart className="h-4 w-4 fill-white" />
                Apoyar en Ko-fi (ko-fi.com/hckrmn)
              </a>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3 text-center">
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-400">
                  <QrCode className="h-4 w-4" />
                  PayPal · Tarjetas Internacionales
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Aportes seguros desde cualquier país vía Ko-fi.
                </p>
              </div>
            </div>

            <button
              onClick={() => setMostrarApoyo(false)}
              className="mt-5 w-full rounded-full bg-zinc-800 py-2.5 text-xs font-semibold text-white hover:bg-zinc-700"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
