"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Mic,
  MicOff,
  MonitorUp,
  Radio,
  RefreshCw,
  Users,
  Copy,
  Check,
} from "lucide-react";
import type Peer from "peerjs";
import LanguageSelector, { useSyCastLang } from "@/components/LanguageSelector";

type FuenteTipo = "pantalla" | "video" | "slides" | "camara";

const MAX_HIJOS_POR_NODO = 3;
const MAX_BITRATE_BPS = 1_200_000; // 1.2 Mbps óptimo para 720p fluido

interface NodoArbol {
  id: string;
  hijos: string[];
}

function generarCodigo() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let res = "";
  for (let i = 0; i < 4; i++) {
    res += chars[Math.floor(Math.random() * chars.length)];
  }
  return res;
}

export default function HostStudio({ onVolver }: { onVolver: () => void }) {
  const { lang, changeLang, t } = useSyCastLang();
  const [salaId] = useState(generarCodigo);
  const [estadoPeer, setEstadoPeer] = useState("Conectando señalización...");
  const [espectadores, setEspectadores] = useState<string[]>([]);
  const [fuente, setFuente] = useState<FuenteTipo | null>(null);
  const [micActivo, setMicActivo] = useState(false);
  const [tieneAudioOrigen, setTieneAudioOrigen] = useState<boolean | null>(null);
  const [camaraTrasera, setCamaraTrasera] = useState(true);
  const [copiado, setCopiado] = useState(false);

  // Diapositivas
  const [slides, setSlides] = useState<string[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);

  const peerRef = useRef<Peer | null>(null);
  const streamSalidaRef = useRef<MediaStream | null>(null);
  const arbolRef = useRef<NodoArbol[]>([]);
  const directosRef = useRef<string[]>([]);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const videoArchivoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceStreamRef = useRef<MediaStream | null>(null);

  const peerIdHost = `synccast-${salaId}`;

  const joinUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/${salaId}`
      : "";

  // Inicializar PeerJS como Host
  useEffect(() => {
    let mounted = true;
    import("peerjs").then(({ default: PeerClass }) => {
      if (!mounted) return;
      const peer = new PeerClass(peerIdHost);
      peerRef.current = peer;

      peer.on("open", () => {
        setEstadoPeer("Sala activa · Modo Árbol P2P (hasta 30+ dispositivos)");
        arbolRef.current = [{ id: peerIdHost, hijos: [] }];
      });

      peer.on("connection", (conn) => {
        conn.on("open", () => {
          const viewerId = conn.peer;
          setEspectadores((prev) =>
            prev.includes(viewerId) ? prev : [...prev, viewerId]
          );

          // Buscar primer nodo con cupo (< MAX_HIJOS_POR_NODO)
          const padre = arbolRef.current.find(
            (n) => n.hijos.length < MAX_HIJOS_POR_NODO
          );

          if (!padre || padre.id === peerIdHost) {
            // Conectar directo al Emisor
            if (padre) padre.hijos.push(viewerId);
            if (!directosRef.current.includes(viewerId)) {
              directosRef.current.push(viewerId);
            }
            if (streamSalidaRef.current) {
              const call = peer.call(viewerId, streamSalidaRef.current);
              limitarBitrate(call);
            }
          } else {
            // Redirigir al Nodo Relay (árbol P2P para no saturar al Emisor)
            padre.hijos.push(viewerId);
            conn.send({ type: "relay", parentId: padre.id });
          }

          // Registrar al nuevo espectador como posible Relay para futuros dispositivos
          if (!arbolRef.current.some((n) => n.id === viewerId)) {
            arbolRef.current.push({ id: viewerId, hijos: [] });
          }
        });
        conn.on("close", () => {
          const viewerId = conn.peer;
          setEspectadores((prev) => prev.filter((id) => id !== viewerId));
          directosRef.current = directosRef.current.filter((id) => id !== viewerId);
          arbolRef.current = arbolRef.current
            .filter((n) => n.id !== viewerId)
            .map((n) => ({
              ...n,
              hijos: n.hijos.filter((h) => h !== viewerId),
            }));
        });
      });

      peer.on("error", (err) => {
        setEstadoPeer(`Error: ${err.message}`);
      });
    });

    return () => {
      mounted = false;
      peerRef.current?.destroy();
      streamSalidaRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [peerIdHost]);

  const limitarBitrate = (call: ReturnType<Peer["call"]>) => {
    const pc = call?.peerConnection;
    if (!pc) return;
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "connected") {
        pc.getSenders().forEach((sender) => {
          if (sender.track?.kind === "video") {
            const params = sender.getParameters();
            if (!params.encodings || params.encodings.length === 0) {
              params.encodings = [{}];
            }
            params.encodings[0].maxBitrate = MAX_BITRATE_BPS;
            params.degradationPreference = "maintain-framerate";
            sender.setParameters(params).catch(() => {});
          }
        });
      }
    });
  };

  // Mezclar video del origen + audio del origen + micrófono opcional
  const actualizarStreamSalida = (baseStream: MediaStream) => {
    sourceStreamRef.current = baseStream;
    setTieneAudioOrigen(baseStream.getAudioTracks().length > 0);

    const ctx = audioCtxRef.current || new AudioContext();
    audioCtxRef.current = ctx;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    let audioTracks: MediaStreamTrack[] = [];
    if (micActivo && micStreamRef.current) {
      const dest = ctx.createMediaStreamDestination();
      if (baseStream.getAudioTracks().length > 0) {
        const srcAudio = ctx.createMediaStreamSource(
          new MediaStream(baseStream.getAudioTracks())
        );
        srcAudio.connect(dest);
      }
      const micAudio = ctx.createMediaStreamSource(micStreamRef.current);
      micAudio.connect(dest);
      audioTracks = dest.stream.getAudioTracks();
    } else {
      audioTracks = baseStream.getAudioTracks();
    }

    const tracks = [...baseStream.getVideoTracks(), ...audioTracks];
    const combinado = new MediaStream(tracks);
    streamSalidaRef.current = combinado;

    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = combinado;
    }

    // Enviar solo a los nodos directos (ellos retransmiten al resto en árbol)
    if (peerRef.current) {
      directosRef.current.forEach((viewerId) => {
        const call = peerRef.current?.call(viewerId, combinado);
        if (call) limitarBitrate(call);
      });
    }
  };

  const toggleMic = async () => {
    if (!micActivo) {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = mic;
        setMicActivo(true);
        if (sourceStreamRef.current) {
          actualizarStreamSalida(sourceStreamRef.current);
        }
      } catch {
        alert("No se pudo acceder al micrófono.");
      }
    } else {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicActivo(false);
      if (sourceStreamRef.current) {
        actualizarStreamSalida(sourceStreamRef.current);
      }
    }
  };

  // 4. Cámara en Vivo (Live Cam móvil / webcam)
  const iniciarCamara = async (usarTrasera = camaraTrasera) => {
    try {
      sourceStreamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: usarTrasera ? "environment" : "user" },
        audio: true,
      });
      setCamaraTrasera(usarTrasera);
      setFuente("camara");
      actualizarStreamSalida(stream);
    } catch {
      alert("No se pudo acceder a la cámara o micrófono.");
    }
  };

  // 1. Compartir Pantalla / App
  const iniciarPantalla = async () => {
    const bridge = (
      window as unknown as {
        SyCastAndroid?: { iniciarCapturaNativa?: () => void };
      }
    ).SyCastAndroid;
    if (bridge?.iniciarCapturaNativa) {
      bridge.iniciarCapturaNativa();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      alert(
        "Tu navegador no soporta compartir pantalla. Usa Chrome/Edge en PC o el botón verde superior en la APK Android."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      setFuente("pantalla");
      actualizarStreamSalida(stream);
    } catch {
      // Reintentar solo video si el navegador/sistema bloquea audio de pantalla
      try {
        const streamSoloVideo = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
        setFuente("pantalla");
        actualizarStreamSalida(streamSoloVideo);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Permiso denegado o cancelado";
        alert(`No se pudo iniciar la captura de pantalla (${msg}).`);
      }
    }
  };

  // 2. Transmitir Video / Película local
  const handleVideoLocal = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !videoArchivoRef.current) return;
    const url = URL.createObjectURL(file);
    const vid = videoArchivoRef.current;
    vid.src = url;
    vid.onloadedmetadata = () => {
      vid.play();
      const cap = (
        vid as HTMLVideoElement & { captureStream?: () => MediaStream }
      ).captureStream?.();
      if (cap) {
        setFuente("video");
        actualizarStreamSalida(cap);
      }
    };
  };

  // 3. Diapositivas / Imágenes
  const handleSlides = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const urls = files.map((f) => URL.createObjectURL(f));
    setSlides(urls);
    setSlideIdx(0);
    setFuente("slides");

    if (canvasRef.current) {
      const stream = canvasRef.current.captureStream(15);
      actualizarStreamSalida(stream);
    }
  };

  useEffect(() => {
    if (fuente !== "slides" || slides.length === 0 || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.src = slides[slideIdx];
    img.onload = () => {
      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(
        canvas.width / img.width,
        canvas.height / img.height
      );
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    };
  }, [fuente, slides, slideIdx]);

  const copiarEnlace = () => {
    navigator.clipboard.writeText(joinUrl);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            onClick={onVolver}
            className="text-xs font-medium text-zinc-400 hover:text-white"
          >
            {t.backHome}
          </button>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold">
            <Radio className="h-5 w-5 text-emerald-400" />
            {t.studioTitle}
          </h1>
          <p className="text-xs text-zinc-400">{estadoPeer}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LanguageSelector lang={lang} onChange={changeLang} />
          {fuente && (
            <div
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                tieneAudioOrigen || micActivo
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
              }`}
            >
              {micActivo
                ? "Audio: Micrófono ON (hablando en vivo)"
                : tieneAudioOrigen
                ? "Audio: Sonido del origen ACTIVO"
                : "Sin audio: marca 'Compartir audio' en Chrome/Edge"}
            </div>
          )}
          <div className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold">
            <Users className="h-4 w-4 text-emerald-400" />
            {espectadores.length} {t.connected}
          </div>
          <button
            onClick={toggleMic}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              micActivo
                ? "bg-rose-600 text-white"
                : "border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
            }`}
          >
            {micActivo ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            {micActivo ? t.micOn : t.micOff}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Panel izquierdo: Código QR y Controles de Fuente */}
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {t.roomCode}
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-emerald-400">
              {salaId}
            </p>
            {joinUrl && (
              <div className="mx-auto mt-4 inline-block rounded-xl bg-white p-3">
                <QRCodeSVG value={joinUrl} size={150} />
              </div>
            )}
            <button
              onClick={copiarEnlace}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 py-2 text-xs font-semibold hover:bg-zinc-800"
            >
              {copiado ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" /> {t.copied}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> {t.copyLink}
                </>
              )}
            </button>
          </div>

          <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {t.whatToStream}
            </p>

            <button
              onClick={iniciarPantalla}
              className="flex w-full items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-left text-sm font-medium hover:border-emerald-500"
            >
              <MonitorUp className="h-5 w-5 text-emerald-400" />
              <div>
                <p>{t.srcScreen}</p>
                <p className="text-[11px] text-zinc-400">{t.srcScreenDesc}</p>
              </div>
            </button>

            <label className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-left text-sm font-medium hover:border-emerald-500">
              <Film className="h-5 w-5 text-amber-400" />
              <div>
                <p>{t.srcVideo}</p>
                <p className="text-[11px] text-zinc-400">{t.srcVideoDesc}</p>
              </div>
              <input
                type="file"
                accept="video/*"
                onChange={handleVideoLocal}
                className="hidden"
              />
            </label>

            <label className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-left text-sm font-medium hover:border-emerald-500">
              <ImageIcon className="h-5 w-5 text-sky-400" />
              <div>
                <p>{t.srcSlides}</p>
                <p className="text-[11px] text-zinc-400">{t.srcSlidesDesc}</p>
              </div>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleSlides}
                className="hidden"
              />
            </label>

            <button
              onClick={() => iniciarCamara(camaraTrasera)}
              className="flex w-full items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-left text-sm font-medium hover:border-emerald-500"
            >
              <Camera className="h-5 w-5 text-rose-400" />
              <div>
                <p>{t.srcCam}</p>
                <p className="text-[11px] text-zinc-400">{t.srcCamDesc}</p>
              </div>
            </button>

            {fuente === "camara" && (
              <button
                onClick={() => iniciarCamara(!camaraTrasera)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {camaraTrasera ? t.switchCamFront : t.switchCamBack}
              </button>
            )}
          </div>
        </div>

        {/* Panel derecho: Vista previa en vivo */}
        <div className="lg:col-span-8">
          <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-black">
            <video
              ref={videoPreviewRef}
              autoPlay
              muted
              playsInline
              className="w-full max-h-[75vh] object-contain"
            />
            {!fuente && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/90 p-6 text-center">
                <Radio className="h-10 w-10 text-emerald-400" />
                <h3 className="mt-3 text-lg font-bold text-white">
                  {t.howToStart}
                </h3>
                <ol className="mt-4 max-w-md space-y-2 text-left text-xs text-zinc-300 sm:text-sm">
                  <li>{t.step1}</li>
                  <li>{t.step2}</li>
                  <li>{t.step3}</li>
                </ol>
              </div>
            )}
          </div>

          {fuente === "slides" && slides.length > 0 && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
              <button
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                disabled={slideIdx === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Anterior
              </button>
              <span className="text-xs font-medium text-zinc-300">
                Diapositiva {slideIdx + 1} de {slides.length}
              </span>
              <button
                onClick={() =>
                  setSlideIdx((i) => Math.min(slides.length - 1, i + 1))
                }
                disabled={slideIdx === slides.length - 1}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                Siguiente <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Elementos ocultos para captura */}
          <video ref={videoArchivoRef} controls className="mt-4 w-full rounded-xl" hidden={fuente !== "video"} />
          <canvas ref={canvasRef} width={1280} height={720} className="hidden" />
        </div>
      </div>
    </div>
  );
}
