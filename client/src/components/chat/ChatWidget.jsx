import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { chatApi } from '../../services/chat.service.js';

const SUGGESTIONS = [
  'Show packages for Varanasi',
  'Budget options under ₹15,000',
  'Stays in Prayagraj',
  'How do booking and cancellation work?',
];

function RichText({ text, onNav }) {
  const lines = String(text || '').split('\n');
  return (
    <>
      {lines.map((line, li) => {
        if (!line.trim()) return <div key={li} className="h-2" />;
        const parts = line.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\/(?:packages|accommodation)\/[a-zA-Z0-9-]+)/g);
        return (
          <p key={li} className="leading-relaxed">
            {parts.map((part, pi) => {
              if (!part) return null;
              if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={pi} className="font-semibold text-navy">{part.slice(2, -2)}</strong>;
              }
              const mdMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
              if (mdMatch) {
                const href = mdMatch[2];
                if (href.startsWith('/')) {
                  return <Link key={pi} to={href} onClick={onNav} className="font-semibold text-saffron underline">{mdMatch[1]}</Link>;
                }
                return <span key={pi}>{mdMatch[1]}</span>;
              }
              if (part.startsWith('/') && (part.startsWith('/packages/') || part.startsWith('/accommodation/'))) {
                return <Link key={pi} to={part} onClick={onNav} className="font-semibold text-saffron underline break-all">{part}</Link>;
              }
              return <span key={pi}>{part}</span>;
            })}
          </p>
        );
      })}
    </>
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    chatApi.status().then((s) => setAiEnabled(s.aiEnabled)).catch(() => {});
  }, []);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy, open]);

  const sendMessage = async (text) => {
    const msg = text.trim();
    if (!msg || busy) return;
    const history = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: 'user', content: msg }]);
    setInput('');
    setBusy(true);
    try {
      const res = await chatApi.send(msg, history);
      if (res.aiUsed) setAiEnabled(true);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply, recommendations: res.recommendations || [], notice: res.notice || '' }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: err.response?.data?.message || 'Sorry, I could not reach the server. Please try again shortly.', recommendations: [], notice: '' }]);
    } finally {
      setBusy(false);
    }
  };

  const closeWidget = () => setOpen(false);

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {open && (
        <div className="mb-3 flex h-[500px] max-h-[78vh] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-3xl border border-navy/10 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-navy px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-saffron font-display text-lg font-bold">K</div>
              <div>
                <div className="font-display text-base font-bold leading-tight">Kumbh Sahayak</div>
                <div className="flex items-center gap-1.5 text-[11px] text-white/70">
                  <span className={`h-1.5 w-1.5 rounded-full ${aiEnabled ? 'bg-emerald-400' : 'bg-gold'}`} />
                  {aiEnabled ? 'AI Travel Assistant' : 'Live Catalog Assistant'}
                </div>
              </div>
            </div>
            <button onClick={closeWidget} aria-label="Close chat" className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-cream/60 px-3 py-4 text-xs">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-tl-sm bg-white p-3 shadow-sm">
                  <div className="font-semibold text-navy">Namaste! I'm Kumbh Sahayak.</div>
                  <p className="mt-1 text-navy/75">Ask me about our pilgrimage packages, hotel stays, or transport. I use live catalog prices and never invent bookings.</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => sendMessage(s)} className="rounded-full border border-saffron/30 bg-white px-2.5 py-1.5 text-[11px] font-medium text-saffron hover:bg-saffron hover:text-white">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm ${m.role === 'user' ? 'rounded-br-sm bg-navy text-white' : 'rounded-tl-sm bg-white text-navy'}`}>
                  {m.role === 'user' ? <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p> : <RichText text={m.content} onNav={closeWidget} />}
                  {m.recommendations?.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-navy/10 pt-2">
                      {m.recommendations.map((r) => (
                        <Link key={r.path} to={r.path} onClick={closeWidget} className="block rounded-xl bg-cream px-2.5 py-2 transition hover:bg-saffron/10">
                          <div className="text-[11px] font-semibold text-navy">{r.title} {r.isSample && <span className="font-normal text-amber-700">(Sample)</span>}</div>
                          <div className="mt-0.5 flex items-center justify-between text-[10px] text-navy/70">
                            <span>{r.subtitle}</span>
                            <span className="font-semibold text-saffron">{r.priceLabel}</span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                  {m.notice && <p className="mt-2 border-t border-navy/5 pt-1.5 text-[10px] italic text-navy/50">{m.notice}</p>}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white px-4 py-3 text-navy/60 shadow-sm">Checking live details...</div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); sendMessage(input); }} className="border-t border-navy/10 bg-white px-3 py-2.5">
            <div className="flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={1000}
                placeholder="Ask about packages, stays, transport..."
                className="flex-1 rounded-xl border border-navy/15 bg-cream/40 px-3 py-2.5 text-xs text-navy outline-none focus:border-saffron"
              />
              <button type="submit" disabled={busy || !input.trim()} className="rounded-xl bg-saffron px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-navy disabled:opacity-50" aria-label="Send message">
                Send
              </button>
            </div>
            <p className="mt-1.5 text-center text-[9px] text-navy/45">Never share passwords, OTPs, or card details. We are an independent travel agency.</p>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close travel assistant' : 'Open travel assistant'}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-saffron text-white shadow-soft transition hover:bg-navy"
      >
        {open ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
        )}
      </button>
    </div>
  );
}
