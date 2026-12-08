"use client";

import { useEffect, useRef, useState } from "react";
import {
  Expand,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCw,
  Volume2,
  VolumeX,
  Wifi,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import LanguageSelector, { useSyCastLang } from "@/components/LanguageSelector";

export default function ViewerScreen({
  salaId,
  onVolver,
}: {
  salaId: string;
  onVolver: () => void;
}) {
  const { lang, changeLang, t } = useSyCastLang();
  const [estado, setEstado] = useState(`Conectando a la sala ${salaId}...`);
  const [silenciado, setSilenciado] = useState(false);
  const [necesitaToque, setNecesitaToque] = useState(false);
  const [enVivo, setEnVivo] = useState(false);
  const [emisorDesconectado, setEmisorDesconectado] = useState(false);
  const [calidad, setCalidad] = useState<"baja" | "media" | "alta">("media");
  const enVivoRef = useRef(false);
  const hostConnRef = useRef<{ send: (d: unknown) => void } | null>(null);

  // Controles de pantalla expandida / giro / ajuste / zoom y pan
  const [expandido, setExpandido] = useState(false);
  const [rotado, setRotado] = useState(false);
  const [estirar, setEstirar] = useState(false);
  const [mostrarControles, setMostrarControles] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hijosPendientesRef = useRef<string[]>([]);
  const lastTouchRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const nextAudioTimeRef = useRef(0);
  const silenciadoRef = useRef(false);

  useEffect(() => {
    silenciadoRef.current = silenciado;
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setValueAtTime(
        silenciado ? 0 : 1,
        audioCtxRef.current.currentTime
      );
    }
  }, [silenciado]);

  // Refs para gestos táctiles y mouse
  const dragRef = useRef<{
    activo: boolean;
    movido: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    pinchDist: number | null;
    pinchMidX: number;
    pinchMidY: number;
    origZoom: number;
  }>({
    activo: false,
    movido: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    pinchDist: null,
    pinchMidX: 0,
    pinchMidY: 0,
    origZoom: 1,
  });

  useEffect(() => {
    let mounted = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryInterval: ReturnType<typeof setInterval> | null = null;

    import("peerjs").then(({ default: PeerClass }) => {
      if (!mounted) return;
      const peer = new PeerClass();

      const targetId = salaId.startsWith("SYNC-")
        ? salaId
        : `synccast-${salaId}`;

      const conectarAlHost = () => {
        if (!mounted || peer.destroyed) return;
        const conn = peer.connect(targetId);
        hostConnRef.current = conn;
        conn.on("open", () => {
          setEstado("Conectado · Esperando transmisión del emisor...");
        });
        conn.on("data", (data: unknown) => {
          const msg = data as { type?: string; parentId?: string };
          if (msg?.type === "reconnect") {
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => conectarAlHost(), 1200);
          } else if (
            msg?.type === "relay" &&
            typeof msg.parentId === "string" &&
            /^[a-zA-Z0-9_-]{4,64}$/.test(msg.parentId)
          ) {
            setEstado(
              `Conectado vía nodo optimizado (${msg.parentId.slice(-4)})`
            );
            peer.connect(msg.parentId);
          }
        });
        conn.on("close", () => {
          if (enVivoRef.current && mounted) {
            setEmisorDesconectado(true);
            setEstado("El emisor se ha desconectado");
          } else if (!enVivoRef.current && mounted) {
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => conectarAlHost(), 1500);
          }
        });
      };

      peer.on("open", () => {
        conectarAlHost();
        retryInterval = setInterval(() => {
          if (!enVivoRef.current && mounted) {
            conectarAlHost();
          }
        }, 3500);
      });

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
        setEmisorDesconectado(false);

        call.peerConnection?.addEventListener("iceconnectionstatechange", () => {
          const st = call.peerConnection?.iceConnectionState;
          if (
            enVivoRef.current &&
            (st === "disconnected" || st === "failed" || st === "closed")
          ) {
            setEmisorDesconectado(true);
            setEstado("El emisor se ha desconectado");
          }
        });

        // Escuchar canal de audio interno del juego (desde APK Android 10+)
        call.peerConnection?.addEventListener("datachannel", (ev) => {
          const dc = ev.channel;
          if (dc.label !== "sycast_audio") return;
          dc.binaryType = "arraybuffer";
          dc.onmessage = (msgEv) => {
            if (silenciadoRef.current || !(msgEv.data instanceof ArrayBuffer)) {
              return;
            }
            const ctx = audioCtxRef.current || new AudioContext({ sampleRate: 24000 });
            audioCtxRef.current = ctx;
            if (!gainNodeRef.current) {
              const g = ctx.createGain();
              g.gain.value = silenciadoRef.current ? 0 : 1;
              g.connect(ctx.destination);
              gainNodeRef.current = g;
            }
            if (ctx.state === "suspended") {
              ctx.resume().catch(() => {});
            }

            const int16 = new Int16Array(msgEv.data);
            if (int16.length === 0) return;
            const float32 = new Float32Array(int16.length);
            for (let i = 0; i < int16.length; i++) {
              float32[i] = int16[i] / 32768;
            }

            const buffer = ctx.createBuffer(1, float32.length, 24000);
            buffer.copyToChannel(float32, 0);

            const src = ctx.createBufferSource();
            src.buffer = buffer;
            src.connect(gainNodeRef.current);

            const now = ctx.currentTime;
            if (nextAudioTimeRef.current < now || nextAudioTimeRef.current > now + 0.35) {
              nextAudioTimeRef.current = now + 0.04;
            }
            src.start(nextAudioTimeRef.current);
            nextAudioTimeRef.current += buffer.duration;
          };
        });

        call.on("stream", (remoteStream) => {
          streamRef.current = remoteStream;
          enVivoRef.current = true;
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
        if (reconnectTimer) clearTimeout(reconnectTimer);
        if (retryInterval) clearInterval(retryInterval);
        peer.destroy();
      };
    });

    return () => {
      mounted = false;
    };
  }, [salaId]);

  useEffect(() => {
    if (!expandido || !mostrarControles) return;
    const timer = setTimeout(() => {
      setMostrarControles(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, [expandido, mostrarControles, rotado, estirar, silenciado, zoom]);
  const abrirExpandido = async () => {
    setExpandido(true);
    setMostrarControles(true);
    const el = containerRef.current;
    try {
      if (el?.requestFullscreen && !document.fullscreenElement) {
        await el.requestFullscreen();
      }
    } catch {
      // Ignorar si no soporta Fullscreen API (iOS)
    }
  };

  const resetVista = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const cerrarExpandido = async () => {
    setExpandido(false);
    setRotado(false);
    setEstirar(false);
    resetVista();
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignorar
    }
  };

  // Gestos táctiles: 1 dedo mover, 2 dedos pellizco (zoom) + mover simultáneo
  const distanciaToques = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const puntoMedio = (t1: React.Touch, t2: React.Touch) => ({
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  });

  const onTouchStart = (e: React.TouchEvent) => {
    if (!expandido) return;
    if (e.touches.length === 2) {
      const mid = puntoMedio(e.touches[0], e.touches[1]);
      dragRef.current.pinchDist = distanciaToques(e.touches[0], e.touches[1]);
      dragRef.current.pinchMidX = mid.x;
      dragRef.current.pinchMidY = mid.y;
      dragRef.current.origPanX = pan.x;
      dragRef.current.origPanY = pan.y;
      dragRef.current.origZoom = zoom;
      dragRef.current.movido = true;
    } else if (e.touches.length === 1) {
      dragRef.current.activo = true;
      dragRef.current.movido = false;
      dragRef.current.startX = e.touches[0].clientX;
      dragRef.current.startY = e.touches[0].clientY;
      dragRef.current.origPanX = pan.x;
      dragRef.current.origPanY = pan.y;
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!expandido) return;
    if (e.touches.length === 2 && dragRef.current.pinchDist) {
      const dist = distanciaToques(e.touches[0], e.touches[1]);
      const mid = puntoMedio(e.touches[0], e.touches[1]);
      const nuevoZoom = Math.min(
        4,
        Math.max(1, dragRef.current.origZoom * (dist / dragRef.current.pinchDist))
      );
      setZoom(nuevoZoom);
      if (nuevoZoom === 1) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan({
          x: dragRef.current.origPanX + (mid.x - dragRef.current.pinchMidX),
          y: dragRef.current.origPanY + (mid.y - dragRef.current.pinchMidY),
        });
      }
      dragRef.current.movido = true;
    } else if (e.touches.length === 1 && dragRef.current.activo) {
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragRef.current.movido = true;
        setPan({
          x: dragRef.current.origPanX + dx,
          y: dragRef.current.origPanY + dy,
        });
      }
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!expandido) return;
    lastTouchRef.current = Date.now();
    if (e.touches.length === 1) {
      // Transición suave si se suelta 1 de los 2 dedos
      dragRef.current.activo = true;
      dragRef.current.startX = e.touches[0].clientX;
      dragRef.current.startY = e.touches[0].clientY;
      dragRef.current.origPanX = pan.x;
      dragRef.current.origPanY = pan.y;
      dragRef.current.pinchDist = null;
      return;
    }
    if (!dragRef.current.movido) {
      setMostrarControles((v) => !v);
    }
    dragRef.current.activo = false;
    dragRef.current.pinchDist = null;
  };

  // Gestos con mouse (PC)
  const onMouseDown = (e: React.MouseEvent) => {
    if (!expandido) return;
    dragRef.current.activo = true;
    dragRef.current.movido = false;
    dragRef.current.startX = e.clientX;
    dragRef.current.startY = e.clientY;
    dragRef.current.origPanX = pan.x;
    dragRef.current.origPanY = pan.y;
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!expandido || !dragRef.current.activo) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.movido = true;
      setPan({
        x: dragRef.current.origPanX + dx,
        y: dragRef.current.origPanY + dy,
      });
    }
  };

  const onMouseUp = () => {
    if (!expandido) return;
    if (Date.now() - lastTouchRef.current < 500) {
      dragRef.current.activo = false;
      return;
    }
    if (dragRef.current.activo && !dragRef.current.movido) {
      setMostrarControles((v) => !v);
    }
    dragRef.current.activo = false;
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!expandido) return;
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setZoom((z) => {
      const next = Math.min(4, Math.max(1, Number((z + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onVolver}
            className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 hover:border-emerald-500"
            title={t.leaveRoom}
          >
            <img src="/icon.svg" alt="SyCast" className="h-6 w-6 rounded-md" />
            <span className="text-xs font-bold text-white">SyCast</span>
          </button>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Wifi className="h-4 w-4 text-emerald-400" />
              {t.room} {salaId}
            </h2>
            <p className="text-xs text-zinc-400">{estado}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageSelector lang={lang} onChange={changeLang} />
          <select
            value={calidad}
            onChange={(e) => {
              const lvl = e.target.value as "baja" | "media" | "alta";
              setCalidad(lvl);
              try {
                hostConnRef.current?.send({ type: "quality", level: lvl });
              } catch {
                // Ignorar
              }
            }}
            className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 outline-none"
            title="Calidad de video"
          >
            <option value="baja">480p (Fluida)</option>
            <option value="media">720p (HD)</option>
            <option value="alta">1080p (Máxima)</option>
          </select>
          <button
            onClick={() => setSilenciado(!silenciado)}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold hover:bg-zinc-800"
          >
            {silenciado ? (
              <>
                <VolumeX className="h-4 w-4 text-rose-400" />
                <span className="hidden sm:inline">{t.muted}</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-emerald-400" />
                <span className="hidden sm:inline">{t.soundOn}</span>
              </>
            )}
          </button>

          <button
            onClick={abrirExpandido}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
          >
            <Maximize2 className="h-4 w-4" />
            <span>{t.fullscreen}</span>
          </button>
        </div>
      </div>

      {/* Contenedor del video (Normal o Expandido con Zoom & Pan) */}
      <div
        ref={containerRef}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onWheel={onWheel}
        className={
          expandido
            ? "fixed inset-0 z-50 flex touch-none select-none items-center justify-center overflow-hidden bg-black cursor-grab active:cursor-grabbing"
            : "relative flex items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl"
        }
      >
        <div
          className="flex h-full w-full items-center justify-center"
          style={
            expandido
              ? {
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transition: dragRef.current.activo
                  ? "none"
                  : "transform 0.15s ease-out",
              }
              : undefined
          }
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            disablePictureInPicture
            onDoubleClick={() => {
              if (!expandido) abrirExpandido();
            }}
            muted={silenciado}
            className={
              expandido
                ? rotado
                  ? `max-w-none rotate-90 transition-all duration-300 ${estirar ? "object-fill" : "object-contain"
                  }`
                  : `h-full w-full transition-all duration-300 ${estirar ? "object-fill" : "object-contain"
                  }`
                : "w-full max-h-[80vh] object-contain"
            }
            style={
              expandido && rotado
                ? { width: "100dvh", height: "100vw" }
                : undefined
            }
          />
        </div>

        {/* Controles flotantes al tocar la pantalla en modo Expandido */}
        {expandido && mostrarControles && (
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            className="absolute bottom-5 left-1/2 z-10 flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-zinc-950/90 px-3 py-2 shadow-2xl backdrop-blur-md sm:rounded-full"
          >
            <button
              onClick={() => setSilenciado(!silenciado)}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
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
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${rotado
                ? "bg-emerald-500 text-zinc-950"
                : "text-white hover:bg-white/10"
                }`}
            >
              <RotateCw className="h-4 w-4" />
              <span>{t.rotate}</span>
            </button>

            <button
              onClick={() => setEstirar((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${estirar
                ? "bg-sky-500 text-zinc-950"
                : "text-white hover:bg-white/10"
                }`}
            >
              <Expand className="h-4 w-4" />
              <span>{estirar ? t.original : t.stretch}</span>
            </button>

            <button
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.4).toFixed(2))))}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
              title="Acercar zoom"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <button
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.4).toFixed(2)));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                })
              }
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
              title="Alejar zoom"
            >
              <ZoomOut className="h-4 w-4" />
            </button>

            {(zoom > 1 || pan.x !== 0 || pan.y !== 0) && (
              <button
                onClick={resetVista}
                className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
                title="Centrar y restablecer zoom"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{zoom.toFixed(1)}x</span>
              </button>
            )}

            <button
              onClick={() => setMostrarControles(false)}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
              title="Ocultar barra de controles"
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>{t.hide}</span>
            </button>

            <button
              onClick={cerrarExpandido}
              className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <Minimize2 className="h-4 w-4" />
              <span>{t.exit}</span>
            </button>
          </div>
        )}

        {!enVivo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/85 p-6 text-center">
            <Wifi className="h-9 w-9 animate-pulse text-emerald-400" />
            <p className="mt-3 text-sm font-semibold text-white">{estado}</p>
            <p className="mt-1 max-w-xs text-xs text-zinc-400">
              {t.waitingDesc}
            </p>
          </div>
        )}

        {emisorDesconectado && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/90 p-6 text-center">
            <Wifi className="h-9 w-9 text-rose-400" />
            <p className="mt-3 text-base font-bold text-white">
              El emisor se ha desconectado
            </p>
            <p className="mt-1 max-w-xs text-xs text-zinc-400">
              La transmisión ha finalizado o se perdió la conexión con el emisor.
            </p>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onVolver();
              }}
              className="mt-5 rounded-full bg-rose-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
            >
              Salir de la sala
            </button>
          </div>
        )}

        {necesitaToque && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 p-4">
            <button
              onClick={(e) => {
                e.stopPropagation();
                videoRef.current?.play();
                audioCtxRef.current?.resume().catch(() => {});
                setNecesitaToque(false);
              }}
              className="rounded-full bg-emerald-500 px-6 py-3 text-sm font-bold text-zinc-950 shadow-lg hover:bg-emerald-400"
            >
              {t.tapToPlay}
            </button>
          </div>
        )}
      </div>

      {/* Guía rápida de controles para espectadores (Android y PC) */}
      <div className="mt-4 rounded-2xl border border-emerald-500/25 bg-zinc-900/80 p-4 text-xs text-zinc-300">
        <p className="mb-3 rounded-xl bg-emerald-500/15 px-3 py-2 text-center font-semibold text-emerald-300">
          {t.tipFullscreen}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-emerald-400">
              {t.guideMobileTitle}
            </p>
            <ul className="mt-1.5 space-y-1 text-zinc-400">
              <li>• {t.guideMobile1}</li>
              <li>• {t.guideMobile2}</li>
              <li>• {t.guideMobile3}</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-sky-400">{t.guidePcTitle}</p>
            <ul className="mt-1.5 space-y-1 text-zinc-400">
              <li>• {t.guidePc1}</li>
              <li>• {t.guidePc2}</li>
              <li>• {t.guidePc3}</li>
            </ul>
          </div>
        </div>
        <p className="mt-3 border-t border-zinc-800 pt-2 text-right text-[11px] text-zinc-500">
          SyCast <strong className="text-zinc-300">v1.1</strong> ·{" "}
          <strong className="text-zinc-300">hckrmn</strong>
        </p>
      </div>
    </div>
  );
}
