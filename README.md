<div align="center">
  <h1>SyCast v1.1</h1>
  <p><b>Transmisión sincronizada multiplataforma en tiempo real · Web, PWA, Android, TV Box &amp; TV Stick</b></p>

  <a href="https://sycast.vercel.app/">
    <img src="https://img.shields.io/badge/Web%20App-sycast.vercel.app-10B981?style=for-the-badge&logo=vercel&logoColor=white" alt="SyCast Web" />
  </a>
  <a href="https://github.com/hckrmn1/sync-cast/actions">
    <img src="https://img.shields.io/badge/Android%20%26%20TV%20Box-SyCast--v1.1.apk-3DDC84?style=for-the-badge&logo=android&logoColor=black" alt="APK" />
  </a>
  <a href="https://ko-fi.com/hckrmn">
    <img src="https://img.shields.io/badge/Support-Ko--fi-FF5E5B?style=for-the-badge&logo=ko-fi&logoColor=white" alt="Ko-fi" />
  </a>
</div>

---

## ¿Qué es SyCast?

**SyCast** convierte cualquier grupo de celulares, tablets, laptops, **TV Box** o **TV Stick** en una sala de proyección sincronizada en segundos, sin cables HDMI y sin subir archivos a la nube.

El emisor genera un código corto de **4 caracteres** (ej. `https://sycast.vercel.app/A7K2`) y un **código QR**. Los espectadores escanean o ingresan el código y ven y escuchan exactamente lo mismo en tiempo real vía **WebRTC**.

---

## Características Principales

### 1. Multiplataforma Real (Web + Android + TV Box / TV Stick)
- **Web & PWA Instalable:** Funciona en Chrome, Edge, Safari y navegadores de TV; instalable como app desde el navegador.
- **APK Nativa Universal (`SyCast-v1.1.apk`):**
  - **En Celular Android:** Captura nativa de pantalla y aplicaciones en **segundo plano** (`MediaProjection` + `ScreenCastService`) para transmitir juegos (ej. Free Fire) o apps mientras juegas.
  - **Audio Interno del Juego/App:** Captura en Android 10+ mediante `AudioPlaybackCaptureConfiguration` (`24 kHz PCM`) enviado por `DataChannel` de baja latencia (`sycast_audio`).
  - **Rotación Automática Real:** Detecta `size.x > size.y` (`getRealSize`) y reconfigura `VirtualDisplay` + `videoSource.adaptOutputFormat` al instante entre vertical y horizontal.
  - **En TV Box / TV Stick:** Detección automática de modo TV (`LEANBACK_LAUNCHER` + `esTVBox()`), oculta botones móviles y activa navegación por control remoto (D-pad) con foco visible.

### 2. Fuentes de Transmisión y Control de Calidad
- **4 Fuentes en el Emisor:**
  1. **Pantalla o Aplicación** (con audio del sistema/pestaña en Chrome/Edge o captura nativa en Android APK).
  2. **Película / Video Local** (`.mp4`, `.webm` directo del dispositivo con audio original, sin subirlo a servidores).
  3. **Diapositivas / Imágenes** (control *Anterior / Siguiente* en tiempo real).
  4. **Cámara en Vivo (Live Cam)** con cambio instantáneo entre cámara **Frontal** y **Trasera**.
- **Selector de Calidad (`480p` / `720p` / `1080p`):** Tanto el emisor como cada receptor pueden ajustar su calidad de video (`Fluida`, `HD`, `Máxima`).
- **Voz en Vivo:** Botón dedicado para mezclar el micrófono sobre el audio de origen mediante Web Audio API.

### 3. Escalabilidad en Árbol P2P y Auto-Reconexión
- **Topología en Árbol P2P (`MAX_HIJOS_POR_NODO = 3`):** El emisor envía a máximo 3 nodos y cada espectador retransmite automáticamente hasta a otros 3 (`1 → 3 → 9 → 27 → 81`), permitiendo conectar **30+ dispositivos** sin saturar el Wi-Fi del emisor.
- **Auto-Reconexión:** Si un espectador entra a la sala *antes* de que el emisor inicie la transmisión, se reconecta automáticamente en cuanto comienza el envío.

### 4. Experiencia del Espectador (Pantalla Completa Táctil)
- **Pantalla completa unificada** en Android, iPhone y PC.
- **Zoom (1x–4x) + Movimiento libre simultáneo** con 2 dedos (pellizco y arrastre) en móvil o rueda + clic en PC.
- **Girar 90°** sin recortar la imagen, **Estirar / Original** (`object-fill` / `object-contain`), **Mute instantáneo** (`GainNode`) y barra flotante que se auto-oculta a los **2.5 segundos**.

### 5. Multi-Idioma y Ciberseguridad
- **5 Idiomas integrados:** Español (`ES`), Inglés (`EN`), Chino (`ZH`), Portugués (`PT`) y Ruso (`RU`).
- **Hardening de Seguridad:** Tráfico cifrado obligatorio (`usesCleartextTraffic="false"`), validación de origen en `WebView`, cabeceras HTTP (`X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`) y sanitización de códigos de sala.

---

## Stack Tecnológico

- **Web / Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, WebRTC (PeerJS), Web Audio API.
- **Android / TV Box:** Java nativo, `stream-webrtc-android`, OkHttp WebSocket, `MediaProjection`, `AudioPlaybackCaptureConfiguration`.
- **CI/CD & Hosting:** Vercel (Web/PWA) + GitHub Actions (compilación automática de `SyCast-v1.1.apk`).

---

## Instalación Local (Web)

```bash
npm install
npm run dev
```

---

Desarrollado por **hckrmn** · Apoya el proyecto en **[ko-fi.com/hckrmn](https://ko-fi.com/hckrmn)**.
