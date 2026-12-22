"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Auth from "@/components/Auth";
import { useNavigate } from "@/hooks/useNavigate";

function AuthWithParams() {
  const navigate = useNavigate();
  const confirmNotice = useSearchParams().get("estado") === "confirmar";
  return <Auth navigate={navigate} confirmNotice={confirmNotice} />;
}

export default function AuthPage() {
  return (
    <Suspense fallback={null}>
      <AuthWithParams />
    </Suspense>
  );
}
