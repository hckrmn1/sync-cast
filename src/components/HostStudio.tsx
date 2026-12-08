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
  QrCode,
  Radio,
  RefreshCw,
  Share2,
  Square,
  Users,
  Copy,
  Check,
  SlidersHorizontal,
} from "lucide-react";
import type Peer from "peerjs";
import LanguageSelector, { useSyCastLang } from "@/components/LanguageSelector";

type FuenteTipo = "pantalla" | "video" | "slides" | "camara" | "nativo";
type CalidadTipo = "baja" | "media" | "alta";

const MAX_HIJOS_POR_NODO = 3;
const CALIDADES: Record<CalidadTipo, { bitrate: number; scale: number; label: string }> = {
  baja: { bitrate: 600_000, scale: 2, label: "Fluida (480p)" },
  media: { bitrate: 1_500_000, scale: 1.25, label: "HD (720p)" },
  alta: { bitrate: 3_500_000, scale: 1, label: "Máxima (1080p)" },
};

interface NodoArbol {
  id: string;
  hijos: string[];
}

interface SyCastBridge {
  iniciarCapturaNativa?: (roomCode: string) => void;
  detenerCapturaNativa?: () => void;
  compartir?: (url: string) => void;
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
  const [calidad, setCalidad] = useState<CalidadTipo>("media");
  const [copiado, setCopiado] = useState(false);
  const [tabActiva, setTabActiva] = useState<"fuente" | "invitar">("fuente");

  const [slides, setSlides] = useState<string[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);

  const peerRef = useRef<Peer | null>(null);
  const streamSalidaRef = useRef<MediaStream | null>(null);
  const arbolRef = useRef<NodoArbol[]>([]);
  const directosRef = useRef<string[]>([]);
  const connsRef = useRef<Record<string, { send: (data: unknown) => void }>>({});
  const callsRef = useRef<Record<string, ReturnType<Peer["call"]>>>({});
  const calidadRef = useRef<CalidadTipo>("media");
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const videoArchivoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceStreamRef = useRef<MediaStream | null>(null);

  const peerIdHost = `synccast-${salaId}`;
  const joinUrl =
    typeof window !== "undefined" ? `${window.location.origin}/${salaId}` : "";

  const getBridge = (): SyCastBridge | undefined =>
    (window as unknown as { SyCastAndroid?: SyCastBridge }).SyCastAndroid;

