import React, { useState, useEffect, useRef } from "react";
import { doToast } from "../utils/toastHelper";
import { Sparkles, SendHorizonal, Copy, Trash2, RotateCcw, Settings, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";

const SUGGESTIONS = [
  "How do I troubleshoot MQTT connection issues?",
  "What's the best way to structure MQTT topics?",
  "How do I implement MQTT authentication?",
  "What are MQTT wildcards and how do I use them?",
  "How do I optimize MQTT performance?",
  "What's the difference between MQTT and WebSockets?",
];

const getTimestamp = () => {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
};

export default function AiSuggestions() {
  const defaultInitialMessage = {
    role: "assistant",
    content:
      "Hi! 👋 Ask me anything about MQTT configuration, SSL/TLS, best practices, or click a suggested prompt below.",
    timestamp: getTimestamp(),
  };

  const [messages, setMessages] = useState([defaultInitialMessage]);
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
    const defaultMessage = {
      role: "assistant",
      content:
        "Hi! 👋 Ask me anything about MQTT configuration, SSL/TLS, best practices, or click a suggested prompt below.",
      timestamp: getTimestamp(),
    };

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
          setMessages([defaultMessage]);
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
      setMessages([defaultMessage]);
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
  }, []);

  const handleSend = async () => {
    if (!input.trim()) return;

    if (!aiEnabled || !apiKeyPresent) {
      doToast.error("AI is not enabled or API key is missing. Open Settings to configure.");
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
      doToast.error(`Error: ${err.message || "Unknown error"}`);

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
    doToast.success("Copied to clipboard!");
  };

  const handleDeleteMessage = (index) => {
    const newMessages = messages.filter((_, i) => i !== index);
    const finalMessages = newMessages.length > 0 ? newMessages : [defaultInitialMessage];
    setMessages(finalMessages);
    window.api.saveAiConversationHistory(finalMessages);
  };

  const handleClearChat = () => {
    if (window.confirm("Are you sure you want to clear the chat history? This cannot be undone.")) {
      setMessages([defaultInitialMessage]);
      setInput("");
      setError(null);
      window.api.saveAiConversationHistory([defaultInitialMessage]);
      doToast.success("Chat cleared");
      // Refresh AI settings from store and refocus the input so it becomes active immediately
      try {
        window.api?.getSettings?.().then((settings) => {
          const ai = settings?.ai || {};
          setAiEnabled(!!ai.enabled);
          setApiKeyPresent(Boolean(ai.apiKey && ai.apiKey.trim()));
          setTimeout(() => inputRef.current?.focus(), 50);
        });
      } catch {
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    }
  };

  const handleOpenSettings = () => {
    navigate("/settings");
  };

  return (
    <div className="p-4 w-full space-y-4 h-full flex flex-col">
      <BackButton to="/" className="pt-4 pl-2" />

      <div className="border-b pb-4">
        <h2 className="text-3xl font-bold text-slate-800 flex items-center gap-2 mb-1">
          <Sparkles className="text-purple-600" size={28} /> AI Suggestions
        </h2>
        <p className="text-slate-600 text-sm">
          Get AI-powered help with MQTT configuration, troubleshooting, and best practices.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-3 animate-pulse">
          <AlertCircle className="text-red-500 flex-shrink-0 mt-0.5" size={18} />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        </div>
      )}

      {(!aiEnabled || !apiKeyPresent) && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="text-yellow-600 flex-shrink-0 mt-0.5" size={18} />
          <div className="flex-1">
            <p className="text-sm font-medium text-yellow-800 mb-2">AI is not configured yet.</p>
            <button
              onClick={handleOpenSettings}
              className="text-sm bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1.5 rounded transition flex items-center gap-2"
            >
              <Settings size={16} /> Go to Settings
            </button>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6 flex-1 min-h-0">
        <div className="space-y-2">
          <h4 className="text-lg font-semibold text-slate-700 flex items-center gap-2">
            <Sparkles size={18} className="text-purple-500" />
            Suggested Prompts
          </h4>
          <div className="space-y-2">
            {SUGGESTIONS.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => setInput(prompt)}
                disabled={!aiEnabled || !apiKeyPresent || loading}
                className="w-full text-left text-xs px-3 py-2.5 rounded-lg bg-gradient-to-r from-purple-50 to-purple-100 hover:from-purple-100 hover:to-purple-200 border border-purple-200 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-md"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 flex flex-col bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-slate-50 to-white">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-xs px-4 py-3 rounded-lg text-sm whitespace-pre-wrap break-words group relative ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-br-none shadow-md"
                      : "bg-slate-200 text-slate-800 rounded-bl-none shadow-sm"
                  }`}
                >
                  <div>{msg.content}</div>
                  <div className={`text-xs mt-1 opacity-70 ${msg.role === "user" ? "text-purple-100" : "text-slate-600"}`}>
                    {msg.timestamp}
                  </div>

                  <div className="absolute -right-20 top-2 group-hover:flex hidden gap-1">
                    <button
                      onClick={() => handleCopyMessage(msg.content)}
                      className="p-1 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 transition"
                      title="Copy message"
                    >
                      <Copy size={14} />
                    </button>
                    {idx !== 0 && (
                      <button
                        onClick={() => handleDeleteMessage(idx)}
                        className="p-1 bg-red-200 hover:bg-red-300 rounded text-red-700 transition"
                        title="Delete message"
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
                <div className="bg-slate-200 text-slate-800 px-4 py-3 rounded-lg rounded-bl-none">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: "100ms" }} />
                      <span className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: "200ms" }} />
                    </div>
                    <span className="text-xs text-slate-600 ml-1">AI is thinking...</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-slate-200 bg-white p-4 space-y-2">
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
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm transition"
                disabled={!aiEnabled || !apiKeyPresent || loading}
                placeholder={aiEnabled && apiKeyPresent ? "Ask me anything... (Shift+Enter for new line)" : "Configure AI in Settings first"}
              />
              <button
                onClick={handleSend}
                disabled={!aiEnabled || !apiKeyPresent || loading || !input.trim()}
                className="bg-purple-600 hover:bg-purple-700 disabled:bg-slate-400 text-white px-4 py-2.5 rounded-lg transition flex items-center gap-2 font-medium"
                title={!aiEnabled || !apiKeyPresent ? "AI disabled or API key missing" : loading ? "AI is responding..." : "Send message"}
              >
                <SendHorizonal size={18} />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={handleClearChat}
                disabled={messages.length <= 1 || loading}
                className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition flex items-center gap-1 text-slate-700"
                title="Clear entire chat history"
              >
                <RotateCcw size={14} /> Clear
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
