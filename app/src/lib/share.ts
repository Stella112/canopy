// Share links. Formats verified from official docs (docs/FACTS.md P5):
// WhatsApp wa.me/?text=, Telegram t.me/share/url?url=&text=, X x.com/intent/tweet?text=&url=.
export function shareLinks(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
    x: `https://x.com/intent/tweet?text=${t}&url=${u}`,
  };
}
