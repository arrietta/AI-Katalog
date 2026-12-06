import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowUp, Coffee, Cpu, Gift, RotateCcw, Smartphone, SquarePen, Watch } from 'lucide-react';
import Logo from '../assets/LogoMark.svg';
import ProductCard from '../components/ProductCard';
import { useChatSocket } from '../hooks/useChatSocket';
import { getProductsByIds } from '../lib/api';
import { parseBlocks, parseInline, shortName } from '../lib/assistantText';

const STORAGE_KEY = 'chat_messages';
const MAX_STORED = 60;
const RESTORE_TURNS = 6;

const SUGGESTIONS = [
  { icon: Smartphone, text: 'Подбери чехол для iPhone 15 Pro' },
  { icon: Watch, text: 'Смарт-часы до 20 000 ₸' },
  { icon: Gift, text: 'Что подарить коллеге до 3 000 ₸?' },
  { icon: Coffee, text: 'Кружка с именем в подарок' },
];

const makeId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function loadMessages() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    // An answer that was mid-stream when the page closed will never finish.
    return saved.filter((m) => !m.streaming);
  } catch {
    return [];
  }
}

function saveMessages(messages) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.filter((m) => !m.streaming).slice(-MAX_STORED)));
  } catch {
    /* storage full or unavailable */
  }
}

function Inline({ text, products }) {
  return parseInline(text).map((token, i) => {
    if (token.type === 'bold') return <strong key={i} className="font-semibold">{token.text}</strong>;
    if (token.type === 'product') {
      // Full cards arrive after the answer; until then use the names sent with the search results.
      const product = products?.find((p) => p.id === token.id);
      if (!product) return null;
      return (
        <Link
          key={i}
          to={`/product/${product.id}`}
          className="mx-0.5 inline-flex items-center rounded-md bg-brand-soft px-1.5 py-px align-baseline text-[0.9em] font-medium text-brand hover:underline"
        >
          {shortName(product.name, 6)}
        </Link>
      );
    }
    return <Fragment key={i}>{token.text}</Fragment>;
  });
}

