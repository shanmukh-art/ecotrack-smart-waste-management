import { useEffect, useRef, useState } from 'react';
import {
  FiCpu,
  FiRefreshCw,
  FiSend,
  FiShield,
  FiTool,
  FiTrash2,
  FiCheckCircle,
  FiAlertCircle,
} from 'react-icons/fi';
import { chatService } from '../services';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const ROLE_CONFIG = {
  CITIZEN: {
    title: 'Citizen EcoAssistant',
    subtitle: 'Create requests, track pickups, check notifications & smart bins',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    headerGradient: 'from-[#14532D] to-[#059669]',
    welcome:
      'Hi! I am your Citizen EcoAssistant connected to EcoTrack live data. I can submit new waste pickup requests, check your request & collection statuses, cancel your eligible requests, check smart bins, and manage your notifications.',
    prompts: [
      'Show my recent waste requests and their current status',
      'Create a High priority Plastic waste request at Benz Circle, Vijayawada for overflowing plastic bags',
      'Check my unread notifications and summarize them',
      'Show smart bins near me that are above 70% full',
    ],
  },
  WORKER: {
    title: 'Field Crew Assistant',
    subtitle: 'Manage assigned pickups, update statuses & log collections',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    headerGradient: 'from-[#14532D] to-[#047857]',
    welcome:
      'Hi! I am your Field Crew Assistant with RBAC access to your own dispatch queue. I can list your assigned tasks, update your availability, accept/start pickups, complete collections with recorded weight, and review your completed logs.',
    prompts: [
      'Show all of my currently assigned or in-progress pickup tasks',
      'Update my worker availability to Available',
      'Show my recent completed collections and total weight',
      'Check my unread dispatch notifications',
    ],
  },
  ADMIN: {
    title: 'Municipal Command AI',
    subtitle: 'Full fleet dispatch, user/worker management, smart bins & analytics',
    badgeClass: 'bg-forest-100 bg-emerald-50 text-[#14532D] border-emerald-300',
    headerGradient: 'from-[#0f3f22] via-[#14532D] to-[#059669]',
    welcome:
      'Welcome, Administrator. I have full RBAC command access to EcoTrack live MongoDB operations: analytics queries, worker dispatch & assignments, request status control, user activation, smart-bin sensor simulation, and system notifications.',
    prompts: [
      'Give me a live overview of pending requests, overflowing bins, and completion rate',
      'List all overflowing or full smart bins (>= 70%) and run a sensor tick',
      'Show pending waste requests and available workers ready for dispatch',
      'Show top worker performance and monthly collection totals',
    ],
  },
};

const renderInlineBold = (text) => {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-gray-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
};

const FormattedMessage = ({ content }) => {
  const lines = String(content || '').split('\n');
  return (
    <div className="space-y-1 text-sm leading-relaxed break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
};

const EcoTrackChatbot = ({ onActionExecuted }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const role = user?.role || 'CITIZEN';
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.CITIZEN;

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: cfg.welcome,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [tools, setTools] = useState([]);
  const [showTools, setShowTools] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    setMessages([
      {
        id: `welcome-${role}`,
        role: 'assistant',
        content: (ROLE_CONFIG[role] || ROLE_CONFIG.CITIZEN).welcome,
      },
    ]);
  }, [role]);

  useEffect(() => {
    let active = true;
    chatService
      .capabilities()
      .then((res) => {
        if (active) setTools(res.data?.tools || []);
      })
      .catch(() => {
        if (active) setTools([]);
      });
    return () => {
      active = false;
    };
  }, [role]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const sendText = async (rawText) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome' && !m.id.startsWith('welcome-') && !m.error)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await chatService.sendMessage({
        message: text,
        history: historyForApi,
      });

      const payload = res.data || {};
      const botMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: payload.reply || 'Done.',
        actionsExecuted: payload.actionsExecuted || [],
        model: payload.model,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (payload.mutated && onActionExecuted) {
        await onActionExecuted();
        showToast('Dashboard updated from AI assistant action.', 'success');
      }
    } catch (err) {
      const errText = extractErrorMessage(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: `Request failed: ${errText}`,
          error: true,
        },
      ]);
      showToast(errText, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendText(input);
  };

  const handleClear = () => {
    setMessages([
      {
        id: `welcome-${role}-${Date.now()}`,
        role: 'assistant',
        content: cfg.welcome,
      },
    ]);
  };

  return (
    <aside
      aria-label="EcoTrack AI Assistant"
      className="bg-white rounded-2xl border border-gray-200/90 shadow-sm flex flex-col h-[640px] xl:h-[calc(100vh-8.5rem)] xl:min-h-[560px] xl:max-h-[760px] overflow-hidden"
    >
      {/* Header */}
      <div className={`bg-gradient-to-r ${cfg.headerGradient} text-white px-4 py-3.5 shrink-0`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
              <FiCpu className="h-5 w-5 text-emerald-200" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold font-display truncate">{cfg.title}</h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-white/20 text-white">
                  <FiShield className="h-2.5 w-2.5" /> {role}
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/90 truncate">{cfg.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowTools((s) => !s)}
              title="View role-permitted AI tools"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <FiTool className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              title="Clear chat"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <FiTrash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showTools && (
          <div className="mt-3 pt-2.5 border-t border-white/15">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100 mb-1.5">
              Authorized RBAC Tools ({tools.length})
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {tools.map((t) => (
                <span
                  key={t.name}
                  title={t.description}
                  className="px-2 py-0.5 rounded-md bg-black/20 text-[10px] font-mono text-emerald-50"
                >
                  {t.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="px-3.5 py-2.5 border-b border-gray-100 bg-gray-50/70 shrink-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
          Quick Actions
        </p>
        <div className="flex flex-wrap gap-1.5">
          {cfg.prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending}
              onClick={() => sendText(prompt)}
              className="text-left text-[11px] font-medium px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 hover:border-emerald-400 hover:bg-emerald-50/70 hover:text-[#14532D] transition-colors disabled:opacity-50 line-clamp-1 max-w-full"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#f9fafb]">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                  isUser
                    ? 'bg-[#14532D] text-white rounded-br-sm'
                    : msg.error
                      ? 'bg-red-50 border border-red-200 text-red-800 rounded-bl-sm'
                      : 'bg-white border border-gray-200/90 text-gray-800 rounded-bl-sm'
                }`}
              >
                {isUser ? (
                  <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                ) : (
                  <FormattedMessage content={msg.content} />
                )}

                {!isUser && msg.actionsExecuted && msg.actionsExecuted.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-100 flex flex-wrap gap-1.5">
                    {msg.actionsExecuted.map((act, idx) => (
                      <span
                        key={`${act.tool}-${idx}`}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          act.ok
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {act.ok ? (
                          <FiCheckCircle className="h-2.5 w-2.5" />
                        ) : (
                          <FiAlertCircle className="h-2.5 w-2.5" />
                        )}
                        {act.tool}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {!isUser && msg.model && (
                <span className="text-[10px] text-gray-400 mt-1 px-1">
                  {msg.model} • RBAC verified
                </span>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="flex items-start">
            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-gray-500 flex items-center gap-2 shadow-xs">
              <FiRefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-600" />
              Executing with {role} permissions...
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-gray-200 bg-white shrink-0 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder={`Ask ${cfg.title} to view or update data...`}
          className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:bg-white focus:border-emerald-500 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send chat message"
          className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
        >
          <FiSend className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
};

export default EcoTrackChatbot;
