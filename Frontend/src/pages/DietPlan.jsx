import React, { useContext, useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import UserDashboardSidebar from '../components/UserDashboardSidebar'
import { Send, Bot, User, Utensils, RefreshCw, Sparkles, AlertCircle } from 'lucide-react'
import axios from 'axios'

const DIET_CHATBOT_API = import.meta.env.VITE_DIET_CHATBOT_API || 'http://localhost:8001'

const QUICK_PROMPTS = [
  '🍽️ Give me a full meal plan for today',
  '🥗 Suggest a healthy snack right now',
  '💊 What supplements should I take?',
  '🫀 My vitals look off — what should I eat?',
  '🏋️ Pre-workout and post-workout meals',
  '💤 Foods to improve my sleep quality',
]

// Simple markdown-like formatter for the AI response
function formatMessage(text) {
  if (!text) return ''
  // Split by lines, process bold (**text**), bullet points, and sections
  return text
    .split('\n')
    .map((line, i) => {
      // Section headers (━━━ ... ━━━ or ### ...)
      if (/^[━─═]{2,}/.test(line) || /^#{1,3}\s/.test(line)) {
        const clean = line.replace(/^#+\s*/, '').replace(/[━─═]/g, '').trim()
        if (!clean) return null
        return (
          <h3 key={i} className="font-bold text-gray-900 mt-3 mb-1 text-sm">
            {clean}
          </h3>
        )
      }
      // Bullet points
      if (/^\s*[-•*]\s/.test(line)) {
        const content = line.replace(/^\s*[-•*]\s/, '').trim()
        return (
          <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
            {boldify(content)}
          </li>
        )
      }
      // Numbered list
      if (/^\s*\d+[.)]\s/.test(line)) {
        return (
          <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
            {boldify(line.replace(/^\s*\d+[.)]\s/, ''))}
          </li>
        )
      }
      // Empty line → spacer
      if (!line.trim()) return <div key={i} className="h-2" />
      // Regular paragraph
      return (
        <p key={i} className="text-sm leading-relaxed">
          {boldify(line)}
        </p>
      )
    })
    .filter(Boolean)
}

function boldify(text) {
  // Convert **bold** to <strong>
  const parts = text.split(/(\*\*[^*]+\*\*)/)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    return part
  })
}

const DietPlan = () => {
  const { token, userData } = useContext(AppContext)
  const navigate = useNavigate()
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'assistant',
      text: "Hello! I'm **Dr. Aura** — your personalised AI health & diet assistant.\n\nI have access to your **health profile**, **real-time smartwatch data**, and **prescription history** from your records.\n\nAsk me anything about:\n- 🍽️ Personalised meal plans & diet\n- 💊 Supplement & nutrition advice\n- 🫀 Vitals-based health tips\n- 🏋️ Fitness nutrition\n- 💤 Sleep & stress management foods\n\nHow can I help you today?",
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [sessionReady, setSessionReady] = useState(false)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  useEffect(() => scrollToBottom(), [messages])

  useEffect(() => {
    if (!token) {
      navigate('/login')
    }
  }, [token, navigate])

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const sendMessage = useCallback(
    async (messageText) => {
      if (!messageText.trim() || loading || !userData?._id) return

      const userMessage = { id: Date.now(), role: 'user', text: messageText.trim() }
      setMessages((prev) => [...prev, userMessage])
      setInput('')
      setLoading(true)
      setError(null)

      try {
        const res = await axios.post(`${DIET_CHATBOT_API}/chat`, {
          user_id: userData._id,
          question: messageText.trim(),
        })

        if (res.data?.answer) {
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now() + 1,
              role: 'assistant',
              text: res.data.answer,
            },
          ])
          setSessionReady(true)
        }
      } catch (err) {
        const detail = err.response?.data?.detail || err.message || 'Something went wrong'
        setError(detail)
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: 'assistant',
            text: `⚠️ Sorry, I encountered an error: ${detail}\n\nPlease try again or refresh the session.`,
            isError: true,
          },
        ])
      } finally {
        setLoading(false)
        inputRef.current?.focus()
      }
    },
    [loading, userData?._id],
  )

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  const handleQuickPrompt = (prompt) => {
    sendMessage(prompt)
  }

  const handleRefreshSession = async () => {
    if (!userData?._id) return
    try {
      await axios.post(`${CHATBOT_API}/refresh`, { user_id: userData._id })
      setMessages([
        {
          id: Date.now(),
          role: 'assistant',
          text: '🔄 Session refreshed! I\'ve reloaded your latest health profile, smartwatch data, and prescriptions.\n\nWhat would you like to know?',
        },
      ])
      setSessionReady(false)
      setError(null)
    } catch (err) {
      setError('Failed to refresh session')
    }
  }

  if (!token) return null

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100">
      <div className="md:w-64 md:flex-shrink-0">
        <UserDashboardSidebar user={userData} />
      </div>
      <div className="flex-1 flex flex-col bg-white">
        {/* Chat header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-green-400 to-emerald-600 shadow-lg">
              <Utensils className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                Dr. Aura
                <span className="text-xs font-normal bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                  AI Powered
                </span>
              </h1>
              <p className="text-sm text-gray-500">
                Personalised health & diet assistant
                {userData?.name ? ` for ${userData.name}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={handleRefreshSession}
            title="Refresh session with latest data"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center shadow-sm ${
                  msg.isError
                    ? 'bg-red-100'
                    : 'bg-gradient-to-br from-green-400 to-emerald-600'
                }`}>
                  {msg.isError ? (
                    <AlertCircle className="w-4 h-4 text-red-500" />
                  ) : (
                    <Bot className="w-4 h-4 text-white" />
                  )}
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-primary text-white rounded-br-md shadow-md'
                    : msg.isError
                    ? 'bg-red-50 text-red-800 rounded-bl-md border border-red-200'
                    : 'bg-gray-50 text-gray-800 rounded-bl-md border border-gray-100'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <div className="space-y-0.5">{formatMessage(msg.text)}</div>
                )}
              </div>
              {msg.role === 'user' && (
                <div className="flex-shrink-0 w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-4 h-4 text-primary" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="flex-shrink-0 w-9 h-9 rounded-full bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center shadow-sm">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-gray-50 rounded-2xl rounded-bl-md px-4 py-3 border border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-xs text-gray-400 ml-1">Analyzing your health data...</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick prompts — show only at start */}
        {messages.length <= 1 && !loading && (
          <div className="px-4 sm:px-6 pb-2">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Quick prompts</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleQuickPrompt(prompt)}
                  className="text-sm px-3 py-1.5 rounded-full border border-gray-200 text-gray-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input area */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-gray-200 bg-gray-50"
        >
          <div className="max-w-4xl mx-auto flex gap-3">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                loading
                  ? 'Dr. Aura is thinking...'
                  : 'Ask about diet, nutrition, health tips...'
              }
              className="flex-1 rounded-xl border border-gray-300 px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-shadow"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-3 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <p className="text-center text-xs text-gray-400 mt-2">
            Dr. Aura uses your real-time health data. Not a substitute for professional medical advice.
          </p>
        </form>
      </div>
    </div>
  )
}

export default DietPlan
