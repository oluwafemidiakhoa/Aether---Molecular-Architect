import React, { useState, useEffect, ReactNode, ErrorInfo } from 'react';
import { 
  Dna, Database, Cpu, Wind, Microscope, BookOpen, Server, Globe, Atom, AlertTriangle, RefreshCw, Key, ShieldCheck
} from 'lucide-react';
import { ViewMode } from './types';
import { NavTab } from './components/Shared';
import SystemGuide from './components/SystemGuide';
import DashboardView from './views/DashboardView';
import AlphaFoldView from './views/AlphaFoldView';
import GenomicsView from './views/GenomicsView';
import SimulationView from './views/SimulationView';
import AnalyticsView from './views/AnalyticsView';
import VoiceOrb from './components/VoiceOrb';
import { useLiveAgent } from './hooks/useLiveAgent';

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

// Production Grade Error Boundary
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState { 
    return { hasError: true, error }; 
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) { 
    console.error("Critical System Failure:", error, errorInfo); 
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-full flex items-center justify-center bg-science-950 text-science-accent p-8 text-center font-mono relative overflow-hidden">
          <div className="absolute inset-0 bg-blueprint opacity-20 pointer-events-none"></div>
          <div className="max-w-lg w-full border border-red-500/30 bg-black/80 backdrop-blur-xl p-8 rounded-2xl shadow-[0_0_50px_rgba(239,68,68,0.2)] relative z-10 flex flex-col items-center">
             <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-6 animate-pulse">
                <AlertTriangle className="w-8 h-8 text-red-500" />
             </div>
             <h2 className="text-2xl font-display font-bold mb-2 text-white tracking-widest uppercase">System Critical Failure</h2>
             <div className="w-full h-px bg-red-500/30 my-4"></div>
             <p className="text-xs text-red-300 mb-6 font-mono bg-red-950/30 p-4 rounded border border-red-900/50 w-full text-left">
                ERR_CODE: {this.state.error?.message || "UNKNOWN_RUNTIME_EXCEPTION"}
             </p>
             <button 
                onClick={() => window.location.reload()} 
                className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white rounded font-bold font-display uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-red-600/20"
             >
                <RefreshCw className="w-4 h-4" /> Reboot Interface
             </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const App: React.FC = () => {
  const [activeMode, setActiveMode] = useState<ViewMode>(ViewMode.DASHBOARD);
  const [showGuide, setShowGuide] = useState(false);
  
  // API Key Gate State
  const [hasApiKey, setHasApiKey] = useState(false);
  const [isCheckingKey, setIsCheckingKey] = useState(true);
  
  // Check for API Key on Mount
  useEffect(() => {
    const checkKey = async () => {
      // Cast to any to avoid type conflict with global window.aistudio definition
      const aistudio = (window as any).aistudio;
      if (aistudio) {
        const has = await aistudio.hasSelectedApiKey();
        setHasApiKey(has);
      } else {
        // Fallback for local dev environments
        setHasApiKey(true);
      }
      setIsCheckingKey(false);
    };
    checkKey();
  }, []);
  
  // Listen for Auth Resets (403 Errors)
  useEffect(() => {
    const handleReset = () => {
       console.warn("API Key Permission Error detected. Resetting...");
       setHasApiKey(false);
    };
    window.addEventListener('RESET_API_KEY', handleReset);
    return () => window.removeEventListener('RESET_API_KEY', handleReset);
  }, []);
  
  const handleApiKeySelect = async () => {
    // Cast to any to avoid type conflict with global window.aistudio definition
    const aistudio = (window as any).aistudio;
    if (aistudio) {
      await aistudio.openSelectKey();
      setHasApiKey(true); // Assume success to mitigate race condition
    }
  };
  
  // First Run Check
  useEffect(() => {
     if (hasApiKey) {
       const hasVisited = localStorage.getItem('aether_visited');
       if (!hasVisited) {
          setShowGuide(true);
          localStorage.setItem('aether_visited', 'true');
       }
     }
  }, [hasApiKey]);
  
  // Voice Agent Hook
  const { connect, disconnect, isConnected, isSpeaking } = useLiveAgent((mode) => {
     setActiveMode(mode);
  });

  const toggleVoice = () => {
     if (isConnected) disconnect();
     else connect();
  };

  const handleNavigate = (mode: ViewMode) => {
    setActiveMode(mode);
    setShowGuide(false);
  };

  if (isCheckingKey) {
     return (
        <div className="h-screen bg-science-950 flex items-center justify-center relative overflow-hidden bg-blueprint">
           <Atom className="w-12 h-12 text-science-500 animate-spin-slow" />
        </div>
     );
  }

  // --- API KEY GATE / LANDING PAGE ---
  if (!hasApiKey) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-science-950 text-white p-4 relative overflow-hidden bg-blueprint">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-science-500/10 blur-[120px] rounded-full pointer-events-none"></div>
        
        <div className="z-10 flex flex-col items-center max-w-lg text-center space-y-8 animate-fade-in-up">
            <div className="w-24 h-24 rounded-2xl bg-science-900 border border-science-700 flex items-center justify-center shadow-[0_0_40px_rgba(59,130,246,0.2)] relative">
                <div className="absolute inset-0 border border-science-400/20 rounded-2xl animate-pulse"></div>
                <Atom className="w-12 h-12 text-science-accent animate-spin-slow" />
            </div>
            
            <div className="space-y-3">
                <h1 className="text-5xl font-display font-bold tracking-widest text-white">AETHER</h1>
                <div className="flex items-center justify-center gap-2 text-science-400 font-mono text-xs tracking-[0.3em] uppercase opacity-80">
                   <ShieldCheck className="w-3 h-3" />
                   Biological Intelligence
                </div>
            </div>

            <div className="bg-science-900/80 border border-science-700 p-8 rounded-xl backdrop-blur-xl shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-1 h-full bg-science-500"></div>
                <div className="flex items-center gap-3 text-science-400 mb-4 justify-center">
                    <AlertTriangle className="w-5 h-5" />
                    <span className="font-bold font-display uppercase tracking-wide">Authentication Required</span>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed mb-8">
                    Aether requires a valid <strong>Google Gemini API Key</strong> to initialize the Reasoning Kernel.
                    <br/><br/>
                    Please connect your account to access the Simulation, Vision, and Genomics modules.
                </p>
                <button 
                    onClick={handleApiKeySelect}
                    className="w-full py-4 bg-science-accent hover:bg-white text-science-950 font-bold font-display uppercase tracking-widest rounded transition-all shadow-[0_0_20px_rgba(6,182,212,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)] flex items-center justify-center gap-3 group-hover:scale-[1.02]"
                >
                    <Key className="w-5 h-5" /> Initialize Connection
                </button>
                <div className="mt-6 text-[10px] text-slate-500 font-mono flex flex-col gap-1">
                    <span>Protocol: Gemini API / Flash 2.5</span>
                    <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-science-500 hover:text-white underline decoration-dotted underline-offset-4 transition-colors">
                       View Billing Documentation
                    </a>
                </div>
            </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="flex flex-col h-screen bg-science-950 text-slate-300 font-sans selection:bg-science-accent selection:text-black overflow-hidden relative bg-blueprint">
        
        {showGuide && <SystemGuide onClose={() => setShowGuide(false)} onNavigate={handleNavigate} />}

        <header className="h-14 border-b border-science-800 bg-science-900/80 backdrop-blur-md flex items-center justify-between px-4 shrink-0 z-50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-science-500/10 border border-science-500/20 flex items-center justify-center">
              <Atom className="w-5 h-5 text-science-accent animate-spin-slow" />
            </div>
            <span className="font-display font-bold text-2xl tracking-widest text-white hidden md:inline">AETHER</span>
            <span className="font-display font-bold text-xl tracking-wide text-white md:hidden">AETHER</span>
          </div>

          <nav className="flex items-center gap-1 bg-science-900 p-1 rounded-lg border border-science-800 overflow-x-auto max-w-[200px] md:max-w-none no-scrollbar">
            <NavTab active={activeMode === ViewMode.DASHBOARD} onClick={() => setActiveMode(ViewMode.DASHBOARD)} icon={<Database className="w-4 h-4" />} label="Mission" />
            <NavTab active={activeMode === ViewMode.DE_NOVO} onClick={() => setActiveMode(ViewMode.DE_NOVO)} icon={<Cpu className="w-4 h-4" />} label="Engineering" />
            <NavTab active={activeMode === ViewMode.GENOMICS} onClick={() => setActiveMode(ViewMode.GENOMICS)} icon={<Dna className="w-4 h-4" />} label="Genomics" />
            <NavTab active={activeMode === ViewMode.SIMULATION} onClick={() => setActiveMode(ViewMode.SIMULATION)} icon={<Wind className="w-4 h-4" />} label="Dynamics" />
            <NavTab active={activeMode === ViewMode.ANALYSIS} onClick={() => setActiveMode(ViewMode.ANALYSIS)} icon={<Microscope className="w-4 h-4" />} label="Analytics" />
          </nav>

          <div className="flex items-center gap-4">
            <button onClick={() => setShowGuide(true)} className="p-2 text-slate-400 hover:text-science-accent hover:bg-science-900 rounded-md transition-all flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span className="text-xs font-mono hidden md:inline">GUIDE</span>
            </button>
            <div className="h-4 w-px bg-science-800 hidden md:block"></div>
            <div className="flex flex-col items-end hidden md:flex">
              <span className="text-[10px] text-slate-500 font-mono uppercase">System Core</span>
              <span className="text-xs text-green-400 font-mono flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>ACTIVE</span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-hidden p-4 relative pb-20 lg:pb-4">
          {activeMode === ViewMode.DASHBOARD && <DashboardView />}
          {activeMode === ViewMode.DE_NOVO && <AlphaFoldView />}
          {activeMode === ViewMode.GENOMICS && <GenomicsView />}
          {activeMode === ViewMode.SIMULATION && <SimulationView />}
          {activeMode === ViewMode.ANALYSIS && <AnalyticsView />}

          {/* Floating Voice Agent Orb */}
          <div className="absolute bottom-6 right-6 z-50">
            <VoiceOrb isConnected={isConnected} isSpeaking={isSpeaking} onToggle={toggleVoice} />
          </div>
        </main>

        <footer className="h-8 bg-science-950 border-t border-science-900 flex items-center justify-between px-4 text-[10px] font-mono text-slate-600 shrink-0">
          <div className="flex gap-4">
              <span className="flex items-center gap-1"><Server className="w-3 h-3" /> NODE: OMEGA-PRIME</span>
              <span className="flex items-center gap-1"><Globe className="w-3 h-3" /> NETWORK: GLOBAL</span>
          </div>
          <div className="flex items-center gap-4 hidden md:flex">
              <span>RAM: 8.4GB / 32GB</span>
              <span>TPU: 42%</span>
              <span className="text-science-500">LATENCY: 4ms</span>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
};

export default App;