function RichText({ text, products, streaming }) {
  const blocks = parseBlocks(text);
  return (
    <div className={`space-y-2 break-words ${streaming ? 'streaming' : ''}`}>
      {blocks.map((block, i) => {
        if (block.type === 'gap') return null;
        if (block.type === 'ul') {
          return (
            <ul key={i} className="space-y-1.5 pl-1">
              {block.lines.map((line, j) => (
                <li key={j} className="flex gap-2">
                  <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-brand" />
                  <span><Inline text={line} products={products} /></span>
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === 'h') {
          return <p key={i} className="font-semibold"><Inline text={block.lines[0]} products={products} /></p>;
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            <Inline text={block.lines.join('\n')} products={products} />
          </p>
        );
      })}
    </div>
  );
}

function AssistantAvatar() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface">
      <img src={Logo} alt="" className="size-5" />
    </span>
  );
}

function TypingDots() {
  return (
    <span className="flex items-center gap-1.5 py-1.5" aria-label="Ассистент думает">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-2 rounded-full bg-muted animate-blink" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </span>
  );
}

function Message({ msg, onRetry }) {
  if (msg.role === 'user') {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg bg-brand px-4 py-2.5 text-[15px] leading-relaxed text-white sm:max-w-[75%]">
          {msg.text}
        </div>
      </div>
    );
  }

  if (msg.role === 'error') {
    return (
      <div className="flex items-start gap-3 animate-fade-in">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-danger/15 text-danger">
          <AlertCircle className="size-4" />
        </span>
        <div className="rounded-3xl rounded-tl-lg border border-danger/30 bg-danger/10 px-4 py-3 text-[15px]">
          <p>{msg.text}</p>
          {msg.retry && (
            <button onClick={() => onRetry(msg)} className="mt-2 flex items-center gap-1.5 text-sm font-medium text-danger hover:underline">
              <RotateCcw className="size-3.5" /> Повторить
            </button>
          )}
        </div>
      </div>
    );
  }

  const loadingProducts = !msg.streaming && msg.productIds?.length > 0 && !msg.products;
  return (
    <div className="flex items-start gap-3 animate-fade-in">
      <AssistantAvatar />
      <div className="min-w-0 flex-1 space-y-4 pt-1 text-[15px] leading-relaxed">
        {msg.text ? (
          <RichText text={msg.text} products={msg.products || msg.candidates} streaming={msg.streaming} />
        ) : (
          <TypingDots />
        )}

        {loadingProducts && (
          <div className="flex gap-3 overflow-hidden">
            {msg.productIds.slice(0, 3).map((id) => <div key={id} className="skeleton h-60 w-44 shrink-0 rounded-2xl" />)}
          </div>
        )}
        {msg.products?.length > 0 && (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
            {msg.products.map((p) => (
              <div key={p.id} className="w-44 shrink-0 snap-start sm:w-auto">
                <ProductCard product={p} compact eager />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Chat() {
  const [messages, setMessages] = useState(loadMessages);
  const [input, setInput] = useState('');
  const [params, setParams] = useSearchParams();
  const scrollRef = useRef(null);
  const textareaRef = useRef(null);
  const initialQuery = useRef(params.get('q'));
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const busy = messages.some((m) => m.streaming);

  useEffect(() => saveMessages(messages), [messages]);

  const handleEvent = useCallback((event) => {
    const updateStreaming = (fn) =>
      setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, ...fn(m) } : m)));

    switch (event.type) {
      case 'candidates':
        updateStreaming(() => ({ candidates: event.products }));
        break;
      case 'delta':
        updateStreaming((m) => ({ text: m.text + event.text }));
        break;
      case 'done': {
        const streamingMsg = messagesRef.current.find((m) => m.streaming);
        updateStreaming(() => ({ text: event.text, productIds: event.product_ids, streaming: false }));
        if (streamingMsg && event.product_ids?.length) {
          getProductsByIds(event.product_ids)
            .catch((err) => {
              console.error('Не удалось загрузить товары', err);
              return [];
            })
            .then((products) =>
              setMessages((prev) =>
                prev.map((m) => (m.id === streamingMsg.id ? { ...m, products, candidates: undefined } : m)),
              ),
            );
        }
        break;
      }
      case 'error':
      case 'disconnected': {
        if (event.type === 'disconnected' && !messagesRef.current.some((m) => m.streaming)) break;
        const lastUser = [...messagesRef.current].reverse().find((m) => m.role === 'user');
        const text = event.type === 'error' ? event.message : 'Соединение прервалось. Попробуйте ещё раз.';
        setMessages((prev) =>
          [...prev.filter((m) => !(m.streaming && !m.text)), { id: makeId(), role: 'error', text, retry: lastUser?.text }].map(
            (m) => (m.streaming ? { ...m, streaming: false } : m),
          ),
        );
        break;
      }
      default:
        break;
    }
  }, []);

  const { status, send } = useChatSocket(handleEvent);

  // A fresh connection has no memory: hand it the recent dialogue so follow-ups still make sense.
  useEffect(() => {
    if (status !== 'open') return;
    const history = messagesRef.current
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.text && !m.streaming)
      .slice(-RESTORE_TURNS)
      .map((m) => ({ role: m.role, content: m.text }));
    if (history.length) send({ type: 'restore', history });
  }, [status, send]);

  const submit = useCallback(
    (raw) => {
      const text = raw.trim();
      if (!text || messagesRef.current.some((m) => m.streaming)) return;
      const user = { id: makeId(), role: 'user', text };
      if (send({ message: text })) {
        setMessages((prev) => [...prev, user, { id: makeId(), role: 'assistant', text: '', streaming: true }]);
      } else {
        setMessages((prev) => [
          ...prev,
          user,
          { id: makeId(), role: 'error', text: 'Нет соединения с сервером. Проверьте, что бэкенд запущен.', retry: text },
        ]);
      }
      setInput('');
    },
    [send],
  );

  const retry = (errorMsg) => {
    const prev = messagesRef.current;
    const idx = prev.findIndex((m) => m.id === errorMsg.id);
    // Drop the failed question too — submit() adds it again.
    const userIdx = idx > 0 && prev[idx - 1].role === 'user' ? idx - 1 : idx;
    const next = prev.slice(0, userIdx).concat(prev.slice(idx + 1));
    messagesRef.current = next;
    setMessages(next);
    submit(errorMsg.retry);
  };

  const newChat = () => {
    setMessages([]);
    send({ type: 'reset' });
    textareaRef.current?.focus();
  };

  // Send a question passed from another page (?q=...) once connected.
  useEffect(() => {
    if (status === 'open' && initialQuery.current) {
      submit(initialQuery.current);
      initialQuery.current = null;
      setParams({}, { replace: true });
    }
  }, [status, submit, setParams]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // While streaming, follow the text only if the user hasn't scrolled up to read something.
    if (!busy || el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
      el.scrollTo({ top: el.scrollHeight, behavior: busy ? 'auto' : 'smooth' });
    }
  }, [messages, busy]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit(input);
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h))] flex-col">
      <div className="border-b border-line/60">
        <div className="mx-auto flex h-12 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold">AI-ассистент</span>
            <span className="hidden items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted sm:inline-flex">
              <Cpu className="size-3" /> работает локально
            </span>
            <span
              className={`size-2 rounded-full ${status === 'open' ? 'bg-accent' : status === 'connecting' ? 'bg-amber-400' : 'bg-danger'}`}
              title={status === 'open' ? 'Подключено' : 'Нет соединения'}
            />
          </div>
          {!isEmpty && (
            <button
              onClick={newChat}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-fg disabled:opacity-50"
            >
              <SquarePen className="size-4" /> Новый чат
            </button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
          {isEmpty ? (
            <div className="flex min-h-[50dvh] flex-col items-center justify-center text-center">
              <div className="relative mb-6">
                <div className="glow absolute inset-0 rounded-full bg-brand/40 blur-2xl" />
                <img src={Logo} alt="" className="relative size-16" />
              </div>
              <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Чем могу помочь?</h1>
              <p className="mt-2 max-w-md text-muted">
                Опишите, что ищете, — я найду подходящие товары в каталоге и подскажу, на что обратить внимание.
              </p>
              <div className="mt-10 grid w-full gap-3 sm:grid-cols-2">
                {SUGGESTIONS.map(({ icon: Icon, text }) => (
                  <button
                    key={text}
                    onClick={() => submit(text)}
                    disabled={status !== 'open'}
                    className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left text-sm transition hover:border-brand/50 hover:bg-surface-2 disabled:opacity-60"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                      <Icon className="size-4" />
                    </span>
                    <span className="text-muted group-hover:text-fg">{text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-7">
              {messages.map((msg) => <Message key={msg.id} msg={msg} onRetry={retry} />)}
            </div>
          )}
        </div>
      </div>

      <div className="bg-gradient-to-t from-bg via-bg to-transparent">
        <div className="mx-auto w-full max-w-3xl px-4 pb-3 pt-2 sm:px-6 sm:pb-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(input);
            }}
            className="flex items-end gap-2 rounded-3xl border border-line bg-surface p-2 shadow-lg shadow-black/5 transition focus-within:border-brand/60"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Например: чехол для Samsung Galaxy S24 до 2 000 ₸"
              aria-label="Сообщение ассистенту"
              className="max-h-40 flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] placeholder:text-subtle focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy || status !== 'open'}
              aria-label="Отправить"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-white transition hover:bg-brand-hover disabled:bg-surface-3 disabled:text-subtle"
            >
              <ArrowUp className="size-5" />
            </button>
          </form>
          <p className="mt-2 text-center text-xs text-subtle">
            {status === 'open'
              ? 'Ассистент может ошибаться — проверяйте цены на сайте магазина'
              : status === 'connecting'
                ? 'Подключение к ассистенту…'
                : 'Нет соединения с сервером, переподключаемся…'}
          </p>
        </div>
      </div>
    </div>
  );
}
