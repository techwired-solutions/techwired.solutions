"use client";

import { useEffect, useRef, useState } from "react";
import { detectLanguage, fallbackReply, guideReply, type GuideReply } from "@/lib/assistant";

type Message = GuideReply & { role: "user" | "assistant"; language?: string; source?: string };

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState("auto");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const ne = language === "ne";

  useEffect(() => {
    if (!open) return;
    field.current?.focus();
    const controller = new AbortController();
    fetch("/api/assistant", { signal: controller.signal }).then(r => r.json()).then(d => setAvailable(d.aiAvailable === true)).catch(() => {});
    return () => controller.abort();
  }, [open]);

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, busy]);

  function close() { setOpen(false); launcher.current?.focus(); }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setInput(""); setBusy(true);
    setMessages(m => [...m.slice(-19), { role: "user", text: message, links: [] }]);
    const lang = detectLanguage(message, language);
    const known = guideReply(message, lang);
    let reply: Message = { ...(known ?? fallbackReply(lang)), role: "assistant", language: lang, source: known ? "guide" : "fallback" };
    if (!known && useAI && available) {
      try {
        const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, language, useAI: true }), signal: AbortSignal.timeout(20_000) });
        const data = await response.json();
        reply = typeof data.text === "string" ? { ...data, role: "assistant" } : { ...fallbackReply(lang, "unavailable"), role: "assistant", source: "fallback", language: lang };
      } catch { reply = { ...fallbackReply(lang, "unavailable"), role: "assistant", source: "fallback", language: lang }; }
    }
    setMessages(m => [...m, reply]); setBusy(false);
    field.current?.focus();
  }

  return (
    <aside className="assistant-shell fixed bottom-5 right-4 z-50 sm:bottom-7 sm:right-7">
      {open && <div id="techwired-assistant" ref={panel} role="dialog" aria-modal="true" aria-labelledby="assistant-title" className="assistant-panel mb-3 flex w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-teal/30 bg-[#0d1329] shadow-2xl" onKeyDown={e => {
        if (e.key === "Escape") { e.preventDefault(); close(); }
        if (e.key === "Tab") {
          const nodes = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select, a[href]');
          if (!nodes?.length) return;
          const first = nodes[0], last = nodes[nodes.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }}>
        <header className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div><h2 id="assistant-title" className="font-semibold text-ink">Techwired guide <span className="text-teal">✦</span></h2><p className="mt-1 text-xs text-muted">English · नेपाली · Romanized Nepali</p></div>
          <button type="button" onClick={close} aria-label="Close assistant" className="rounded-lg px-3 py-1 text-xl text-muted hover:text-ink">×</button>
        </header>
        <div className="flex items-center justify-between gap-3 px-5 pt-3 text-xs text-muted">
          <label>Language <select aria-label="Assistant language" value={language} onChange={e => setLanguage(e.target.value)} className="ml-2 rounded border border-white/20 bg-void p-1 text-ink"><option value="auto">Auto</option><option value="en">English</option><option value="ne">नेपाली</option></select></label>
          <span>{available ? "Guide + optional AI" : "Built-in guide ready"}</span>
        </div>
        <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions" aria-busy={busy}>
          <p className="mb-5 text-sm leading-relaxed text-muted" lang={ne ? "ne" : "en"}>{ne ? "नमस्ते! उत्पादन, सेवा वा सम्पर्कबारे सोध्नुहोस्।" : "Namaste! Ask about our products, a project idea, or how to reach us. नेपालीमा पनि सोध्न सक्नुहुन्छ।"}</p>
          {messages.map((m, i) => <div key={i} lang={m.language} className={`mb-4 rounded-xl p-3 text-sm leading-relaxed ${m.role === "user" ? "ml-7 bg-teal/15 text-ink" : "mr-3 border border-white/10 bg-white/5 text-ink"}`}>
            <span className="mb-1 block text-[10px] text-muted">{m.role === "user" ? (ne ? "तपाईं" : "You") : m.source === "ai" ? "AI · verify important details" : m.source === "fallback" ? "Guide · contact recommended" : "Site guide"}</span>
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
            {m.links?.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{m.links.map(link => <a key={link.href} href={link.href} onClick={() => { if (link.href.startsWith("#")) close(); }} target={link.href.startsWith("https:") ? "_blank" : undefined} rel={link.href.startsWith("https:") ? "noopener noreferrer" : undefined} className="rounded-full border border-teal/30 px-3 py-1 text-xs text-teal hover:bg-teal/10">{link.label} ↗</a>)}</div>}
          </div>)}
          {busy && <p role="status" className="text-sm text-teal">{ne ? "जवाफ तयार हुँदैछ…" : "Preparing an answer…"}</p>}
          <div ref={end} />
        </div>
        <div className="border-t border-white/10 px-4 py-3">
          <div className="mb-3 flex flex-wrap gap-2">{(ne ? ["उत्पादनहरू", "Dashain Cards", "सम्पर्क"] : ["Our products", "Dashain Cards", "Start a project"]).map(q => <button key={q} disabled={busy} onClick={() => send(q)} className="rounded-full border border-white/20 px-3 py-1 text-xs text-muted hover:border-teal hover:text-teal disabled:opacity-50">{q}</button>)}</div>
          <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void send(input); }}>
            <input ref={field} aria-label="Message the Techwired guide" value={input} onChange={e => setInput(e.target.value)} maxLength={1000} placeholder={ne ? "यहाँ सोध्नुहोस्…" : "Ask in English or नेपाली…"} className="min-w-0 flex-1 rounded-lg border border-white/20 bg-void px-3 py-2 text-sm text-ink" />
            <button type="submit" disabled={!input.trim() || busy} aria-label="Send message to guide" className="rounded-lg bg-teal px-4 text-void disabled:opacity-40">↑</button>
          </form>
          {available && <label className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-muted"><input type="checkbox" checked={useAI} onChange={e => setUseAI(e.target.checked)} className="mt-1 accent-teal" />{ne ? "थप प्रश्नका लागि AI प्रयोग गर्नुहोस्। यस्ता प्रश्न Google Gemini मा पठाइन्छन्।" : "Use AI for other questions. Those messages are sent to Google Gemini."}</label>}
          <p className="mt-2 text-[10px] leading-relaxed text-muted">{ne ? "गाइडका सामान्य उत्तर यही ब्राउजरमा तयार हुन्छन्। गोप्य वा व्यक्तिगत विवरण नपठाउनुहोस्।" : "Built-in answers stay in this browser. Don’t share private or sensitive details."}</p>
        </div>
      </div>}
      <button ref={launcher} aria-label={open ? "Close Techwired guide" : "Open Techwired guide"} aria-expanded={open} aria-controls="techwired-assistant" onClick={() => open ? close() : setOpen(true)} className="ml-auto flex items-center gap-2 rounded-full border border-teal/40 bg-void px-5 py-3 text-sm text-ink shadow-xl transition-colors hover:bg-surface"><span className="text-teal">✦</span> {open ? "Close guide" : "Ask Techwired"}<span className="text-xs text-muted">EN / ने</span></button>
    </aside>
  );
}
