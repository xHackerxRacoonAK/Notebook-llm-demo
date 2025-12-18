
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Note, Notebook, Source, User, ChatMessage } from './types';
import { storage } from './services/storage';
import { Icons } from './components/icons';
import { gemini } from './services/geminiService';

// --- Components ---

const LoginScreen: React.FC<{ onLogin: (u: User) => void }> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    onLogin({ id: '1', email, name: email.split('@')[0] });
  };

  const handleGuest = () => {
    onLogin({ id: 'guest', email: 'guest@notellm.local', name: 'Guest User', isGuest: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#fdfdfd] dark:bg-gray-950 p-6">
      <div className="max-w-md w-full animate-slide-in">
        <div className="bg-white dark:bg-gray-900 rounded-[2rem] shadow-2xl p-10 border border-gray-100 dark:border-gray-800 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-12 -mr-12 -mt-12 bg-indigo-500/10 rounded-full blur-3xl"></div>
          
          <div className="flex flex-col items-center mb-10 relative z-10">
            <div className="gradient-indigo p-4 rounded-2xl mb-6 text-white shadow-lg shadow-indigo-500/30">
              <Icons.Notebook />
            </div>
            <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">NoteLLM</h1>
            <p className="text-gray-500 dark:text-gray-400 text-center mt-3 font-medium leading-relaxed">
              Your second brain, powered by Gemini. <br/>Research deeper, write faster.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6 relative z-10">
            <div>
              <label className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2 ml-1">Work Email</label>
              <input 
                type="email" 
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-gray-800 transition-all font-medium" 
                placeholder="alex@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2 ml-1">Password</label>
              <input 
                type="password" 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-gray-800 transition-all font-medium" 
                placeholder="••••••••"
              />
            </div>
            <button type="submit" className="w-full gradient-indigo text-white py-4 rounded-2xl font-bold shadow-xl shadow-indigo-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all">
              Launch Assistant
            </button>
          </form>

          <div className="mt-8 flex flex-col items-center gap-6 relative z-10">
            <div className="w-full flex items-center gap-4 text-gray-300 dark:text-gray-700">
              <div className="h-[1px] flex-1 bg-current"></div>
              <span className="text-xs font-bold uppercase tracking-widest">or</span>
              <div className="h-[1px] flex-1 bg-current"></div>
            </div>
            <button onClick={handleGuest} className="text-sm font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 transition-colors uppercase tracking-wider">
              Continue with Guest Workspace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(storage.getUser());
  const [notebooks, setNotebooks] = useState<Notebook[]>(storage.getNotebooks());
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 1024);
  const [activeView, setActiveView] = useState<'editor' | 'chat'>('editor'); // For mobile
  const [theme, setTheme] = useState<'light' | 'dark'>(storage.getTheme());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const saveTimeoutRef = useRef<number | null>(null);

  // Persistence
  useEffect(() => {
    storage.saveNotebooks(notebooks);
  }, [notebooks]);

  useEffect(() => {
    storage.saveUser(user);
  }, [user]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    storage.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const activeNotebook = notebooks.find(n => n.id === activeNotebookId);
  const activeNote = activeNotebook?.notes.find(n => n.id === activeNoteId);

  // Sync editor content only when activeNote changes to avoid cursor jumps
  useEffect(() => {
    if (editorRef.current && activeNote) {
      if (editorRef.current.innerHTML !== activeNote.content) {
        editorRef.current.innerHTML = activeNote.content;
      }
    }
  }, [activeNoteId]);

  // Handlers
  const handleAddNotebook = () => {
    const newNb: Notebook = {
      id: Date.now().toString(),
      name: `Project Alpha`,
      notes: [],
      sources: [],
      createdAt: Date.now()
    };
    setNotebooks([newNb, ...notebooks]);
    setActiveNotebookId(newNb.id);
    setActiveNoteId(null);
  };

  const handleDeleteNotebook = (id: string) => {
    if (confirm('Delete this entire notebook and all its data?')) {
      setNotebooks(notebooks.filter(n => n.id !== id));
      if (activeNotebookId === id) {
        setActiveNotebookId(null);
        setActiveNoteId(null);
      }
    }
  };

  const handleAddNote = () => {
    if (!activeNotebookId) return;
    const newNote: Note = {
      id: Date.now().toString(),
      title: 'Brainstorming Session',
      content: '',
      updatedAt: Date.now()
    };
    setNotebooks(notebooks.map(nb => 
      nb.id === activeNotebookId 
        ? { ...nb, notes: [newNote, ...nb.notes] }
        : nb
    ));
    setActiveNoteId(newNote.id);
    setActiveView('editor');
  };

  const handleUpdateNote = (noteId: string, updates: Partial<Note>) => {
    setIsSaving(true);
    setNotebooks(prev => prev.map(nb => {
      if (nb.id !== activeNotebookId) return nb;
      return {
        ...nb,
        notes: nb.notes.map(n => n.id === noteId ? { ...n, ...updates, updatedAt: Date.now() } : n)
      };
    }));

    if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = window.setTimeout(() => setIsSaving(false), 800);
  };

  const handleDeleteNote = (noteId: string) => {
    setNotebooks(notebooks.map(nb => {
      if (nb.id !== activeNotebookId) return nb;
      return { ...nb, notes: nb.notes.filter(n => n.id !== noteId) };
    }));
    if (activeNoteId === noteId) setActiveNoteId(null);
  };

  const handleDeleteSource = (sourceId: string) => {
    setNotebooks(notebooks.map(nb => {
      if (nb.id !== activeNotebookId) return nb;
      return { ...nb, sources: nb.sources.filter(s => s.id !== sourceId) };
    }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeNotebookId) return;

    setIsChatLoading(true);
    let extractedText = "";
    try {
      if (file.type === "application/pdf") {
        const arrayBuffer = await file.arrayBuffer();
        // @ts-ignore
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = "";
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          fullText += content.items.map((item: any) => item.str).join(" ") + " ";
        }
        extractedText = fullText;
      } else {
        extractedText = await file.text();
      }
    } catch (err) {
      alert("Error parsing file.");
      setIsChatLoading(false);
      return;
    }

    const newSource: Source = {
      id: Date.now().toString(),
      name: file.name,
      type: file.type === "application/pdf" ? 'pdf' : 'txt',
      extractedText,
      uploadedAt: Date.now()
    };

    setNotebooks(notebooks.map(nb => 
      nb.id === activeNotebookId 
        ? { ...nb, sources: [newSource, ...nb.sources] }
        : nb
    ));
    
    setChatMessages(prev => [...prev, {
      role: 'model',
      text: `🚀 Added **${file.name}**! I've indexed the content and am ready to answer your questions based on this source.`,
      timestamp: Date.now()
    }]);
    setIsChatLoading(false);
    e.target.value = ''; 
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeNotebook || isChatLoading) return;

    const userMessage: ChatMessage = {
      role: 'user',
      text: chatInput,
      timestamp: Date.now()
    };

    setChatMessages(prev => [...prev, userMessage]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const responseText = await gemini.chatWithNotebook(activeNotebook, chatMessages, chatInput);
      setChatMessages(prev => [...prev, {
        role: 'model',
        text: responseText,
        timestamp: Date.now()
      }]);
    } catch (err) {
      setChatMessages(prev => [...prev, {
        role: 'model',
        text: "My apologies, I'm having trouble connecting to my creative circuits right now. Please try again in a moment.",
        timestamp: Date.now()
      }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  if (!user) {
    return <LoginScreen onLogin={setUser} />;
  }

  return (
    <div className={`flex h-screen overflow-hidden ${theme === 'dark' ? 'dark bg-gray-950 text-white' : 'bg-[#f8fafc] text-gray-900'}`}>
      
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:relative z-50 lg:z-30 h-full
        ${isSidebarOpen ? 'w-80 translate-x-0' : 'w-0 -translate-x-full lg:translate-x-0 lg:w-0'} 
        bg-white dark:bg-gray-900 border-r border-gray-100 dark:border-gray-800 
        transition-all duration-300 ease-in-out flex flex-col
      `}>
        <div className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="gradient-indigo p-2 rounded-xl text-white shadow-md">
              <Icons.Notebook />
            </div>
            <span className="font-bold text-xl tracking-tight">NoteLLM</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 transition-colors">
            <Icons.ChevronLeft />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 space-y-6">
          <div className="animate-slide-in">
            <div className="flex items-center justify-between px-3 mb-3">
              <span className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">Workspaces</span>
              <button onClick={handleAddNotebook} className="p-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg text-indigo-600 transition-all">
                <Icons.Plus />
              </button>
            </div>
            <div className="space-y-1">
              {notebooks.map(nb => (
                <div 
                  key={nb.id}
                  onClick={() => {
                    setActiveNotebookId(nb.id);
                    setActiveNoteId(null);
                    setChatMessages([]);
                  }}
                  className={`
                    group flex items-center justify-between px-4 py-2.5 rounded-xl cursor-pointer transition-all duration-200
                    ${activeNotebookId === nb.id 
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 shadow-sm' 
                      : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/50'}
                  `}
                >
                  <span className="truncate flex-1 font-semibold text-sm">
                    {nb.name}
                  </span>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDeleteNotebook(nb.id); }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                  >
                    <Icons.Trash />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {activeNotebook && (
            <div className="animate-slide-in [animation-delay:0.1s]">
              <div className="flex items-center justify-between px-3 mb-3">
                <span className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">Recent Notes</span>
                <button onClick={handleAddNote} className="p-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg text-indigo-600 transition-all">
                  <Icons.Plus />
                </button>
              </div>
              <div className="space-y-1">
                {activeNotebook.notes.map(n => (
                  <div 
                    key={n.id}
                    onClick={() => { setActiveNoteId(n.id); setActiveView('editor'); }}
                    className={`
                      group flex items-center justify-between px-4 py-2.5 rounded-xl cursor-pointer transition-all duration-200
                      ${activeNoteId === n.id 
                        ? 'bg-white dark:bg-gray-800 shadow-md shadow-gray-200/50 dark:shadow-none ring-1 ring-gray-100 dark:ring-gray-700' 
                        : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/50'}
                    `}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className={`p-1 rounded ${activeNoteId === n.id ? 'text-indigo-500' : 'text-gray-400'}`}>
                        <Icons.FileText />
                      </div>
                      <span className="truncate flex-1 text-sm font-medium">{n.title || 'Draft'}</span>
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteNote(n.id); }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 hover:text-red-500 rounded-lg transition-all"
                    >
                      <Icons.Trash />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 mt-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-2 shadow-sm border border-gray-100 dark:border-gray-700 space-y-1">
            <button 
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="flex items-center gap-3 w-full px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-xl transition-all font-semibold text-sm"
            >
              {theme === 'light' ? <Icons.Moon /> : <Icons.Sun />}
              <span>{theme === 'light' ? 'Go Dark' : 'Go Light'}</span>
            </button>
            <button 
              onClick={() => setUser(null)}
              className="flex items-center gap-3 w-full px-3 py-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all font-semibold text-sm"
            >
              <Icons.LogOut />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 flex flex-col relative min-w-0 h-full">
        
        {/* Top Header */}
        <header className="flex items-center justify-between p-4 lg:px-8 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md sticky top-0 z-20 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all text-gray-500">
              <Icons.Menu />
            </button>
            <div className="flex flex-col">
               <h2 className="text-sm font-extrabold tracking-tight truncate max-w-[150px] lg:max-w-md">
                {activeNotebook?.name || 'Home Workspace'}
              </h2>
              {isSaving && <span className="text-[10px] text-indigo-500 font-bold animate-pulse">AUTOSAVING...</span>}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {/* View Switcher for Mobile */}
            <div className="lg:hidden flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
              <button 
                onClick={() => setActiveView('editor')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${activeView === 'editor' ? 'bg-white dark:bg-gray-700 text-indigo-600 shadow-sm' : 'text-gray-500'}`}
              >
                Editor
              </button>
              <button 
                onClick={() => setActiveView('chat')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${activeView === 'chat' ? 'bg-white dark:bg-gray-700 text-indigo-600 shadow-sm' : 'text-gray-500'}`}
              >
                Chat
              </button>
            </div>

             <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gray-50 dark:bg-gray-800 rounded-full border border-gray-100 dark:border-gray-700">
               <div className="w-2 h-2 rounded-full bg-green-500 shadow-sm animate-pulse"></div>
               <span className="text-xs font-bold text-gray-500 tracking-wide uppercase">AI Ready</span>
             </div>
          </div>
        </header>

        {activeNotebook ? (
          <div className="flex-1 flex flex-col lg:flex-row min-h-0 bg-white dark:bg-gray-900 overflow-hidden">
            
            {/* Editor Area */}
            <div className={`
              flex-1 flex flex-col border-r border-gray-100 dark:border-gray-800 overflow-y-auto custom-scrollbar p-6 lg:p-12
              ${activeView === 'editor' ? 'flex' : 'hidden lg:flex'}
            `}>
              {activeNote ? (
                <div className="max-w-4xl mx-auto w-full space-y-8 animate-slide-in">
                  <div className="space-y-4">
                    <input 
                      type="text"
                      value={activeNote.title}
                      onChange={(e) => handleUpdateNote(activeNote.id, { title: e.target.value })}
                      className="w-full text-4xl lg:text-5xl font-extrabold bg-transparent outline-none placeholder-gray-200 dark:placeholder-gray-800 tracking-tight"
                      placeholder="Note Title"
                    />
                    <div className="flex items-center gap-4 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest border-b border-gray-50 dark:border-gray-800 pb-4">
                      <span>Updated {new Date(activeNote.updatedAt).toLocaleTimeString()}</span>
                      <span>•</span>
                      <span>{activeNote.content.replace(/<[^>]*>?/gm, '').split(/\s+/).filter(Boolean).length} Words</span>
                    </div>
                  </div>
                  
                  <div 
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    placeholder="Capture your thoughts here..."
                    onInput={(e) => {
                      // Only update state after typing pauses or on blur to prevent cursor jumping
                      // But for title/content consistency, we'll use a local handle
                      const newContent = e.currentTarget.innerHTML;
                      handleUpdateNote(activeNote.id, { content: newContent });
                    }}
                    className="w-full min-h-[50vh] text-lg lg:text-xl bg-transparent outline-none leading-[1.8] font-medium placeholder:italic prose dark:prose-invert prose-indigo max-w-none focus:ring-0"
                  />
                  
                  <div className="h-32" /> 
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-300 dark:text-gray-700 animate-slide-in text-center">
                  <div className="p-8 bg-gray-50 dark:bg-gray-800/30 rounded-[3rem] mb-8 scale-110 lg:scale-150">
                    <Icons.FileText />
                  </div>
                  <h3 className="text-xl lg:text-2xl font-bold text-gray-900 dark:text-white mb-2">Editor Empty</h3>
                  <p className="max-w-xs font-medium leading-relaxed mb-8">Choose a note from the sidebar or start a fresh brainstorming session.</p>
                  <button onClick={handleAddNote} className="px-8 py-3.5 gradient-indigo text-white font-bold rounded-2xl hover:scale-105 transition-all shadow-xl shadow-indigo-500/20">
                    Create New Entry
                  </button>
                </div>
              )}
            </div>

            {/* AI Assistant Panel */}
            <div className={`
              w-full lg:w-[450px] flex flex-col bg-gray-50/50 dark:bg-gray-900/50 backdrop-blur-xl relative overflow-hidden
              ${activeView === 'chat' ? 'flex' : 'hidden lg:flex'}
            `}>
              
              {/* Sources Section */}
              <div className="p-4 lg:p-6 border-b border-gray-100 dark:border-gray-800 bg-white/50 dark:bg-gray-800/50">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-extrabold text-xs lg:text-sm tracking-tight flex items-center gap-2">
                    <span className="text-indigo-500"><Icons.Sparkles /></span>
                    Research Library
                  </h3>
                  <label className="group flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl cursor-pointer hover:bg-indigo-100 transition-all font-bold text-[10px] uppercase tracking-wider">
                    <Icons.Plus /> Add Source
                    <input type="file" className="hidden" accept=".pdf,.txt" onChange={handleFileUpload} />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2 max-h-[120px] overflow-y-auto custom-scrollbar pr-1">
                  {activeNotebook.sources.length > 0 ? (
                    activeNotebook.sources.map(s => (
                      <div key={s.id} className="group flex items-center gap-2 pl-3 pr-1.5 py-1.5 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl text-[10px] font-bold text-gray-600 dark:text-gray-300 shadow-sm transition-all hover:border-indigo-200">
                        <Icons.FileText />
                        <span className="max-w-[120px] truncate">{s.name}</span>
                        <button 
                          onClick={() => handleDeleteSource(s.id)}
                          className="p-1 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 transition-all"
                        >
                          <Icons.X />
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest py-2">No sources attached.</p>
                  )}
                </div>
              </div>

              {/* Chat Feed */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 lg:p-6 space-y-6">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-60">
                    <div className="w-12 h-12 lg:w-16 lg:h-16 gradient-indigo rounded-3xl flex items-center justify-center text-white mb-6 rotate-12 shadow-xl shadow-indigo-500/20 animate-pulse">
                      <Icons.Sparkles />
                    </div>
                    <h4 className="font-extrabold text-gray-900 dark:text-white text-base lg:text-lg tracking-tight mb-2">Intelligence Ready</h4>
                    <p className="text-xs lg:text-sm font-medium text-gray-500 dark:text-gray-400 leading-relaxed">
                      "Summarize my research" <br/>
                      "Find gaps in these notes"
                    </p>
                  </div>
                ) : (
                  chatMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-slide-in`}>
                      <div className={`
                        max-w-[90%] px-5 py-3.5 rounded-[1.5rem] text-sm leading-relaxed font-medium shadow-lg
                        ${msg.role === 'user' 
                          ? 'bg-indigo-600 text-white rounded-tr-none shadow-indigo-500/20' 
                          : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-tl-none border border-gray-50 dark:border-gray-700 shadow-gray-200/50 dark:shadow-none'}
                      `}>
                        {msg.text.split('\n').map((line, j) => (
                          <p key={j} className={line.trim() === '' ? 'h-3' : 'mb-2 last:mb-0'}>
                            {line}
                          </p>
                        ))}
                      </div>
                    </div>
                  ))
                )}
                {isChatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white dark:bg-gray-800 px-5 py-4 rounded-[1.5rem] rounded-tl-none shadow-md border border-gray-100 dark:border-gray-700">
                      <div className="flex gap-1.5 items-center">
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                        <span className="ml-2 text-[9px] font-bold text-gray-400 uppercase tracking-widest">Thinking</span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Form */}
              <div className="p-4 lg:p-6 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-800 shadow-2xl">
                <form onSubmit={handleSendMessage} className="relative group">
                  <input 
                    type="text" 
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask anything..."
                    className="w-full pl-6 pr-14 py-4 bg-gray-100 dark:bg-gray-900 dark:text-white rounded-[2rem] outline-none ring-2 ring-transparent focus:ring-indigo-500/30 transition-all font-medium text-sm"
                  />
                  <button 
                    type="submit"
                    disabled={!chatInput.trim() || isChatLoading}
                    className="absolute right-2.5 top-2.5 p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 transition-all shadow-lg shadow-indigo-500/20 active:scale-90"
                  >
                    <Icons.Send />
                  </button>
                </form>
                <p className="text-[9px] text-center text-gray-400 dark:text-gray-600 font-bold uppercase tracking-[0.2em] mt-4">
                  Research Assistant active
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white dark:bg-gray-950 text-center">
            <div className="max-w-lg w-full animate-slide-in">
              <div className="inline-flex p-8 lg:p-10 gradient-indigo rounded-[3rem] text-white shadow-2xl shadow-indigo-500/30 mb-8 rotate-3">
                <Icons.Notebook />
              </div>
              <h2 className="text-3xl lg:text-4xl font-extrabold mb-6 tracking-tight">Your New Workspace</h2>
              <p className="text-gray-500 dark:text-gray-400 mb-10 font-medium leading-relaxed text-base lg:text-lg">
                Create a notebook to centralize your research, draft your next masterpiece, and collaborate with a world-class AI agent.
              </p>
              <button 
                onClick={handleAddNotebook}
                className="group inline-flex items-center gap-3 px-8 lg:px-10 py-4 lg:py-5 gradient-indigo text-white font-bold rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-2xl shadow-indigo-500/40 text-lg"
              >
                <Icons.Plus />
                Create First Notebook
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
