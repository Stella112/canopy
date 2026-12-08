"use client";
import { useEffect, useState } from "react";
import { shareLinks } from "@/lib/share";

/** WhatsApp / Telegram / X / copy. `path` is site-relative; the origin is added in the browser. */
export function ShareBar({ path, text, title = "Share" }: { path: string; text: string; title?: string }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}${path}`;
  const l = shareLinks(url, text);
  const btn = "rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-stone-300 bg-white hover:bg-stone-50";
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">{title}</p>
      <div className="flex flex-wrap gap-2">
        <a className={btn} href={l.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <a className={btn} href={l.telegram} target="_blank" rel="noopener noreferrer">Telegram</a>
        <a className={btn} href={l.x} target="_blank" rel="noopener noreferrer">X</a>
        <button className={btn} onClick={() => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
