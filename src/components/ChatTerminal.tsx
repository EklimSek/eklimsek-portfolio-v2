"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ChatMessage } from "@/lib/chat-types";
import { config } from "@/lib/config";
import { parseCitations, sourceHref, sourceLabel } from "@/lib/sources";
import type { UIText } from "@/i18n";

type ChatText = UIText["chat"];

/** Tiny, safe markdown: **bold**, `code` and "- " bullet lines. React escapes everything else. */
function renderText(text: string): ReactNode {
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, i) => {
      if (seg.startsWith("**") && seg.endsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-fg">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      if (seg.length > 2 && seg.startsWith("`") && seg.endsWith("`")) {
        return (
          <code key={i} className="bg-line/60 px-1 text-link">
            {seg.slice(1, -1)}
          </code>
        );
      }
      return <Fragment key={i}>{seg}</Fragment>;
    });

  return text.split("\n").map((line, i) => {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      return (
        <p key={i} className="flex gap-2 pl-1">
          <span aria-hidden className="text-accent">■</span>
          <span>{inline(bullet[1])}</span>
        </p>
      );
    }
    return line.trim() ? <p key={i}>{inline(line)}</p> : <div key={i} className="h-2" />;
  });
}

function AssistantMessage({
  message,
  streaming,
  t,
}: {
  message: ChatMessage;
  streaming: boolean;
  t: ChatText;
}) {
  const raw = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
  const { clean, ids } = parseCitations(raw);

  // Only the docs the answer actually cited, de-duplicated by section.
  const cited = [
    ...new Map(
      (message.metadata?.candidates ?? [])
        .filter((c) => ids.includes(c.id))
        .map((c) => [c.section, c]),
    ).values(),
  ];

  return (
    <div className="anim-line space-y-1 border-l-2 border-accent pl-3 text-fg/90">
      {renderText(clean)}
      {!streaming && cited.length > 0 && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 pt-2 text-xs text-muted">
          <span>{t.sources}</span>
          {cited.map((c) => {
            const href = sourceHref(c.source, c.section);
            const label = sourceLabel(c.section);
            return href ? (
              <a
                key={c.section}
                href={href}
                className="text-link underline decoration-line underline-offset-4 hover:text-fg hover:decoration-link"
              >
                {label}
              </a>
            ) : (
              <span key={c.section}>{label}</span>
            );
          })}
        </p>
      )}
    </div>
  );
}

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

// Send only the recent turns the server will use, so long chats stay small and never hit the
// server's message limit. Past answers carry the server's signature in their metadata.
const transport = new DefaultChatTransport<ChatMessage>({
  api: "/api/chat",
  prepareSendMessagesRequest: ({ id, messages }) => ({
    body: { id, messages: messages.slice(-config.chat.historyMessages) },
  }),
});

export default function ChatTerminal({ t }: { t: ChatText }) {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, error, stop } = useChat<ChatMessage>({ transport });
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = status === "submitted" || status === "streaming";

  // Scroll the log itself (not the page) to the newest line.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    sendMessage({ text: trimmed });
    setInput("");
    inputRef.current?.focus();
  };

  return (
    <section aria-label={t.label} className="w-full min-w-0">
      {/* data-theme="dark": the terminal is always a dark code window, in both page themes. */}
      <div data-theme="dark" className="pixel-shadow">
        <div className="pixel-corners flex h-[min(420px,60vh)] flex-col border-2 border-line bg-panel text-fg sm:h-[min(520px,70vh)]">
          {/* Title bar */}
          <div className="flex items-center gap-3 bg-accent px-4 py-2">
            <span aria-hidden className="flex gap-1.5">
              <span className="size-2.5 bg-on-accent" />
              <span className="size-2.5 bg-on-accent/60" />
              <span className="size-2.5 bg-on-accent/30" />
            </span>
            <p className="font-display text-sm text-on-accent">ask-eklim</p>
            <p className="ml-auto hidden font-mono text-xs text-on-accent/80 sm:block">{t.subtitle}</p>
          </div>

          {/* Log */}
          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            className="flex-1 space-y-4 overflow-y-auto px-4 py-4 font-mono text-sm leading-relaxed"
          >
            <div className="space-y-1 text-muted">
              <p className="anim-boot" style={delay(500)}>
                {t.boot}
              </p>
              <p className="anim-boot text-link" style={delay(900)}>
                {t.greeting}
              </p>
              <p className="anim-boot text-xs" style={delay(1100)}>
                {t.privacy}
              </p>
            </div>

            {messages.length === 0 && (
              <div className="anim-boot flex flex-col items-start gap-2" style={delay(1300)}>
                {t.suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-left text-link underline-offset-4 hover:text-fg hover:underline"
                  >
                    <span aria-hidden className="text-accent">$ </span>
                    {s}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="anim-line text-fg">
                  <span aria-hidden className="text-accent">$ </span>
                  {m.parts.map((p) => (p.type === "text" ? p.text : "")).join("")}
                </div>
              ) : (
                <AssistantMessage
                  key={m.id}
                  message={m}
                  t={t}
                  streaming={status === "streaming" && m.id === messages.at(-1)?.id}
                />
              ),
            )}

            {status === "submitted" && (
              <p className="text-muted">
                {t.searching} <span className="cursor-block" aria-hidden />
              </p>
            )}

            {error && (
              <p className="border-l-2 border-red-400 pl-3 text-red-300">
                {error.message.includes("Too many") ? t.errLimit : t.errGeneric}
              </p>
            )}
          </div>

          {/* Prompt */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 border-t-2 border-line px-4 py-3 font-mono text-sm"
          >
            <label htmlFor="chat-input" className="sr-only">
              {t.inputLabel}
            </label>
            <span aria-hidden className="text-accent">$</span>
            <input
              id="chat-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              maxLength={config.input.maxMessageChars}
              autoComplete="off"
              placeholder={t.placeholder}
              className="min-w-0 flex-1 bg-transparent text-fg caret-link outline-none placeholder:text-muted"
            />
            {busy ? (
              <button type="button" onClick={stop} className="pixel-btn border-2 border-accent px-3 py-1 text-fg">
                {t.stop}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="pixel-btn border-2 border-accent bg-accent px-3 py-1 text-on-accent disabled:opacity-40"
              >
                {t.ask}
              </button>
            )}
          </form>
        </div>
      </div>
      <p className="mt-4 text-xs text-muted">{t.disclaimer}</p>
    </section>
  );
}
