# SyCast — Transmisión Sincronizada Multi-Dispositivo

> **Convierte cualquier grupo de celulares, tablets, laptops o televisores en una sala de proyección sincronizada en segundos, sin cables y directo desde el navegador.**

🌐 **Demo en vivo:** [https://sync-cast-nine.vercel.app](https://sync-cast-nine.vercel.app/)  
📱 **Instalable como App (PWA)** en Android, iOS y Escritorio desde Chrome/Edge.

---

## ¿Qué problema resuelve?

En aulas universitarias, reuniones de trabajo, presentaciones comerciales o noches de cine en grupo, compartir una pantalla o película suele requerir cables HDMI, proyectores costosos, cuentas en plataformas externas o subir archivos pesados a la nube.

**SyCast** elimina esa fricción: el emisor genera un **código QR**, los asistentes lo escanean con su teléfono y en segundos todos ven y escuchan exactamente lo mismo en tiempo real.

---

## Características Principales

- **Conexión Instantánea por Código QR:** Cada sala genera un código único (`SYNC-XXXX`) y un QR escaneable sin registros ni contraseñas obligatorias.
- **3 Fuentes de Transmisión desde el Emisor:**
  1. **Pantalla o Aplicación:** Comparte pestañas, programas o toda la pantalla con audio del sistema (Chrome / Edge).
  2. **Película / Video Local:** Reproduce archivos `.mp4` / `.webm` directo desde el dispositivo y envía video + audio original sin subir el archivo a ningún servidor.
  3. **Diapositivas / Imágenes:** Carga múltiples láminas y contrólalas con *Anterior / Siguiente* en tiempo real.
- **Micrófono en Vivo Mezclado:** Activa el micrófono para narrar una presentación o comentar un video mientras se transmite el audio de origen.
- **Arquitectura en Árbol P2P (Escalable a 30+ dispositivos):** En lugar de saturar la conexión del emisor enviando 30 copias, cada espectador conectado actúa automáticamente como nodo retransmisor para hasta 3 dispositivos adicionales (`1 → 3 → 9 → 27 → 81`), con control de bitrate (`1.2 Mbps`) para mantener fluidez.
- **Experiencia Táctil Avanzada para Espectadores:**
  - Pantalla completa real en Android, iPhone y PC.
  - **Girar 90°** sin recortes para ver en horizontal incluso con rotación bloqueada.
  - **Zoom (1x–4x) y movimiento libre simultáneo** con 2 dedos (celular) o rueda + clic (PC).
  - Modo **Estirar / Original** y barra flotante ocultable.

---

## Casos de Uso Comercial

| Sector | Aplicación |
| :--- | :--- |
| **Educación y Capacitación** | Docentes que proyectan diapositivas y audio directamente a los celulares de sus estudiantes sin depender de proyector. |
| **Empresas y Ventas** | Demostraciones de software o catálogos en reuniones presenciales donde cada cliente sigue la presentación en su propia pantalla. |
| **Eventos y Turismo** | Guías o expositores transmitiendo audio + material visual a grupos de 20–30 personas en tiempo real. |
| **Entretenimiento** | Noches de cine sincronizadas o visualización grupal desde archivos locales o navegador. |

---

## Arquitectura Técnica

- **Frontend:** Next.js (App Router), React, TypeScript y Tailwind CSS.
- **Tiempo Real:** WebRTC mediante PeerJS con topología en árbol P2P (`MAX_HIJOS_POR_NODO = 3`) y `RTCRtpSender` con límite de bitrate (`maintain-framerate`).
- **Audio:** Web Audio API (`MediaStreamAudioDestinationNode`) para mezclar audio del sistema/archivo + micrófono en vivo.
- **Despliegue:** 100% Serverless / Static en **Vercel** (el tráfico multimedia viaja directo P2P sin consumir ancho de banda del servidor).

---

## Roadmap para Escalamiento Comercial

1. **App Nativa Android (TWA / Kotlin + `MediaProjection`):** Empaquetar la PWA para Google Play Store y habilitar captura de audio interno del sistema directamente desde celulares Android.
2. **Servidores TURN dedicados y SFU híbrido:** Garantizar conexión en redes corporativas restrictivas y escalar de 30 a 500+ espectadores simultáneos.
3. **Salas Privadas y Branding Corporativo (B2B):** Salas con PIN, logos personalizados para empresas/universidades, chat moderado y analíticas de asistencia.
4. **Monetización SaaS:** Plan gratuito (hasta 15–30 dispositivos P2P) y planes Pro/Institucionales con salas permanentes, grabación en la nube y soporte prioritario.

---

## Instalación Local

```bash
npm install
npm run dev
```

---

Desarrollado por **hckrmn** · Apoya el proyecto en [ko-fi.com/hckrmn](https://ko-fi.com/hckrmn).
