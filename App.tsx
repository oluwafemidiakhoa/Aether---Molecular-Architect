import React, { useState, useEffect } from 'react';
import { 
  Dna, Database, Cpu, Wind, Microscope, BookOpen, Server, Globe, Atom, AlertTriangle, RefreshCw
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

// Production Grade Error Boundary
class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) { return { hasError: true, error }; }
  componentDidCatch(error: any, errorInfo: any) { console.error("Critical System Failure:", error, errorInfo); }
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
  
  // First Run Check
  useEffect(() => {
     const hasVisited = localStorage.getItem('aether_visited');
     if (!hasVisited) {
        setShowGuide(true);
        localStorage.setItem('aether_visited', 'true');
     }
  }, []);
  
  // Voice Agent Hook
  const { connect, disconnect, isConnected, isSpeaking } = useLiveAgent((mode) => {
     setActiveMode(mode);
  });

  const toggleVoice = () => {
     if (isConnected) disconnect();
     else connect();
  };

  return (
    <ErrorBoundary>
      <div className="flex flex-col h-screen bg-science-950 text-slate-300 font-sans selection:bg-science-accent selection:text-black overflow-hidden relative bg-blueprint">
        
        {showGuide && <SystemGuide onClose={() => setShowGuide(false)} />}

        <header className="h-14 border-b border-science-800 bg-science-900/80 backdrop-blur-md flex items-center justify-between px-4 shrink-0 z-50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-science-500/10 border border-science-500/20 flex items-center justify-center">
              <Atom className="w-5 h-5 text-science-accent animate-spin-slow" />
            </div>
            <span className="font-display font-bold text-2xl tracking-widest text-white hidden md:inline">AETHER</span>
            <span className="font-display font-bold text-xl tracking-wide text-white md:hidden">AETHER</span>
          </div>

          <nav className="flex items-center gap-1 bg-science-950 p-1 rounded-lg border border-science-800 overflow-x-auto max-w-[200px] md:max-w-none no-scrollbar">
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