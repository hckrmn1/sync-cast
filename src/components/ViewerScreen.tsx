"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Volume2, VolumeX, Wifi } from "lucide-react";

export default function ViewerScreen({
  salaId,
  onVolver,
}: {
  salaId: string;
  onVolver: () => void;
}) {
  const [estado, setEstado] = useState(`Conectando a la sala ${salaId}...`);
  const [silenciado, setSilenciado] = useState(false);
  const [necesitaToque, setNecesitaToque] = useState(false);
  const [enVivo, setEnVivo] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let mounted = true;
    import("peerjs").then(({ default: PeerClass }) => {
      if (!mounted) return;
      const peer = new PeerClass();

      peer.on("open", () => {
        const conn = peer.connect(salaId);
        conn.on("open", () => {
          setEstado("Conectado · Esperando transmisión del emisor...");
        });
      });

      peer.on("call", (call) => {
        call.answer();
        call.on("stream", (remoteStream) => {
          setEstado("En vivo");
          setEnVivo(true);
          if (videoRef.current) {
            videoRef.current.srcObject = remoteStream;
            videoRef.current.play().catch(() => {
              setNecesitaToque(true);
            });
          }
        });
      });

      peer.on("error", (err) => {
        setEstado(`Error de conexión: ${err.message}`);
      });

      return () => {
        peer.destroy();
      };
    });

    return () => {
      mounted = false;
    };
  }, [salaId]);

  const toggleFullscreen = () => {
    videoRef.current?.requestFullscreen?.();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <button
            onClick={onVolver}
            className="text-xs font-medium text-zinc-400 hover:text-white"
          >
            ← Salir de la sala
          </button>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-bold">
            <Wifi className="h-4 w-4 text-emerald-400" />
            Sala {salaId}
          </h2>
          <p className="text-xs text-zinc-400">{estado}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSilenciado(!silenciado)}
            className="rounded-full border border-zinc-700 bg-zinc-900 p-2.5 hover:bg-zinc-800"
            title={silenciado ? "Activar sonido" : "Silenciar"}
          >
            {silenciado ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
          </button>
          <button
            onClick={toggleFullscreen}
            className="rounded-full border border-zinc-700 bg-zinc-900 p-2.5 hover:bg-zinc-800"
            title="Pantalla completa"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          controls
          muted={silenciado}
          className="w-full max-h-[82vh] object-contain"
        />
        {!enVivo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/85 p-6 text-center">
            <Wifi className="h-9 w-9 animate-pulse text-emerald-400" />
            <p className="mt-3 text-sm font-semibold text-white">{estado}</p>
            <p className="mt-1 max-w-xs text-xs text-zinc-400">
              Cuando el emisor elija qué transmitir (pantalla, película o
              diapositivas), aparecerá aquí automáticamente.
            </p>
          </div>
        )}
        {necesitaToque && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-4">
            <button
              onClick={() => {
                videoRef.current?.play();
                setNecesitaToque(false);
              }}
              className="rounded-full bg-emerald-500 px-6 py-3 text-sm font-bold text-zinc-950 shadow-lg hover:bg-emerald-400"
            >
              ▶ Tocar para activar video y sonido
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
