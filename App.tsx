import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { User, ViewState, AnalysisRecord } from './types';
import * as Storage from './services/storageService';
import * as Gemini from './services/geminiService';

// --- Icons ---
const Icon = ({ name }: { name: string }) => <i className={`fas fa-${name}`}></i>;

// --- Constants ---
const ADMIN_USER = 'adm327521';
const ADMIN_PASS = '327521adm';

// --- Components ---

const Button = ({ onClick, children, variant = 'primary', className = '', disabled = false }: any) => {
  const baseStyle = "w-full py-3 px-4 rounded-lg font-semibold transition-all duration-200 transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants: any = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/30",
    secondary: "bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-600",
    success: "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/30",
    danger: "bg-red-600 hover:bg-red-500 text-white",
  };
  return (
    <button onClick={onClick} className={`${baseStyle} ${variants[variant]} ${className}`} disabled={disabled}>
      {children}
    </button>
  );
};

const Input = ({ label, ...props }: any) => (
  <div className="mb-4">
    <label className="block text-sm font-medium text-slate-400 mb-1">{label}</label>
    <input 
      className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-colors"
      {...props} 
    />
  </div>
);

const Card = ({ children, className = '' }: any) => (
  <div className={`bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 ${className}`}>
    {children}
  </div>
);

const Header = ({ user, onLogout }: { user?: User, onLogout: () => void }) => (
  <header className="fixed top-0 left-0 right-0 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 p-4 z-50">
    <div className="max-w-md mx-auto flex justify-between items-center">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 bg-gradient-to-tr from-blue-500 to-purple-500 rounded-lg flex items-center justify-center font-bold text-white text-xs">
          SSA
        </div>
        <span className="font-bold text-lg tracking-tight">SmartScore</span>
      </div>
      {user && (
        <button onClick={onLogout} className="text-slate-400 hover:text-white transition-colors">
          <Icon name="sign-out-alt" />
        </button>
      )}
    </div>
  </header>
);

// --- Main App ---

