"use client";

import { useEffect, useState } from "react";
import { Radio, Tv, ArrowRight } from "lucide-react";
import HostStudio from "@/components/HostStudio";
import ViewerScreen from "@/components/ViewerScreen";

export default function Home() {
  const [modo, setModo] = useState<"inicio" | "host" | "viewer">("inicio");
  const [codigoSala, setCodigoSala] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sala = params.get("sala");
    if (sala) {
      setCodigoSala(sala.toUpperCase());
      setModo("viewer");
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
                if (codigoSala.trim()) {
                  setCodigoSala(codigoSala.trim().toUpperCase());
                  setModo("viewer");
                }
              }}
              className="mt-5 flex w-full gap-2"
            >
              <input
                type="text"
                required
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
        <p className="mt-10 text-xs text-zinc-500">
          SyCast <strong className="text-zinc-300">v1.1</strong> · Desarrollado
          por <strong className="text-zinc-300">hckrmn</strong>
        </p>
      </div>
    </main>
  );
}