  // Inicializar PeerJS (excepto cuando la APK nativa toma el control de la sala)
  const iniciarPeerWeb = () => {
    let mounted = true;
    import("peerjs").then(({ default: PeerClass }) => {
      if (!mounted) return;
      peerRef.current?.destroy();
      const peer = new PeerClass(peerIdHost);
      peerRef.current = peer;

      peer.on("open", () => {
        setEstadoPeer("Sala activa · Modo Árbol P2P");
        arbolRef.current = [{ id: peerIdHost, hijos: [] }];
      });

      peer.on("connection", (conn) => {
        conn.on("open", () => {
          const viewerId = conn.peer;
          connsRef.current[viewerId] = conn;
          setEspectadores((prev) =>
            prev.includes(viewerId) ? prev : [...prev, viewerId]
          );

          const padre = arbolRef.current.find(
            (n) => n.hijos.length < MAX_HIJOS_POR_NODO
          );

          if (!padre || padre.id === peerIdHost) {
            if (padre) padre.hijos.push(viewerId);
            if (!directosRef.current.includes(viewerId)) {
              directosRef.current.push(viewerId);
            }
            if (streamSalidaRef.current) {
              const call = peer.call(viewerId, streamSalidaRef.current);
              callsRef.current[viewerId] = call;
              aplicarCalidadEnCall(call, calidadRef.current);
            }
          } else {
            padre.hijos.push(viewerId);
            conn.send({ type: "relay", parentId: padre.id });
          }

          if (!arbolRef.current.some((n) => n.id === viewerId)) {
            arbolRef.current.push({ id: viewerId, hijos: [] });
          }
        });
        conn.on("data", (data: unknown) => {
          const msg = data as { type?: string; level?: CalidadTipo };
          if (msg?.type === "quality" && msg.level && CALIDADES[msg.level]) {
            const call = callsRef.current[conn.peer];
            if (call) aplicarCalidadEnCall(call, msg.level);
          }
        });
        conn.on("close", () => {
          const viewerId = conn.peer;
          delete connsRef.current[viewerId];
          delete callsRef.current[viewerId];
          setEspectadores((prev) => prev.filter((id) => id !== viewerId));
          directosRef.current = directosRef.current.filter(
            (id) => id !== viewerId
          );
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
    };
  };

  useEffect(() => {
    const cleanup = iniciarPeerWeb();

    const onNativeStarted = () => {
      // Avisar a los espectadores ya conectados que se reconecten al servicio nativo
      Object.values(connsRef.current).forEach((c) => {
        try {
          c.send({ type: "reconnect" });
        } catch {
          // Ignorar
        }
      });
      setTimeout(() => {
        peerRef.current?.destroy();
        peerRef.current = null;
      }, 250);
      setFuente("nativo");
      setEstadoPeer("Transmitiendo pantalla nativa en 2do plano");
    };

    window.addEventListener("sycast-native-started", onNativeStarted);
    return () => {
      cleanup();
      window.removeEventListener("sycast-native-started", onNativeStarted);
      peerRef.current?.destroy();
      streamSalidaRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerIdHost]);

  const aplicarCalidadEnCall = (
    call: ReturnType<Peer["call"]>,
    nivel: CalidadTipo
  ) => {
    const pc = call?.peerConnection;
    if (!pc) return;
    const cfg = CALIDADES[nivel];
    const aplicar = () => {
      pc.getSenders().forEach((sender) => {
        if (sender.track?.kind === "video") {
          const params = sender.getParameters();
          if (!params.encodings || params.encodings.length === 0) {
            params.encodings = [{}];
          }
          params.encodings[0].maxBitrate = cfg.bitrate;
          params.encodings[0].scaleResolutionDownBy = cfg.scale;
          params.degradationPreference = "maintain-framerate";
          sender.setParameters(params).catch(() => {});
        }
      });
    };
    if (pc.connectionState === "connected") {
      aplicar();
    } else {
      pc.addEventListener("connectionstatechange", () => {
        if (pc.connectionState === "connected") aplicar();
      });
    }
  };

  const cambiarCalidadHost = (nuevo: CalidadTipo) => {
    setCalidad(nuevo);
    calidadRef.current = nuevo;
    Object.values(callsRef.current).forEach((c) => aplicarCalidadEnCall(c, nuevo));
  };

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

    if (peerRef.current) {
      directosRef.current.forEach((viewerId) => {
        const call = peerRef.current?.call(viewerId, combinado);
        if (call) {
          callsRef.current[viewerId] = call;
          aplicarCalidadEnCall(call, calidadRef.current);
        }
      });
    }
  };

  const detenerTransmision = () => {
    if (fuente === "nativo") {
      getBridge()?.detenerCapturaNativa?.();
      iniciarPeerWeb();
    }
    sourceStreamRef.current?.getTracks().forEach((t) => t.stop());
    streamSalidaRef.current?.getTracks().forEach((t) => t.stop());
    sourceStreamRef.current = null;
    streamSalidaRef.current = null;
    if (videoPreviewRef.current) videoPreviewRef.current.srcObject = null;
    setFuente(null);
    setTieneAudioOrigen(null);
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

  const iniciarPantalla = async () => {
    const bridge = getBridge();
    if (bridge?.iniciarCapturaNativa) {
      bridge.iniciarCapturaNativa(salaId);
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      alert("Tu navegador no soporta compartir pantalla.");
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
      try {
        const streamSoloVideo = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
        setFuente("pantalla");
        actualizarStreamSalida(streamSoloVideo);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Permiso denegado o cancelado";
        alert(`No se pudo iniciar la captura de pantalla (${msg}).`);
      }
    }
  };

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

  const compartirEnlace = async () => {
    const bridge = getBridge();
    if (bridge?.compartir) {
      bridge.compartir(joinUrl);
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: `SyCast · Sala ${salaId}`,
          text: `Únete a mi transmisión en vivo en SyCast:`,
          url: joinUrl,
        });
        return;
      } catch {
        // Fallback a copiar
      }
    }
    copiarEnlace();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:py-6">
      {/* Cabecera compacta */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            onClick={onVolver}
            className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 hover:border-emerald-500"
            title={t.backHome}
          >
            <img src="/icon.svg" alt="SyCast" className="h-6 w-6 rounded-md" />
            <span className="text-xs font-bold text-white">SyCast</span>
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold sm:text-xl">
              <Radio className="h-4 w-4 text-emerald-400" />
              {t.studioTitle} ·{" "}
              <span className="font-mono text-emerald-400">{salaId}</span>
            </h1>
            <p className="text-[11px] text-zinc-400">{estadoPeer}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageSelector lang={lang} onChange={changeLang} />
          <select
            value={calidad}
            onChange={(e) => cambiarCalidadHost(e.target.value as CalidadTipo)}
            className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 outline-none"
            title="Calidad de envío"
          >
            <option value="baja">Calidad: Fluida (480p)</option>
            <option value="media">Calidad: HD (720p)</option>
            <option value="alta">Calidad: Máxima (1080p)</option>
          </select>
          <div className="flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold">
            <Users className="h-3.5 w-3.5 text-emerald-400" />
            {espectadores.length}
          </div>
          {fuente !== "nativo" && (
            <button
              onClick={toggleMic}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                micActivo
                  ? "bg-rose-600 text-white"
                  : "border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
              }`}
              title="Agrega tu voz sobre la transmisión (el audio del video/película va aparte)"
            >
              {micActivo ? (
                <Mic className="h-3.5 w-3.5" />
              ) : (
                <MicOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {micActivo ? "Voz (Mic): ON" : "Voz (Mic): OFF"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* PANTALLA DE TRANSMISIÓN ARRIBA (compacta, sin tapar controles en TV/apaisado) */}
      <div className="mb-4 overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl">
        <div className="relative">
          <video
            ref={videoPreviewRef}
            autoPlay
            muted
            playsInline
            className={
              fuente && fuente !== "nativo"
                ? "w-full max-h-[42vh] object-contain"
                : "hidden"
            }
          />

          {!fuente && (
            <div className="flex flex-col items-center justify-center bg-zinc-950/95 px-4 py-5 text-center">
              <Radio className="h-7 w-7 text-emerald-400" />
              <h3 className="mt-2 text-sm font-bold text-white sm:text-base">
                {t.howToStart}
              </h3>
              <ol className="mt-1.5 max-w-lg space-y-0.5 text-left text-[11px] text-zinc-400 sm:text-xs">
                <li>{t.step1}</li>
                <li>{t.step2}</li>
                <li>{t.step3}</li>
              </ol>
            </div>
          )}

          {fuente === "nativo" && (
            <div className="flex min-h-[190px] flex-col items-center justify-center bg-zinc-950 p-5 text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-400">
                ● EN VIVO EN SEGUNDO PLANO · Sala {salaId}
              </span>
              <p className="mt-2 max-w-sm text-xs text-zinc-400">
                Ya puedes cambiar a otra aplicación o juego (como Free Fire); los
                espectadores están viendo tu pantalla.
              </p>
            </div>
          )}

          {/* Barra inferior dentro de la vista previa (Audio + Detener) */}
          {fuente && (
            <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/90 px-3 py-2 text-[11px]">
              <span
                className={
                  tieneAudioOrigen || micActivo || fuente === "nativo"
                    ? "font-semibold text-emerald-400"
                    : "font-semibold text-amber-300"
                }
              >
                {fuente === "nativo"
                  ? "Captura nativa Android activa (Video + Micrófono)"
                  : micActivo && tieneAudioOrigen
                  ? "Sonido: Video del origen + Tu voz (Mic) ACTIVOS"
                  : micActivo
                  ? "Sonido: Solo tu voz (Mic) ACTIVA"
                  : tieneAudioOrigen
                  ? "Sonido: Audio del origen ACTIVO"
                  : "Sin audio: marca 'Compartir audio' en Chrome/Edge"}
              </span>

              <button
                onClick={detenerTransmision}
                className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
              >
                <Square className="h-3 w-3 fill-white" />
                Detener
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Controles de Diapositivas si están activas */}
      {fuente === "slides" && slides.length > 0 && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5">
          <button
            onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
            disabled={slideIdx === 0}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> {t.prevSlide}
          </button>
          <span className="text-xs font-medium text-zinc-300">
            {slideIdx + 1} / {slides.length}
          </span>
          <button
            onClick={() =>
              setSlideIdx((i) => Math.min(slides.length - 1, i + 1))
            }
            disabled={slideIdx === slides.length - 1}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            {t.nextSlide} <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* PESTAÑAS ORDENADAS: Fuente vs Invitar/QR */}
      <div className="mb-4 flex gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 p-1.5">
        <button
          onClick={() => setTabActiva("fuente")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
            tabActiva === "fuente"
              ? "bg-emerald-500 text-zinc-950"
              : "text-zinc-300 hover:bg-zinc-800"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {t.whatToStream}
        </button>
        <button
          onClick={() => setTabActiva("invitar")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
            tabActiva === "invitar"
              ? "bg-sky-500 text-zinc-950"
              : "text-zinc-300 hover:bg-zinc-800"
          }`}
        >
          <QrCode className="h-4 w-4" />
          {t.roomCode}: {salaId}
        </button>
      </div>

      {/* Contenido de Pestaña 1: Fuentes */}
      {tabActiva === "fuente" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            onClick={iniciarPantalla}
            className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left text-sm font-medium hover:border-emerald-500"
          >
            <MonitorUp className="h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold">{t.srcScreen}</p>
              <p className="text-[11px] text-zinc-400">{t.srcScreenDesc}</p>
            </div>
          </button>

          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left text-sm font-medium hover:border-emerald-500">
            <Film className="h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold">{t.srcVideo}</p>
              <p className="text-[11px] text-zinc-400">{t.srcVideoDesc}</p>
            </div>
            <input
              type="file"
              accept="video/*"
              onChange={handleVideoLocal}
              className="hidden"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left text-sm font-medium hover:border-emerald-500">
            <ImageIcon className="h-5 w-5 shrink-0 text-sky-400" />
            <div>
              <p className="font-semibold">{t.srcSlides}</p>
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
            className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left text-sm font-medium hover:border-emerald-500"
          >
            <Camera className="h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold">{t.srcCam}</p>
              <p className="text-[11px] text-zinc-400">{t.srcCamDesc}</p>
            </div>
          </button>

          {fuente === "camara" && (
            <button
              onClick={() => iniciarCamara(!camaraTrasera)}
              className="sm:col-span-2 flex items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {camaraTrasera ? t.switchCamFront : t.switchCamBack}
            </button>
          )}
        </div>
      )}

      {/* Contenido de Pestaña 2: Código, QR y Botón Compartir con ícono Share2 */}
      {tabActiva === "invitar" && (
        <div className="mx-auto max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            {t.roomCode}
          </p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-emerald-400">
            {salaId}
          </p>
          {joinUrl && (
            <div className="mx-auto mt-4 inline-block rounded-xl bg-white p-3">
              <QRCodeSVG value={joinUrl} size={160} />
            </div>
          )}

          <div className="mt-5 flex gap-2">
            <button
              onClick={copiarEnlace}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-700 py-2.5 text-xs font-semibold hover:bg-zinc-800"
            >
              {copiado ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" /> {t.copied}
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> {t.copyLink}
                </>
              )}
            </button>

            <button
              onClick={compartirEnlace}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-sky-400"
            >
              <Share2 className="h-4 w-4" />
              Compartir
            </button>
          </div>
        </div>
      )}

      {/* Elementos ocultos para captura de archivo/slides */}
      <video
        ref={videoArchivoRef}
        controls
        className="mt-4 w-full rounded-xl"
        hidden={fuente !== "video"}
      />
      <canvas ref={canvasRef} width={1280} height={720} className="hidden" />
    </div>
  );
}