export default function App() {
  const [view, setView] = useState<ViewState>('SPLASH');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [notification, setNotification] = useState<{msg: string, type: 'error' | 'success'} | null>(null);
  
  // Login/Register States
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  
  // Admin State
  const [premiumUsers, setPremiumUsers] = useState<User[]>([]);
  
  // Analysis State
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string>('');
  
  // History State
  const [history, setHistory] = useState<AnalysisRecord[]>([]);

  // Init
  useEffect(() => {
    const session = Storage.getCurrentUserSession();
    if (session) {
      setCurrentUser(session);
      if (session.role === 'ADMIN') setView('ADMIN_PANEL');
      else setView('DASHBOARD');
    }
  }, []);

  // Notifications
  const notify = (msg: string, type: 'error' | 'success' = 'error') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // --- Handlers ---

  const handleLogout = () => {
    Storage.logoutUserSession();
    setCurrentUser(null);
    setView('SPLASH');
    setUsername('');
    setPassword('');
    setAnalysisResult('');
    setSelectedFiles([]);
  };

  const handleAdminLogin = () => {
    if (username === ADMIN_USER && password === ADMIN_PASS) {
      const adminUser: User = { username: ADMIN_USER, role: 'ADMIN', dailyCount: 0, lastReset: '', isPremium: false } as any; // Mock logic
      Storage.loginUserSession(adminUser);
      setCurrentUser(adminUser);
      setView('ADMIN_PANEL');
    } else {
      notify("Credenciais de administrador inválidas.");
    }
  };

  const handleUserLogin = (expectedRole: 'PREMIUM' | 'FREE' | 'ANY') => {
    const users = Storage.getUsers();
    const user = users.find(u => u.username === username && u.password === password);

    if (!user) {
      notify("Usuário ou senha incorretos.");
      return;
    }

    if (expectedRole === 'PREMIUM' && user.role !== 'PREMIUM') {
      notify("Esta conta não é Premium.");
      return;
    }

    Storage.loginUserSession(user);
    setCurrentUser(user);
    setView('DASHBOARD');
  };

  const handleRegisterFree = () => {
    if (!username || !password) {
      notify("Preencha todos os campos.");
      return;
    }

    const deviceID = Storage.getDeviceId();
    const users = Storage.getUsers();

    // Check username availability
    if (users.some(u => u.username === username)) {
      notify("Nome de usuário já existe.");
      return;
    }

    // Check device limit for FREE accounts
    const deviceHasFreeAccount = users.some(u => u.role === 'FREE' && u.deviceID === deviceID);
    if (deviceHasFreeAccount) {
      notify("Você já criou uma conta gratuita neste dispositivo. Faça login ou contate o admin.", 'error');
      return;
    }

    const newUser: User = {
      username,
      password,
      role: 'FREE',
      dailyCount: 0,
      lastReset: new Date().toISOString().split('T')[0],
      deviceID
    };

    Storage.saveUser(newUser);
    Storage.loginUserSession(newUser);
    setCurrentUser(newUser);
    notify("Conta criada com sucesso!", "success");
    setView('DASHBOARD');
  };

  const handleCreatePremium = () => {
    if (!username || !password) {
      notify("Preencha usuário e senha.");
      return;
    }
    
    const users = Storage.getUsers();
    if (users.some(u => u.username === username)) {
      notify("Usuário já existe.");
      return;
    }

    const newPremium: User = {
      username,
      password,
      role: 'PREMIUM',
      dailyCount: 0,
      lastReset: new Date().toISOString().split('T')[0],
      deviceID: 'PREMIUM_NO_LIMIT'
    };

    Storage.saveUser(newPremium);
    notify(`Usuário Premium ${username} criado!`, "success");
    setUsername('');
    setPassword('');
    // Refresh list
    setPremiumUsers(Storage.getUsers().filter(u => u.role === 'PREMIUM'));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      if (files.length + selectedFiles.length > 3) {
        notify("Máximo de 3 prints permitidos.");
        return;
      }
      setSelectedFiles([...selectedFiles, ...files]);
    }
  };

  const startAnalysis = async () => {
    if (currentUser?.role === 'FREE' && currentUser.dailyCount >= 3) {
      setView('LIMIT_REACHED');
      return;
    }
    
    if (selectedFiles.length === 0) {
      notify("Selecione pelo menos 1 print.");
      return;
    }

    setView('ANALYSIS_PROCESS');
    setIsAnalyzing(true);

    try {
      const result = await Gemini.analyzeImages(selectedFiles);
      setAnalysisResult(result || "Não foi possível gerar a análise.");
      setView('ANALYSIS_RESULT');
    } catch (error) {
      notify("Erro na análise. Tente novamente.");
      setView('ANALYSIS_SELECT');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const saveAnalysisResult = () => {
    if (!currentUser) return;

    // Save record
    const record: AnalysisRecord = {
      id: crypto.randomUUID(),
      username: currentUser.username,
      date: new Date().toISOString(),
      result: analysisResult
    };
    Storage.saveAnalysis(record);

    // Update limit for FREE users
    if (currentUser.role === 'FREE') {
      const updatedUser = { ...currentUser, dailyCount: currentUser.dailyCount + 1 };
      Storage.updateUser(updatedUser);
      setCurrentUser(updatedUser); // Update local state
    }

    notify("Análise salva no histórico!", "success");
    setView('DASHBOARD');
    setSelectedFiles([]);
    setAnalysisResult('');
  };

  // --- Render Views ---

  const renderSplash = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center space-y-8 animate-fade-in">
      <div className="w-24 h-24 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-500/20 mb-4">
        <span className="text-3xl font-bold text-white">SSA</span>
      </div>
      
      <div>
        <h1 className="text-3xl font-bold mb-2 text-white">SmartScore Analyser</h1>
        <p className="text-slate-400 max-w-xs mx-auto">
          Bem-vindo! Usuários gratuitos têm 3 análises por dia. Usuários Premium têm análises ilimitadas.
        </p>
      </div>

      <div className="w-full max-w-xs space-y-3">
        <Button onClick={() => setView('LOGIN_USER')}>Entrar</Button>
        <Button variant="secondary" onClick={() => setView('REGISTER')}>Registrar (Grátis)</Button>
        <div className="pt-4 border-t border-slate-800">
           <Button variant="secondary" className="text-sm py-2" onClick={() => setView('LOGIN_PREMIUM')}>Entrar como Premium</Button>
        </div>
        <button onClick={() => setView('LOGIN_ADMIN')} className="text-xs text-slate-600 mt-4 hover:text-slate-400">Área Administrativa</button>
      </div>
    </div>
  );

  const renderAuth = (type: 'USER' | 'PREMIUM' | 'ADMIN' | 'REGISTER') => (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <h2 className="text-2xl font-bold mb-6 text-center">
          {type === 'REGISTER' && "Criar Conta Gratuita"}
          {type === 'USER' && "Login Usuário"}
          {type === 'PREMIUM' && "Login Premium"}
          {type === 'ADMIN' && "Administrador"}
        </h2>

        <Input 
          label="Usuário" 
          value={username} 
          onChange={(e: any) => setUsername(e.target.value)} 
          placeholder="Digite seu usuário"
        />
        <Input 
          label="Senha" 
          type="password" 
          value={password} 
          onChange={(e: any) => setPassword(e.target.value)} 
          placeholder="Digite sua senha"
        />

        <div className="mt-6 space-y-3">
          {type === 'REGISTER' ? (
             <Button onClick={handleRegisterFree} variant="success">Criar Conta</Button>
          ) : (
             <Button onClick={() => {
               if (type === 'ADMIN') handleAdminLogin();
               else if (type === 'PREMIUM') handleUserLogin('PREMIUM');
               else handleUserLogin('ANY');
             }}>Entrar</Button>
          )}
          
          <Button variant="secondary" onClick={() => {
            setView('SPLASH');
            setUsername('');
            setPassword('');
          }}>Voltar</Button>
        </div>
      </Card>
    </div>
  );

  const renderDashboard = () => (
    <div className="pt-20 p-6 min-h-screen">
      <div className="max-w-md mx-auto space-y-6">
        {/* Status Card */}
        <Card className="bg-gradient-to-br from-slate-800 to-slate-900 border-blue-900/50">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl font-bold text-white">{currentUser?.username}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${currentUser?.role === 'PREMIUM' ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-600/30 text-slate-300'}`}>
                  {currentUser?.role === 'PREMIUM' ? 'PREMIUM 👑' : 'GRATUITO'}
                </span>
              </div>
            </div>
            {currentUser?.role === 'FREE' && (
              <div className="text-right">
                <span className="block text-3xl font-bold text-blue-400">{3 - (currentUser.dailyCount || 0)}</span>
                <span className="text-xs text-slate-400 uppercase tracking-wide">Restantes</span>
              </div>
            )}
            {currentUser?.role === 'PREMIUM' && (
               <div className="text-right">
                <span className="block text-3xl font-bold text-amber-400">∞</span>
                <span className="text-xs text-slate-400 uppercase tracking-wide">Análises</span>
             </div>
            )}
          </div>
          <div className="mt-4 pt-4 border-t border-slate-700/50 text-sm text-slate-400">
             {currentUser?.role === 'FREE' 
               ? "Limite reseta diariamente às 00:00" 
               : "Aproveite suas análises ilimitadas e boa sorte!"}
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="grid gap-4">
          <button 
            onClick={() => {
               setSelectedFiles([]);
               setAnalysisResult('');
               setView('ANALYSIS_SELECT');
            }}
            className="group relative overflow-hidden bg-blue-600 rounded-xl p-6 transition-all hover:bg-blue-500 active:scale-95"
          >
            <div className="relative z-10 flex items-center justify-between">
              <div className="text-left">
                <h3 className="text-lg font-bold text-white">Nova Análise</h3>
                <p className="text-blue-100 text-sm mt-1">Envie prints para analisar</p>
              </div>
              <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center text-white text-xl">
                <Icon name="upload" />
              </div>
            </div>
          </button>

          <button 
             onClick={() => {
               setHistory(Storage.getHistory(currentUser?.username || ''));
               setView('HISTORY');
             }}
             className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex items-center justify-between hover:bg-slate-750 transition-colors"
          >
             <span className="font-semibold text-slate-200">Histórico de Análises</span>
             <Icon name="history" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderAnalysisSelect = () => (
    <div className="pt-20 p-6 min-h-screen">
      <div className="max-w-md mx-auto">
        <h2 className="text-2xl font-bold mb-6">Seleção de Prints</h2>
        
        <div className="space-y-4 mb-8">
          {[0, 1, 2].map((i) => (
             <div key={i} className="relative group">
                {selectedFiles[i] ? (
                  <div className="h-24 bg-slate-800 rounded-lg border border-blue-500/50 flex items-center justify-between px-4 overflow-hidden">
                    <span className="truncate text-sm text-slate-300">{selectedFiles[i].name}</span>
                    <button 
                      onClick={() => {
                        const newFiles = [...selectedFiles];
                        newFiles.splice(i, 1);
                        setSelectedFiles(newFiles);
                      }}
                      className="text-red-400 hover:text-red-300 p-2"
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                ) : (
                  <label className="h-24 border-2 border-dashed border-slate-700 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-blue-500/50 hover:bg-slate-800/50 transition-all">
                    <Icon name="image" />
                    <span className="text-xs text-slate-500 mt-2">Toque para adicionar Print {i + 1}</span>
                    <input type="file" className="hidden" accept="image/*" onChange={handleFileSelect} />
                  </label>
                )}
             </div>
          ))}
        </div>

        <Button onClick={startAnalysis} disabled={selectedFiles.length === 0}>
          Analisar Prints
        </Button>
        <Button variant="secondary" className="mt-3" onClick={() => setView('DASHBOARD')}>Voltar</Button>
      </div>
    </div>
  );

  const renderProcessing = () => (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-6"></div>
      <h2 className="text-xl font-bold text-white mb-2">Analisando dados...</h2>
      <p className="text-slate-400 animate-pulse">Combinando informações dos prints</p>
    </div>
  );

  const renderResult = () => (
    <div className="pt-20 p-6 min-h-screen">
      <div className="max-w-md mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-emerald-400">Resultado</h2>
          <span className="text-xs bg-slate-800 px-2 py-1 rounded border border-slate-700">IA Generated</span>
        </div>

        <Card className="mb-6 prose prose-invert prose-sm max-w-none">
          <ReactMarkdown>{analysisResult}</ReactMarkdown>
        </Card>

        <div className="grid gap-3">
          <Button variant="success" onClick={saveAnalysisResult}>Salvar Análise</Button>
          <Button variant="secondary" onClick={() => {
            setSelectedFiles([]);
            setAnalysisResult('');
            setView('ANALYSIS_SELECT');
          }}>Nova Análise</Button>
          <Button variant="secondary" onClick={() => setView('DASHBOARD')}>Voltar sem Salvar</Button>
        </div>
      </div>
    </div>
  );

  const renderLimitReached = () => (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center text-red-500 text-3xl mb-6">
        <Icon name="ban" />
      </div>
      <h2 className="text-2xl font-bold text-white mb-2">Limite Diário Atingido</h2>
      <p className="text-slate-400 mb-8 max-w-xs mx-auto">
        Você utilizou suas 3 análises gratuitas de hoje. Volte amanhã ou peça ao administrador uma conta Premium.
      </p>
      <div className="w-full max-w-xs">
        <Button onClick={() => setView('DASHBOARD')}>Voltar ao Painel</Button>
      </div>
    </div>
  );

  const renderHistory = () => (
    <div className="pt-20 p-6 min-h-screen">
       <div className="max-w-md mx-auto">
         <div className="flex items-center justify-between mb-6">
           <h2 className="text-2xl font-bold">Histórico</h2>
           <Button variant="secondary" className="!w-auto !py-2 !px-4" onClick={() => setView('DASHBOARD')}>Voltar</Button>
         </div>

         {history.length === 0 ? (
           <div className="text-center py-10 text-slate-500">Nenhuma análise salva ainda.</div>
         ) : (
           <div className="space-y-4">
             {history.map((record) => (
               <Card key={record.id} className="cursor-pointer hover:border-slate-600 transition-colors">
                 <div className="flex justify-between items-start mb-2">
                   <span className="text-xs text-slate-400">{new Date(record.date).toLocaleString()}</span>
                   <Icon name="check-circle" />
                 </div>
                 <div className="line-clamp-3 text-sm text-slate-300">
                    <ReactMarkdown>{record.result.substring(0, 150) + '...'}</ReactMarkdown>
                 </div>
               </Card>
             ))}
           </div>
         )}
       </div>
    </div>
  );

  const renderAdminPanel = () => (
    <div className="pt-20 p-6 min-h-screen">
      <div className="max-w-md mx-auto">
        <div className="flex justify-between items-center mb-8">
           <h2 className="text-2xl font-bold text-white">Painel Admin</h2>
           <button onClick={() => setPremiumUsers(Storage.getUsers().filter(u => u.role === 'PREMIUM'))} className="text-blue-400 text-sm">Atualizar Lista</button>
        </div>

        <Card className="mb-8">
          <h3 className="text-lg font-bold mb-4 text-emerald-400">Criar Usuário Premium</h3>
          <Input 
             label="Novo Usuário" 
             value={username} 
             onChange={(e: any) => setUsername(e.target.value)} 
          />
          <Input 
             label="Senha" 
             value={password} 
             onChange={(e: any) => setPassword(e.target.value)} 
          />
          <Button variant="success" onClick={handleCreatePremium}>Criar Premium</Button>
        </Card>

        <h3 className="text-lg font-bold mb-4">Usuários Premium Existentes</h3>
        <div className="space-y-2">
           {Storage.getUsers().filter(u => u.role === 'PREMIUM').length === 0 && (
             <p className="text-slate-500 text-sm">Nenhum usuário premium.</p>
           )}
           {Storage.getUsers().filter(u => u.role === 'PREMIUM').map(u => (
             <div key={u.username} className="bg-slate-800 p-3 rounded flex justify-between items-center">
                <span>{u.username}</span>
                <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-1 rounded">PREMIUM</span>
             </div>
           ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl z-[100] transition-all duration-300 ${notification.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'} text-white font-semibold text-sm`}>
          {notification.msg}
        </div>
      )}

      {/* Global Header (visible in relevant screens) */}
      {(view === 'DASHBOARD' || view === 'ADMIN_PANEL' || view === 'ANALYSIS_SELECT' || view === 'HISTORY') && (
        <Header user={currentUser || undefined} onLogout={handleLogout} />
      )}

      {/* View Switcher */}
      {view === 'SPLASH' && renderSplash()}
      {view === 'LOGIN_USER' && renderAuth('USER')}
      {view === 'LOGIN_PREMIUM' && renderAuth('PREMIUM')}
      {view === 'LOGIN_ADMIN' && renderAuth('ADMIN')}
      {view === 'REGISTER' && renderAuth('REGISTER')}
      {view === 'DASHBOARD' && renderDashboard()}
      {view === 'ADMIN_PANEL' && renderAdminPanel()}
      {view === 'ANALYSIS_SELECT' && renderAnalysisSelect()}
      {view === 'ANALYSIS_PROCESS' && renderProcessing()}
      {view === 'ANALYSIS_RESULT' && renderResult()}
      {view === 'LIMIT_REACHED' && renderLimitReached()}
      {view === 'HISTORY' && renderHistory()}
    </div>
  );
}