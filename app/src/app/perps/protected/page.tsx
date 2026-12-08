"use client";
import { useEffect, useState } from "react";
import { ProtectedPosition } from "@/components/ProtectedPosition";

export default function ProtectedPerpsPage() {
  const [feed, setFeed] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(false);
  useEffect(() => { setFeed(new URLSearchParams(window.location.search).get("feed") ?? undefined); setReady(true); }, []);
  return ready ? <ProtectedPosition initialFeed={feed} /> : null;
}
