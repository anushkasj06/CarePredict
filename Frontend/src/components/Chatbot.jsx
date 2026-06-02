import React, { useState, useRef, useEffect } from 'react'
import { MessageCircle, X, Send, Bot, User, AlertCircle } from 'lucide-react'
import axios from 'axios'

// Chatbot API URL - defaults to localhost:8000 where FastAPI runs
const CHATBOT_API_URL = import.meta.env.VITE_CHATBOT_API_URL || 'http://127.0.0.1:8000'

const CHATBOT_URL = import.meta.env.VITE_CHATBOT_URL || 'http://localhost:8001'

const defaultMessages = [
  {
    id: 1,
    role: 'assistant',
    text: "Hi! I'm the CareMatrix assistant. Ask me about appointments, health records, or general help.",
  },
]

const Chatbot = () => {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(defaultMessages)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [sessionId, setSessionId] = useState(() => {
    // Get or create session ID from localStorage
    const stored = localStorage.getItem('chatbot_session_id')
    if (stored) return stored
    const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    localStorage.setItem('chatbot_session_id', newSessionId)
    return newSessionId
  })
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Update session ID in localStorage when it changes
  useEffect(() => {
    if (sessionId) {
      localStorage.setItem('chatbot_session_id', sessionId)
    }
  }, [sessionId])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userMessage = input.trim()
    const userMsg = { id: Date.now(), role: 'user', text: userMessage }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)
    setError(null)

    try {
      // Call FastAPI backend
      const response = await axios.post(
        `${CHATBOT_API_URL}/chat`,
        {
          question: userMessage,
          session_id: sessionId,
          model: 'llama-3.3-70b-versatile', // Default model from pydantic_models
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
          timeout: 30000, // 30 second timeout
        }
      )

      // Update session ID if backend returns a new one
      if (response.data.session_id && response.data.session_id !== sessionId) {
        setSessionId(response.data.session_id)
      }

      // Add assistant response
      const assistantMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        text: response.data.answer || "I apologize, but I couldn't generate a response at this time.",
      }
      setMessages((prev) => [...prev, assistantMsg])
    } catch (err) {
      console.error('Chatbot API error:', err)

      let errorMessage = "I'm having trouble connecting right now. Please try again later."

      if (err.code === 'ECONNABORTED') {
        errorMessage = "Request timed out. The response is taking longer than expected. Please try again."
      } else if (err.response) {
        // Server responded with error status
        errorMessage = err.response.data?.detail || err.response.data?.error || errorMessage
      } else if (err.code === 'ERR_NETWORK' || err.message?.includes('Network Error')) {
        // Connection refused, backend not running
        errorMessage =
          "Chatbot backend is not running. Start the Normal_Chatbot API (uvicorn main:app --reload --port 8000) from the Normal_Chatbot/api folder."
      } else if (err.request) {
        // Request was made but no response received
        errorMessage =
          "Unable to reach the chatbot on port 8000. Make sure the Normal_Chatbot backend is running."
      }

      setError(errorMessage)
      const errorMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        text: errorMessage,
      }
      setMessages((prev) => [...prev, errorMsg])
    } finally {
      setLoading(false)
    }
  }

  const handleClearChat = () => {
    // Clear messages and reset to default
    setMessages(defaultMessages)
    // Optionally clear session ID to start fresh
    const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    setSessionId(newSessionId)
    setError(null)
  }

  return (
    <>
      {/* Toggle button - bottom right */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-primary text-white shadow-lg hover:bg-primary/90 hover:scale-105 transition-all flex items-center justify-center"
        aria-label={open ? 'Close chat' : 'Open chat'}
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-[380px] max-w-[calc(100vw-3rem)] h-[500px] max-h-[70vh] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-primary text-white font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5" />
              CareMatrix Assistant
            </div>
            {messages.length > 1 && (
              <button
                onClick={handleClearChat}
                className="text-xs px-2 py-1 bg-white/20 hover:bg-white/30 rounded transition-colors"
                title="Clear chat"
              >
                Clear
              </button>
            )}
          </div>
          
          {error && (
            <div className="px-4 py-2 bg-red-50 border-b border-red-100 flex items-center gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1">{error}</span>
              <button
                onClick={() => setError(null)}
                className="text-red-500 hover:text-red-700"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-primary" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                    msg.role === 'user' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-gray-600" />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex gap-2 justify-start">
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-primary" />
                </div>
                <div className="bg-gray-100 rounded-xl px-3 py-2 flex gap-1">
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '100ms' }} />
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={handleSend} className="p-3 border-t border-gray-100 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2 rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  )
}

export default Chatbot
