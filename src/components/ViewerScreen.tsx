"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, RotateCw, Volume2, VolumeX, Wifi } from "lucide-react";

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
  const [rotado, setRotado] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hijosPendientesRef = useRef<string[]>([]);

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
        conn.on("data", (data: unknown) => {
          const msg = data as { type?: string; parentId?: string };
          if (msg?.type === "relay" && msg.parentId) {
            setEstado(`Conectado vía nodo optimizado (${msg.parentId.slice(-4)})`);
            peer.connect(msg.parentId);
          }
        });
      });

      // Si otros espectadores se conectan a este dispositivo como Nodo Relay
      peer.on("connection", (childConn) => {
        childConn.on("open", () => {
          if (streamRef.current) {
            peer.call(childConn.peer, streamRef.current);
          } else {
            hijosPendientesRef.current.push(childConn.peer);
          }
        });
      });

      peer.on("call", (call) => {
        call.answer();
        call.on("stream", (remoteStream) => {
          streamRef.current = remoteStream;
          setEstado("En vivo");
          setEnVivo(true);
          if (videoRef.current) {
            videoRef.current.srcObject = remoteStream;
            videoRef.current.play().catch(() => {
              setNecesitaToque(true);
            });
          }
          // Reenviar a hijos que estaban esperando el stream
          hijosPendientesRef.current.forEach((childId) => {
            peer.call(childId, remoteStream);
          });
          hijosPendientesRef.current = [];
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

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    const vid = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (el?.requestFullscreen) {
        await el.requestFullscreen();
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (o: string) => Promise<void>;
        };
        orient?.lock?.("landscape").catch(() => {});
      } else if (vid?.webkitEnterFullscreen) {
        vid.webkitEnterFullscreen();
      }
    } catch {
      vid?.webkitEnterFullscreen?.();
    }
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
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold hover:bg-zinc-800"
            title={silenciado ? "Activar sonido" : "Silenciar"}
          >
            {silenciado ? (
              <>
                <VolumeX className="h-4 w-4 text-rose-400" />
                <span className="hidden sm:inline">Silenciado</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-emerald-400" />
                <span className="hidden sm:inline">Sonido ON</span>
              </>
            )}
          </button>
          <button
            onClick={() => setRotado(!rotado)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition ${
              rotado
                ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                : "border-zinc-700 bg-zinc-900 hover:bg-zinc-800"
            }`}
            title="Girar pantalla 90° en celular"
          >
            <RotateCw className="h-4 w-4" />
            <span>Girar</span>
          </button>
          <button
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold hover:bg-zinc-800"
            title="Pantalla completa"
          >
            <Maximize2 className="h-4 w-4" />
            <span className="hidden sm:inline">Pantalla completa</span>
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl"
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          controls
          muted={silenciado}
          className={`object-contain transition-transform duration-300 ${
            rotado
              ? "h-[85vw] w-[80vh] max-w-none rotate-90"
              : "w-full max-h-[82vh]"
          }`}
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
