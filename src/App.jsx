import React, { useState, useRef, useEffect } from 'react';
import { Send, Search, Paperclip, Moon, Sun, Menu, Plus, Trash2 } from 'lucide-react';

export default function UniversaAI() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [conversations, setConversations] = useState([
    { id: 1, title: 'Sample Chat 1', message_count: 5 },
    { id: 2, title: 'Sample Chat 2', message_count: 3 }
  ]);
  const [currentConversationId, setCurrentConversationId] = useState(null);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, [input]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      
      if (!apiKey) {
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: 'API key not found. Please add VITE_GEMINI_API_KEY to your environment variables in Vercel settings.' 
        }]);
        setIsLoading(false);
        return;
      }

      // Prepare conversation history for Gemini
      const conversationHistory = messages.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }));

      conversationHistory.push({
        role: 'user',
        parts: [{ text: userMessage }]
      });

      // Use Gemini Pro model with grounding (web search) if enabled
      const model = useWebSearch ? 'gemini-1.5-pro' : 'gemini-1.5-flash';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      const requestBody = {
        contents: conversationHistory,
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 2048,
        }
      };

      // Add grounding with web search if enabled
      if (useWebSearch) {
        requestBody.tools = [{
          googleSearchRetrieval: {
            dynamicRetrievalConfig: {
              mode: "MODE_DYNAMIC",
              dynamicThreshold: 0.7
            }
          }
        }];
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error.message || 'API request failed');
      }

      let assistantMessage = '';
      
      if (data.candidates && data.candidates[0] && data.candidates[0].content) {
        const parts = data.candidates[0].content.parts;
        assistantMessage = parts.map(part => part.text).join('');
        
        // Add grounding metadata if available
        if (data.candidates[0].groundingMetadata) {
          const searchQueries = data.candidates[0].groundingMetadata.searchEntryPoint?.renderedContent;
          if (searchQueries) {
            assistantMessage += '\n\n🔍 *Searched the web for this information*';
          }
        }
      }

      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: assistantMessage || 'I apologize, but I encountered an issue processing your request.' 
      }]);
    } catch (error) {
      console.error('Error:', error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `Sorry, I encountered an error: ${error.message}. Please check your API key and try again.` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const newChat = () => {
    setMessages([]);
    setCurrentConversationId(null);
  };

  const loadConversation = (convId) => {
    setCurrentConversationId(convId);
    setMessages([
      { role: 'assistant', content: 'Previous conversation loaded. What would you like to discuss?' }
    ]);
  };

  const deleteConversation = (convId) => {
    setConversations(prev => prev.filter(c => c.id !== convId));
    if (currentConversationId === convId) {
      newChat();
    }
  };

  return (
    <div className={`flex h-screen ${darkMode ? 'bg-gray-900 text-white' : 'bg-gradient-to-br from-blue-400 via-blue-300 to-blue-200 text-gray-800'}`} style={{ fontFamily: '"Comic Sans MS", cursive' }}>
      {/* Sidebar */}
      <div className={`${showSidebar ? 'translate-x-0' : '-translate-x-full'} fixed lg:relative lg:translate-x-0 w-64 h-full ${darkMode ? 'bg-gray-800' : 'bg-white/30 backdrop-blur-md'} transition-transform duration-300 z-20 border-r ${darkMode ? 'border-gray-700' : 'border-white/20'}`}>
        <div className="p-4 space-y-4">
          <button 
            onClick={newChat}
            className={`w-full flex items-center gap-2 px-4 py-3 rounded-lg ${darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-white/50 hover:bg-white/70'} transition-all`}
          >
            <Plus size={20} />
            <span className="font-medium">New Chat</span>
          </button>

          <div className="space-y-2">
            <h3 className="text-xs uppercase tracking-wider opacity-60 px-2">Recent</h3>
            {conversations.map(conv => (
              <div 
                key={conv.id}
                onClick={() => loadConversation(conv.id)}
                className={`px-3 py-2 rounded-lg cursor-pointer ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-white/40'} transition-all group flex items-center justify-between ${currentConversationId === conv.id ? (darkMode ? 'bg-gray-700' : 'bg-white/50') : ''}`}
              >
                <div className="flex-1 truncate">
                  <div className="text-sm font-medium truncate">{conv.title}</div>
                  <div className="text-xs opacity-60">{conv.message_count} messages</div>
                </div>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteConversation(conv.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className={`flex items-center justify-between p-4 ${darkMode ? 'bg-gray-800' : 'bg-white/30 backdrop-blur-md'} border-b ${darkMode ? 'border-gray-700' : 'border-white/20'}`}>
          <button 
            onClick={() => setShowSidebar(!showSidebar)}
            className="lg:hidden"
          >
            <Menu size={24} />
          </button>
          <div className="flex flex-col items-center">
            <h1 className="text-2xl font-bold bg-white/30 backdrop-blur-md px-4 py-1 rounded-lg opacity-60" style={{ fontFamily: '"Comic Sans MS", cursive' }}>
              Universa AI
            </h1>
            <p className="text-xs mt-1 opacity-60" style={{ fontFamily: '"Monotype Corsiva", cursive' }}>
              Owned by Harshabardhan Hazarika [Aayush]
            </p>
          </div>
          <button 
            onClick={() => setDarkMode(!darkMode)}
            className={`p-2 rounded-lg ${darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-white/50 hover:bg-white/70'} transition-all`}
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center opacity-60">
                <h2 className="text-2xl mb-2">Welcome to Universa AI</h2>
                <p className="text-sm">Powered by Google Gemini</p>
                <p className="text-sm mt-2">Start a conversation or ask me anything!</p>
                <p className="text-xs mt-4">💡 Enable Web Search for real-time information</p>
              </div>
            </div>
          )}
          {messages.map((msg, idx) => (
            <div 
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div 
                className={`max-w-[80%] md:max-w-[60%] px-5 py-3 rounded-2xl ${
                  msg.role === 'user' 
                    ? darkMode 
                      ? 'bg-blue-600 text-white' 
                      : 'bg-blue-500 text-white shadow-lg'
                    : darkMode 
                      ? 'bg-gray-700 text-white' 
                      : 'bg-white/70 backdrop-blur-sm text-gray-800 shadow-md'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className={`px-5 py-3 rounded-2xl ${darkMode ? 'bg-gray-700' : 'bg-white/70 backdrop-blur-sm'}`}>
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className={`p-4 ${darkMode ? 'bg-gray-800' : 'bg-white/30 backdrop-blur-md'} border-t ${darkMode ? 'border-gray-700' : 'border-white/20'}`}>
          <div className="max-w-4xl mx-auto space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input 
                type="checkbox" 
                checked={useWebSearch}
                onChange={(e) => setUseWebSearch(e.target.checked)}
                className="rounded"
              />
              Enable Web Search (Google Search Grounding)
            </label>
            
            <div className={`${darkMode ? 'bg-gray-700' : 'bg-white/70 backdrop-blur-sm'} rounded-2xl shadow-lg p-3 flex items-end gap-2`}>
              <button 
                className={`p-2 rounded-lg ${darkMode ? 'hover:bg-gray-600' : 'hover:bg-gray-100'} transition-all`}
                title="Attach file (Coming Soon)"
              >
                <Paperclip size={20} />
              </button>
              
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Message Universa AI..."
                className={`flex-1 bg-transparent outline-none resize-none max-h-[200px] ${darkMode ? 'text-white placeholder-gray-400' : 'text-gray-800 placeholder-gray-500'}`}
                rows="1"
              />

              <button 
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className={`p-2 rounded-lg ${
                  !input.trim() || isLoading
                    ? darkMode ? 'bg-gray-600' : 'bg-gray-300'
                    : darkMode ? 'bg-gray-600 hover:bg-gray-500' : 'bg-gray-800 hover:bg-gray-700'
                } text-white transition-all disabled:cursor-not-allowed`}
              >
                <Send size={20} />
              </button>
            </div>
          </div>
          <p className="text-center text-xs mt-2 opacity-60">
            Powered by Google Gemini AI • Can make mistakes. Verify important info.
          </p>
        </div>
      </div>
    </div>
  );
}
