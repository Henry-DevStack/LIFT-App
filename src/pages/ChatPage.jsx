import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Trash2,
  Sparkles,
  KeyRound,
  AlertCircle,
  Bot,
  Dumbbell,
  MessageSquare,
  Utensils,
  TrendingUp,
  ChevronRight,
} from "lucide-react";
import { db } from "../services/storage";
import { sendChatMessage } from "../services/chat";
import BrandHeader from "../components/layout/BrandHeader";

const SUGGESTIONS = [
  {
    icon: Dumbbell,
    label: "Montar um treino personalizado",
    prompt: "Monte um treino personalizado considerando meu histórico e objetivo atual.",
  },
  {
    icon: MessageSquare,
    label: "Tirar dúvidas sobre exercícios",
    prompt: "Quais pontos de execução devo observar nos exercícios principais do meu treino?",
  },
  {
    icon: Utensils,
    label: "Criar uma dieta personalizada",
    prompt: "Sugira uma divisão de refeições alinhada às minhas metas de calorias e macros.",
  },
  {
    icon: TrendingUp,
    label: "Analisar minha evolução",
    prompt: "Analise meu histórico recente de treinos e me diga onde posso evoluir.",
  },
];

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [config, setConfig] = useState(() => db.getChatConfig());
  const [profile] = useState(() => db.getProfile());
  const endRef = useRef(null);

  useEffect(() => {
    setMessages(db.getChatHistory());
    setConfig(db.getChatConfig());
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSend(text) {
    const content = (text ?? input).trim();
    if (!content || loading) return;

    setError("");
    const next = [...messages, { role: "user", content }];
    setMessages(next);
    db.saveChatHistory(next);
    setInput("");
    setLoading(true);

    try {
      const reply = await sendChatMessage({
        messages: next,
        apiKey: config.apiKey,
        model: config.model,
      });
      const withReply = [...next, { role: "assistant", content: reply }];
      setMessages(withReply);
      db.saveChatHistory(withReply);
    } catch (err) {
      setError(err.message || "Não consegui responder agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    db.clearChatHistory();
    setMessages([]);
    setError("");
    setConfirmClear(false);
  }

  const hasKey = Boolean(config.apiKey);
  const firstName = profile.name?.trim() ? profile.name.trim().split(" ")[0] : "Atleta";

  return (
    <div className="relative flex flex-col min-h-[calc(100vh-6rem)]">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 h-52 -z-10 max-w-[480px] mx-auto"
        style={{
          background:
            "radial-gradient(85% 90% at 80% 10%, rgb(var(--accent-rgb) / 0.18) 0%, transparent 72%)",
        }}
      />

      <div className="px-5 pt-5">
        <BrandHeader
          rightSlot={
            <div className="flex items-center gap-2">
              {messages.length > 0 &&
                (confirmClear ? (
                  <button
                    onClick={handleClear}
                    className="h-9 px-2.5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-400 text-xs font-semibold"
                  >
                    Confirmar
                  </button>
                ) : (
                  <button
                    onClick={() => setConfirmClear(true)}
                    className="w-9 h-9 rounded-xl card-telemetry flex items-center justify-center text-textSecondary hover:text-red-400"
                    aria-label="Limpar conversa"
                  >
                    <Trash2 size={15} />
                  </button>
                ))}
              <span className="h-9 px-2.5 rounded-xl bg-accent/15 border border-accent/35 text-accent text-[11px] font-bold flex items-center">
                IA
              </span>
            </div>
          }
        />

        <div className="mb-5 relative">
          <h1 className="font-display text-[26px] font-bold tracking-tight leading-tight">
            Assistente de IA
          </h1>
          <p className="text-textSecondary text-sm mt-1">
            Seu coach inteligente de treino e nutrição.
          </p>
        </div>
      </div>

      {/* Área principal */}
      <div className="flex-1 px-5 pb-4 flex flex-col gap-3">
        {!hasKey && (
          <div className="card-telemetry rounded-2xl p-4 border-accent/30">
            <div className="flex items-center gap-2 mb-1.5">
              <KeyRound size={15} className="text-accent" />
              <p className="font-display font-semibold text-sm">Configure sua chave da API</p>
            </div>
            <p className="text-textSecondary text-xs leading-relaxed mb-3">
              Para conversar com o coach de IA usando seu histórico real, adicione sua chave da Anthropic em Ajustes.
            </p>
            <Link
              to="/config/assistente"
              className="inline-flex items-center gap-1.5 bg-accent text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
            >
              Configurar chave
            </Link>
          </div>
        )}

        {messages.length === 0 && (
          <div className="space-y-3">
            {/* Cartão de saudação do coach */}
            <div className="card-telemetry rounded-2xl p-4 flex items-center gap-3.5 border-accent/25">
              <div className="w-11 h-11 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgb(var(--accent-rgb)/0.3)]">
                <Bot size={22} className="text-accent" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm">Olá, {firstName}!</p>
                <p className="text-textSecondary text-xs mt-0.5">Como posso te ajudar hoje?</p>
              </div>
            </div>

            {/* Sugestões com ícones e chevrons */}
            <div className="space-y-2.5">
              {SUGGESTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <motion.button
                    key={item.label}
                    whileTap={{ scale: 0.98 }}
                    disabled={!hasKey || loading}
                    onClick={() => handleSend(item.prompt)}
                    className="w-full card-telemetry rounded-2xl p-3.5 flex items-center gap-3 text-left hover:border-accent/40 transition-colors disabled:opacity-50"
                  >
                    <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/25 flex items-center justify-center shrink-0">
                      <Icon size={17} className="text-accent" />
                    </div>
                    <span className="flex-1 text-sm font-medium">{item.label}</span>
                    <ChevronRight size={16} className="text-textSecondary shrink-0" />
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-accent text-white self-end rounded-br-md shadow-[0_4px_14px_rgb(var(--accent-rgb)/0.3)]"
                  : "card-telemetry self-start rounded-bl-md"
              }`}
            >
              {m.content}
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card-telemetry rounded-2xl rounded-bl-md px-4 py-3 self-start flex gap-1.5"
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
                className="w-1.5 h-1.5 rounded-full bg-accent"
              />
            ))}
          </motion.div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl px-4 py-3 flex items-start gap-2">
            <AlertCircle size={15} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-300 leading-relaxed">{error}</p>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Campo de envio fixado logo acima da TabBar */}
      <div className="sticky bottom-[66px] bg-bg/92 backdrop-blur-xl px-5 py-3 border-t border-border/70 flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Sparkles size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-accent" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={hasKey ? "Pergunte algo..." : "Configure sua chave em Ajustes"}
            disabled={!hasKey || loading}
            className="w-full bg-surface border border-border rounded-full pl-10 pr-4 py-3 text-sm placeholder:text-textSecondary focus:outline-none focus:border-accent disabled:opacity-50"
          />
        </div>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => handleSend()}
          disabled={!hasKey || loading || !input.trim()}
          className="shrink-0 w-11 h-11 rounded-full bg-accent text-white flex items-center justify-center disabled:opacity-40 shadow-[0_4px_14px_rgb(var(--accent-rgb)/0.4)]"
          aria-label="Enviar mensagem"
        >
          <Send size={16} />
        </motion.button>
      </div>
    </div>
  );
}
