import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import fetchWithAuth from '../api/client';
import { Bot, Send, X, Sparkles, MessageSquare, AlertTriangle, CheckCircle2, ChevronRight } from 'lucide-react';

const SUGGESTED_PROMPTS = [
  "What are my top 3 call allocation priorities?",
  "How should I handle my Critical Risk HCPs?",
  "Why is call-plan compliance driving my effectiveness score?",
  "What is the recommended multi-channel strategy for my panel?",
];

export default function RepChatbot({ repId, repName, onClose, initialContext }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hello! I am your **PharmaPulse Rep Assistant** for **${repId}**${repName ? ` (${repName})` : ''}.\n\nI am grounded in your authorized Databricks ML performance facts, Smart Alerts, and Knapsack-Optimized Call Plan.\n\nHow can I help you optimize your HCP engagements and drive prescription lift today?`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (userText) => {
    const text = userText || input;
    if (!text.trim() || loading) return;

    const newHistory = [...messages, { role: 'user', content: text }];
    setMessages(newHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetchWithAuth(`/reps/${repId}/chat`, {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          history: newHistory.slice(-6),
        }),
      });

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply || 'No response from assistant model.' },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Unable to connect to Rep Assistant service: ${err.message}. Please check your connection and try again.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chatModalOverlay" onClick={onClose}>
      <div className="chatDrawer" onClick={(e) => e.stopPropagation()} style={{ width: 560, maxWidth: '95vw', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div className="chatHeader" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--line)', background: 'var(--panel)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src="/logo.png" alt="PharmaPulse" style={{ height: 28, width: 'auto', objectFit: 'contain' }} />
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-heading)', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                Rep Assistant
              </h3>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0 }}>
                {repId} {repName ? `(${repName})` : ''} · Scoped Live Performance Context
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              color: 'var(--text-muted)',
              padding: 6,
              borderRadius: 6,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Message stream */}
        <div className="chatMessages" style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: 16, maxHeight: 'calc(100vh - 220px)' }}>
          {messages.map((m, idx) => (
            <div key={idx} className={`chatBubble ${m.role}`} style={{ maxWidth: '92%', wordBreak: 'break-word' }}>
              {m.role === 'assistant' && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 8,
                    fontSize: 10,
                    fontWeight: 700,
                    color: 'var(--blue)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  <Sparkles size={12} /> PharmaPulse Rep Assistant
                </div>
              )}
              <div className="markdownContent" style={{ fontSize: 13, lineHeight: '1.6' }}>
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    table: ({ node, ...props }) => (
                      <div style={{ overflowX: 'auto', margin: '14px 0', maxWidth: '100%', borderRadius: 8, border: '1px solid var(--panel-border)' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, background: 'var(--panel)' }} {...props} />
                      </div>
                    ),
                    thead: ({ node, ...props }) => <thead style={{ background: 'var(--blue-bg)' }} {...props} />,
                    th: ({ node, ...props }) => (
                      <th style={{ color: 'var(--blue)', padding: '8px 12px', borderBottom: '1px solid var(--panel-border)', textAlign: 'left', fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em' }} {...props} />
                    ),
                    td: ({ node, ...props }) => (
                      <td style={{ padding: '8px 12px', borderTop: '1px solid var(--line)', color: 'var(--text)' }} {...props} />
                    ),
                    tr: ({ node, ...props }) => <tr style={{ borderBottom: '1px solid var(--line)' }} {...props} />,
                    h1: ({ node, ...props }) => <h1 style={{ color: 'var(--text-heading)', fontSize: 16, fontWeight: 700, margin: '14px 0 6px' }} {...props} />,
                    h2: ({ node, ...props }) => <h2 style={{ color: 'var(--text-heading)', fontSize: 15, fontWeight: 700, margin: '12px 0 6px' }} {...props} />,
                    h3: ({ node, ...props }) => <h3 style={{ color: 'var(--text-heading)', fontSize: 14, fontWeight: 700, margin: '10px 0 4px' }} {...props} />,
                    h4: ({ node, ...props }) => <h4 style={{ color: 'var(--blue)', fontSize: 13, fontWeight: 600, margin: '8px 0 4px' }} {...props} />,
                    p: ({ node, ...props }) => <p style={{ margin: '6px 0', lineHeight: '1.6', color: 'var(--text)' }} {...props} />,
                    ul: ({ node, ...props }) => <ul style={{ margin: '6px 0 8px 18px', padding: 0 }} {...props} />,
                    ol: ({ node, ...props }) => <ol style={{ margin: '6px 0 8px 18px', padding: 0 }} {...props} />,
                    li: ({ node, ...props }) => <li style={{ marginBottom: 4, lineHeight: '1.5', color: 'var(--text)' }} {...props} />,
                    strong: ({ node, ...props }) => <strong style={{ color: 'var(--text-heading)', fontWeight: 700 }} {...props} />,
                    em: ({ node, ...props }) => <em style={{ color: 'var(--blue)', fontStyle: 'italic' }} {...props} />,
                    hr: ({ node, ...props }) => <hr style={{ border: 'none', borderTop: '1px solid var(--line)', margin: '14px 0' }} {...props} />,
                    code: ({ node, inline, ...props }) => inline ? (
                      <code style={{ background: 'var(--blue-bg)', color: 'var(--blue)', padding: '2px 6px', borderRadius: 4, fontSize: 12, fontFamily: 'monospace' }} {...props} />
                    ) : (
                      <pre style={{ background: 'var(--bg2)', padding: 12, borderRadius: 8, overflowX: 'auto', border: '1px solid var(--line)', margin: '10px 0' }}>
                        <code style={{ color: 'var(--blue)', fontSize: 12, fontFamily: 'monospace' }} {...props} />
                      </pre>
                    ),
                  }}
                >
                  {m.content}
                </ReactMarkdown>
              </div>
            </div>
          ))}

          {loading && (
            <div className="chatBubble assistant" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={14} color="#38bdf8" style={{ animation: 'spin 1.5s linear infinite' }} />
              <span style={{ color: '#8da2be', fontSize: 12 }}>Consulting Databricks ML facts & generating guidance...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Prompt suggestion chips */}
        <div style={{ padding: '0 20px 10px', display: 'flex', gap: 6, overflowX: 'auto' }}>
          {SUGGESTED_PROMPTS.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSend(prompt)}
              disabled={loading}
              style={{
                fontSize: 11,
                padding: '6px 12px',
                borderRadius: 14,
                background: 'rgba(56, 189, 248, 0.08)',
                color: '#38bdf8',
                border: '1px solid rgba(56, 189, 248, 0.2)',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input box */}
        <div className="chatInputBox" style={{ padding: '12px 20px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', gap: 10 }}>
          <input
            type="text"
            placeholder="Ask your Rep Assistant a question..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            disabled={loading}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: 8,
              border: '1px solid rgba(70, 110, 165, 0.3)',
              background: '#08101e',
              color: '#fff',
              outline: 'none',
              fontSize: 13,
            }}
          />
          <button
            className="primaryBtn"
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
            style={{ padding: '0 16px', height: 38, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <Send size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
