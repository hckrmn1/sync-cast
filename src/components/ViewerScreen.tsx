"use client";

import { useEffect, useRef, useState } from "react";
import {
  Expand,
  Maximize2,
  Minimize2,
  RotateCw,
  Volume2,
  VolumeX,
  Wifi,
} from "lucide-react";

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

  // Controles de pantalla expandida / giro / ajuste
  const [expandido, setExpandido] = useState(false);
  const [rotado, setRotado] = useState(false);
  const [estirar, setEstirar] = useState(false);
  const [mostrarControles, setMostrarControles] = useState(true);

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
            setEstado(
              `Conectado vía nodo optimizado (${msg.parentId.slice(-4)})`
            );
            peer.connect(msg.parentId);
          }
        });
      });

      // Reenviar stream a hijos en el árbol P2P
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

  const abrirExpandido = async () => {
    setExpandido(true);
    setMostrarControles(true);
    const el = containerRef.current;
    try {
      if (el?.requestFullscreen && !document.fullscreenElement) {
        await el.requestFullscreen();
      }
    } catch {
      // En iOS o navegadores sin Fullscreen API, fixed inset-0 ya llena toda la pantalla
    }
  };

  const cerrarExpandido = async () => {
    setExpandido(false);
    setRotado(false);
    setEstirar(false);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignorar
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && expandido) {
        // Mantiene expandido o permite salir con el botón cerrar
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [expandido]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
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
            onClick={abrirExpandido}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
          >
            <Maximize2 className="h-4 w-4" />
            <span>Pantalla completa</span>
          </button>
        </div>
      </div>

      {/* Contenedor del video (Normal o Expandido a toda la pantalla) */}
      <div
        ref={containerRef}
        onClick={() => {
          if (expandido) setMostrarControles((v) => !v);
        }}
        className={
          expandido
            ? "fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black"
            : "relative flex items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl"
        }
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          controls={!expandido}
          controlsList="nofullscreen nodownload"
          disablePictureInPicture
          onDoubleClick={() => {
            if (!expandido) abrirExpandido();
          }}
          muted={silenciado}
          className={
            expandido
              ? rotado
                ? `max-w-none rotate-90 transition-all duration-300 ${
                    estirar ? "object-cover" : "object-contain"
                  }`
                : `h-full w-full transition-all duration-300 ${
                    estirar ? "object-cover" : "object-contain"
                  }`
              : "w-full max-h-[80vh] object-contain"
          }
          style={
            expandido && rotado
              ? { width: "100dvh", height: "100vw" }
              : undefined
          }
        />

        {/* Controles flotantes al tocar la pantalla en modo Expandido */}
        {expandido && mostrarControles && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-zinc-950/85 px-4 py-2.5 shadow-2xl backdrop-blur-md"
          >
            <button
              onClick={() => setSilenciado(!silenciado)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
            >
              {silenciado ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              <span>{silenciado ? "Audio" : "Mute"}</span>
            </button>

            <button
              onClick={() => setRotado((r) => !r)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                rotado
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-white hover:bg-white/10"
              }`}
            >
              <RotateCw className="h-4 w-4" />
              <span>Girar</span>
            </button>

            <button
              onClick={() => setEstirar((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                estirar
                  ? "bg-sky-500 text-zinc-950"
                  : "text-white hover:bg-white/10"
              }`}
            >
              <Expand className="h-4 w-4" />
              <span>{estirar ? "Original" : "Estirar"}</span>
            </button>

            <button
              onClick={cerrarExpandido}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <Minimize2 className="h-4 w-4" />
              <span>Salir</span>
            </button>
          </div>
        )}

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
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 p-4">
            <button
              onClick={(e) => {
                e.stopPropagation();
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
