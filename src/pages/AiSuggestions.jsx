import React, { useState, useEffect, useRef } from "react";
import { doToast } from "../utils/toastHelper";
import { Sparkles, SendHorizonal, Copy, Trash2, RotateCcw, Settings, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";
import { useLanguage } from "../contexts/LanguageContext";

const getTimestamp = () => {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
};

export default function AiSuggestions() {
  const { t, language } = useLanguage();

  const SUGGESTIONS = [
    t('prompt1'),
    t('prompt2'),
    t('prompt3'),
    t('prompt4'),
    t('prompt5'),
    t('prompt6'),
  ];

  const getDefaultInitialMessage = () => ({
    role: "assistant",
    content: t('aiWelcomeMessage'),
    timestamp: getTimestamp(),
  });

  const [messages, setMessages] = useState([getDefaultInitialMessage()]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [apiKeyPresent, setApiKeyPresent] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Load settings and conversation history on component mount
  useEffect(() => {
    const loadSettingsAndHistory = async () => {
      try {
        if (typeof window.api === "undefined") return;

        // Load settings
        const settings = await window.api.getSettings();
        const ai = settings?.ai || {};
        setAiEnabled(!!ai.enabled);
        setApiKeyPresent(Boolean(ai.apiKey && ai.apiKey.trim()));

        // Load persisted conversation history
        const savedHistory = await window.api.getAiConversationHistory();
        if (savedHistory && Array.isArray(savedHistory) && savedHistory.length > 0) {
          setMessages(savedHistory);
        } else {
          setMessages([getDefaultInitialMessage()]);
        }
      } catch (err) {
        console.warn("AiSuggestions: could not load settings or history", err);
        setError("Failed to load conversation history");
      }
    };

    loadSettingsAndHistory();

    // Listen for settings updates
    const unsub = window.api?.onSettingsUpdated?.((newSettings) => {
      const ai = newSettings?.ai || {};
      setAiEnabled(!!ai.enabled);
      setApiKeyPresent(Boolean(ai.apiKey && ai.apiKey.trim()));
    });

    // Listen for history clear events
    const unsubHistoryCleared = window.api?.onAiConversationHistoryCleared?.(() => {
      setMessages([getDefaultInitialMessage()]);
      setInput("");
      // Refresh AI settings from store (in case external events changed them)
      try {
        window.api?.getSettings?.().then((settings) => {
          const ai = settings?.ai || {};
          setAiEnabled(!!ai.enabled);
          setApiKeyPresent(Boolean(ai.apiKey && ai.apiKey.trim()));
          // refocus input after settings refresh
          setTimeout(() => inputRef.current?.focus(), 50);
        });
      } catch {
        // ignore - best effort
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    });

    return () => {
      if (typeof unsub === "function") unsub();
      if (typeof unsubHistoryCleared === "function") unsubHistoryCleared();
    };
  }, [t]);

  // Update welcome message when language changes
  useEffect(() => {
    setMessages(prevMessages => {
      // Only update if the first message is the default welcome message (no user interaction yet)
      if (prevMessages.length === 1 && prevMessages[0].role === 'assistant') {
        const newWelcomeMsg = getDefaultInitialMessage();
        // Save the updated welcome message
        window.api?.saveAiConversationHistory?.([newWelcomeMsg]);
        return [newWelcomeMsg];
      }
      return prevMessages;
    });
  }, [language]);

  const handleSend = async () => {
    if (!input.trim()) return;

    if (!aiEnabled || !apiKeyPresent) {
      doToast.t.error('aiNotEnabledOrMissingKey');
      const errorMsg = {
        role: "assistant",
        content: "⚠️ AI is not configured. Please enable AI and provide an API key in Settings.",
        timestamp: getTimestamp(),
      };
      setMessages([...messages, errorMsg]);
      setInput("");
      return;
    }

    const userMessage = {
      role: "user",
      content: input.trim(),
      timestamp: getTimestamp(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const data = await window.api.chat(newMessages);

      if (!data) {
        throw new Error("No response from AI service");
      }

      const assistantMessage = {
        role: "assistant",
        content: data,
        timestamp: getTimestamp(),
      };

      const updatedMessages = [...newMessages, assistantMessage];
      setMessages(updatedMessages);
      window.api.saveAiConversationHistory(updatedMessages);
    } catch (err) {
      setError(err.message || "Failed to get response from AI");
      doToast.t.error('aiError', { error: err.message || 'Unknown error' });

      const errorMsg = {
        role: "assistant",
        content: `⚠️ Error: ${err.message || "Failed to get response. Please try again."}`,
        timestamp: getTimestamp(),
      };
      setMessages([...newMessages, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMessage = (content) => {
    navigator.clipboard.writeText(content);
    doToast.success(t('copiedToClipboard'));
  };

  const handleDeleteMessage = (index) => {
    const newMessages = messages.filter((_, i) => i !== index);
    const finalMessages = newMessages.length > 0 ? newMessages : [getDefaultInitialMessage()];
    setMessages(finalMessages);
    window.api.saveAiConversationHistory(finalMessages);
  };

  const handleClearChat = () => {
    if (window.confirm(t('confirmClearChat'))) {
      setMessages([getDefaultInitialMessage()]);
      setInput("");
      setError(null);
      window.api.saveAiConversationHistory([getDefaultInitialMessage()]);
      doToast.success(t('chatCleared'));
      // Refocus the input immediately
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleOpenSettings = () => {
    navigate("/settings");
  };

  return (
    <div className="p-4 w-full space-y-4 h-full flex flex-col bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-slate-900 transition-colors duration-300">
      <BackButton to="/" className="pt-4 pl-2" />

      <div className="border-b border-gray-200 dark:border-dark-border pb-4">
        <h2 className="text-3xl font-bold text-slate-800 dark:text-dark-text-primary flex items-center gap-2 mb-1">
          <Sparkles className="text-purple-600 dark:text-dark-accent-purple" size={28} /> {t('aiSuggestionsTitle')}
        </h2>
        <p className="text-slate-600 dark:text-dark-text-secondary text-sm">
          {t('aiSuggestionsSubtitle')}
        </p>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg p-3 flex items-start gap-3 animate-pulse">
          <AlertCircle className="text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" size={18} />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-800 dark:text-red-300">{error}</p>
          </div>
        </div>
      )}

      {(!aiEnabled || !apiKeyPresent) && (
        <div className="bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-700 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" size={18} />
          <div className="flex-1">
            <p className="text-sm font-medium text-yellow-800 dark:text-yellow-300 mb-2">{t('aiNotConfigured')}</p>
            <button
              onClick={handleOpenSettings}
              className="text-sm bg-yellow-600 dark:bg-dark-accent-yellow hover:bg-yellow-700 dark:hover:bg-yellow-600 text-white px-3 py-1.5 rounded transition flex items-center gap-2"
            >
              <Settings size={16} /> {t('goToSettings')}
            </button>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6 flex-1 min-h-0">
        <div className="space-y-2">
          <h4 className="text-lg font-semibold text-slate-700 dark:text-dark-text-primary flex items-center gap-2">
            <Sparkles size={18} className="text-purple-500 dark:text-dark-accent-purple" />
            {t('suggestedPrompts')}
          </h4>
          <div className="space-y-2">
            {SUGGESTIONS.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => setInput(prompt)}
                disabled={!aiEnabled || !apiKeyPresent || loading}
                className="w-full text-left text-sm px-3 py-2.5 rounded-lg bg-gradient-to-r from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/30 hover:from-purple-100 hover:to-purple-200 dark:hover:from-purple-800/40 dark:hover:to-purple-700/40 border border-purple-200 dark:border-purple-700 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-md text-gray-800 dark:text-dark-text-primary"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 flex flex-col bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm border border-slate-200 dark:border-dark-border rounded-xl shadow-sm overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-slate-50 to-white dark:from-slate-800 dark:to-slate-900">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-xs px-4 py-3 rounded-lg text-sm whitespace-pre-wrap break-words group relative ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-purple-600 to-purple-700 dark:from-purple-700 dark:to-purple-800 text-white rounded-br-none shadow-md"
                      : "bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-dark-text-primary rounded-bl-none shadow-sm"
                  }`}
                >
                  <div>{msg.content}</div>
                  <div className={`text-xs mt-1 opacity-70 ${msg.role === "user" ? "text-purple-100" : "text-slate-600 dark:text-slate-400"}`}>
                    {msg.timestamp}
                  </div>

                  <div className="absolute -right-20 top-2 group-hover:flex hidden gap-1">
                    <button
                      onClick={() => handleCopyMessage(msg.content)}
                      className="p-1 bg-slate-200 dark:bg-slate-600 hover:bg-slate-300 dark:hover:bg-slate-500 rounded text-slate-700 dark:text-slate-200 transition"
                      title={t('copyMessage')}
                    >
                      <Copy size={14} />
                    </button>
                    {idx !== 0 && (
                      <button
                        onClick={() => handleDeleteMessage(idx)}
                        className="p-1 bg-red-200 dark:bg-red-900/50 hover:bg-red-300 dark:hover:bg-red-800/50 rounded text-red-700 dark:text-red-300 transition"
                        title={t('deleteMessage')}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-dark-text-primary px-4 py-3 rounded-lg rounded-bl-none">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-slate-500 dark:bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 bg-slate-500 dark:bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "100ms" }} />
                      <span className="w-2 h-2 bg-slate-500 dark:bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "200ms" }} />
                    </div>
                    <span className="text-xs text-slate-600 dark:text-slate-400 ml-1">{t('aiThinking')}</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg-secondary p-4 space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-dark-border bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple focus:border-transparent text-sm transition"
                disabled={!aiEnabled || !apiKeyPresent || loading}
                placeholder={aiEnabled && apiKeyPresent ? t('askMeAnything') : t('configureAiFirst')}
              />
              <button
                onClick={handleSend}
                disabled={!aiEnabled || !apiKeyPresent || loading || !input.trim()}
                className="bg-purple-600 dark:bg-dark-accent-purple hover:bg-purple-700 dark:hover:bg-purple-600 disabled:bg-slate-400 dark:disabled:bg-slate-600 text-white px-4 py-2.5 rounded-lg transition flex items-center gap-2 font-medium"
                title={!aiEnabled || !apiKeyPresent ? t('aiDisabledOrMissing') : loading ? t('aiResponding') : t('sendMessage')}
              >
                <SendHorizonal size={18} />
                <span className="hidden sm:inline">{t('send')}</span>
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={handleClearChat}
                disabled={messages.length <= 1 || loading}
                className="text-xs px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-50 rounded-lg transition flex items-center gap-1 text-slate-700 dark:text-dark-text-primary"
                title={t('clearChatHistory')}
              >
                <RotateCcw size={14} /> {t('clear')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
