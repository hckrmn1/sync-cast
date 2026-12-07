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
          if (videoRef.current) {
            videoRef.current.srcObject = remoteStream;
            videoRef.current.play().catch(() => {});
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

      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={silenciado}
          className="aspect-video w-full object-contain"
        />
      </div>
    </div>
  );
}
