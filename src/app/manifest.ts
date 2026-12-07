import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SyncCast — Transmisión en Vivo Multi-Dispositivo",
    short_name: "SyncCast",
    description:
      "Transmite pantalla, películas locales, diapositivas y micrófono en tiempo real a múltiples dispositivos mediante código QR.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#10b981",
    orientation: "any",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
