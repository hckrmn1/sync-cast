"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import ViewerScreen from "@/components/ViewerScreen";

function SalaContent() {
  const params = useParams<{ sala: string }>();
  const router = useRouter();
  const codigo = (params?.sala || "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 16);

  return <ViewerScreen salaId={codigo} onVolver={() => router.push("/")} />;
}

export default function SalaDirectaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-zinc-400">
          Cargando sala...
        </div>
      }
    >
      <SalaContent />
    </Suspense>
  );
}
