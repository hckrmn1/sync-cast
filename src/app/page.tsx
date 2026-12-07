"use client";

import { useEffect, useState } from "react";
import { Radio, Tv, ArrowRight, Heart, X, QrCode, ShieldCheck } from "lucide-react";
import HostStudio from "@/components/HostStudio";
import ViewerScreen from "@/components/ViewerScreen";

export default function Home() {
  const [modo, setModo] = useState<"inicio" | "host" | "viewer">("inicio");
  const [codigoSala, setCodigoSala] = useState("");
  const [mostrarApoyo, setMostrarApoyo] = useState(false);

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
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-400">
          WebRTC en Tiempo Real · Sin Cables
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
          SyCast
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
          Transmite la pantalla de tu celular o PC, películas locales con su
          audio original o diapositivas para que todos los conectados lo vean y
          escuchen al mismo tiempo.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {/* Crear Sala */}
          <button
            onClick={() => setModo("host")}
            className="group flex flex-col items-start rounded-3xl border border-zinc-800 bg-zinc-900 p-7 text-left transition hover:border-emerald-500"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              <Radio className="h-6 w-6" />
            </div>
            <h2 className="mt-5 text-xl font-bold">Transmitir (Emisor)</h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Crea una sala con código QR y comparte pantalla, video local,
              diapositivas y micrófono en vivo.
            </p>
            <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 group-hover:translate-x-1 transition-transform">
              Crear Sala Ahora <ArrowRight className="h-4 w-4" />
            </span>
          </button>

          {/* Unirse a Sala */}
          <div className="flex flex-col items-start rounded-3xl border border-zinc-800 bg-zinc-900 p-7 text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
              <Tv className="h-6 w-6" />
            </div>
            <h2 className="mt-5 text-xl font-bold">Unirse (Espectador)</h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Ingresa el código de la sala o escanea el QR del emisor para ver y
              escuchar en vivo.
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
                Entrar
              </button>
            </form>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={() => setMostrarApoyo(true)}
            className="inline-flex items-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/10 px-5 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
            Apoyar a SyCast (Donaciones)
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Conexión cifrada P2P
          </span>
        </div>

        <p className="mt-6 text-xs text-zinc-500">
          SyCast <strong className="text-zinc-300">v1.1</strong> · Desarrollado
          por <strong className="text-zinc-300">hckrmn</strong>
        </p>
      </div>

      {/* Modal de Apoyo / Donaciones */}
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
              aria-label="Cerrar"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <Heart className="h-6 w-6 fill-rose-400" />
            </div>
            <h3 className="mt-3 text-xl font-bold text-white">
              Apoya el desarrollo de SyCast
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Tu aporte ayuda a mantener SyCast gratuito, sin publicidad y a
              seguir creando nuevas herramientas multiplataforma.
            </p>

            <div className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-400">
                <QrCode className="h-4 w-4" />
                Bolivia · QR Simple Interbancario (Bs)
              </div>
              <p className="mt-2 text-[11px] text-zinc-400">
                Coloca tu imagen de QR en{" "}
                <code className="text-zinc-200">public/qr-donacion.png</code> o
                comparte tu enlace de PayPal / Ko-fi aquí.
              </p>
            </div>

            <button
              onClick={() => setMostrarApoyo(false)}
              className="mt-5 w-full rounded-full bg-zinc-800 py-2.5 text-xs font-semibold text-white hover:bg-zinc-700"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
