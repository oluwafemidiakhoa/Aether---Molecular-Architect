
import React, { useState, useEffect, useRef } from 'react';
import { Settings, Play, Loader2, BarChart3, FileText, RefreshCw } from 'lucide-react';
import { PanelHeader, NumberInput, StatBadge, TelemetryChart } from '../components/Shared';
import ProteinViewer from '../components/ProteinViewer';
import * as GeminiService from '../services/gemini';
import { MDParams } from '../types';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const DEFAULT_MD_PARAMS: MDParams = {
  targetPdb: '1CRN',
  temperature: 300,
  pressure: 1,
  solvent: 'Explicit Water',
  duration: 100
};

const SimulationView: React.FC = () => {
  const [mdParams, setMdParams] = useState<MDParams>(DEFAULT_MD_PARAMS);
  const [mdResult, setMdResult] = useState('');
  const [isRunningMD, setIsRunningMD] = useState(false);
  const [mdData, setMdData] = useState<{ energy: number[], rmsd: number[] }>({ energy: [], rmsd: [] });
  
  // Physics Simulation State Refs (for chart data generation only)
  const simTimeRef = useRef(0);
  const energyRef = useRef(-4000); 
  const rmsdRef = useRef(0.2); 

  // Handle Voice Commands
  useEffect(() => {
     const handleVoice = (e: CustomEvent) => {
        if (e.detail.type === 'RUN_SIMULATION') {
           const { pdbId } = e.detail.payload;
           if (pdbId) {
              setMdParams(prev => ({ ...prev, targetPdb: pdbId }));
              runMD(pdbId);
           }
        }
     };
     window.addEventListener('aether-voice-command', handleVoice as any);
     return () => window.removeEventListener('aether-voice-command', handleVoice as any);
  }, []);

  useEffect(() => {
     let interval: number;
     if (isRunningMD) {
        interval = window.setInterval(() => {
           simTimeRef.current += 1;
           const t = simTimeRef.current;
           
           // Generate Telemetry Data
           const targetEnergy = -6500;
           const k_e = 0.05; 
           const noise_e = (Math.random() - 0.5) * 50; 
           const newEnergy = targetEnergy + (energyRef.current - targetEnergy) * Math.exp(-k_e) + noise_e;
           energyRef.current = newEnergy; 

           const targetRMSD = 2.5;
           const k_r = 0.03;
           const noise_r = (Math.random() - 0.5) * 0.05;
           const newRMSD = targetRMSD - (targetRMSD - 0.2) * Math.exp(-k_r * t) + noise_r;

           setMdData(prev => {
              const safeEnergy = Array.isArray(prev.energy) ? prev.energy : [];
              const safeRmsd = Array.isArray(prev.rmsd) ? prev.rmsd : [];
              return {
                energy: [...safeEnergy, newEnergy].slice(-40),
                rmsd: [...safeRmsd, newRMSD].slice(-40)
              };
           });
        }, 100); 
     }
     return () => clearInterval(interval);
  }, [isRunningMD]);

  const runMD = async (overridePdb?: string) => {
     const pdbToRun = overridePdb || mdParams.targetPdb;
     if(!pdbToRun) return;
     
     setIsRunningMD(true);
     setMdResult('');
     setMdData({ energy: [], rmsd: [] });
     simTimeRef.current = 0;
     energyRef.current = -3500; 
     rmsdRef.current = 0.2;

     try {
        const result = await GeminiService.runMolecularDynamics({ ...mdParams, targetPdb: pdbToRun });
        setMdResult(result);
     } catch (e) { console.error(e); } finally { 
        // Keep running visualization for a bit even after text returns to show "completion"
        setTimeout(() => setIsRunningMD(false), 5000); 
     }
  };

  return (
    <div className="grid grid-cols-12 gap-4 h-full animate-fade-in overflow-y-auto lg:overflow-hidden">
      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4 min-h-[400px] lg:min-h-0">
         <div className="sci-panel rounded-lg flex-1 flex flex-col overflow-hidden">
            <PanelHeader icon={<Settings className="w-4 h-4" />} title="MD Configuration" />
            <div className="p-4 space-y-6 overflow-y-auto sci-scroll flex-1">
               <div className="space-y-2">
                  <label className="text-xs font-mono text-science-400 uppercase">Input Structure (PDB ID)</label>
                  <input value={mdParams.targetPdb} onChange={(e) => setMdParams({...mdParams, targetPdb: e.target.value})} placeholder="e.g. 1CRN" className="w-full bg-science-950 border border-science-800 rounded px-3 py-2 text-sm text-white focus:border-science-accent outline-none" />
               </div>
               <div className="space-y-4 pt-4 border-t border-science-800">
                  <label className="text-xs font-display font-bold text-white uppercase tracking-wider">Thermodynamics</label>
                  
                  <div className="bg-science-950 border border-science-800 rounded p-2 flex flex-col gap-2">
                     <div className="flex justify-between items-center">
                        <label className="text-[10px] text-slate-500 font-mono uppercase">Temperature</label>
                        <span className="text-xs font-mono text-science-accent">{mdParams.temperature} K</span>
                     </div>
                     <input 
                        type="range" 
                        min="250" 
                        max="400" 
                        step="1"
                        value={mdParams.temperature} 
                        onChange={(e) => setMdParams({...mdParams, temperature: Number(e.target.value)})} 
                        className="w-full h-1.5 bg-science-900 rounded-lg appearance-none cursor-pointer accent-science-accent hover:accent-white transition-all"
                     />
                     <div className="flex justify-between text-[8px] text-slate-600 font-mono">
                        <span>250K</span>
                        <span>400K</span>
                     </div>
                  </div>

                  <NumberInput label="Pressure (Bar)" value={mdParams.pressure} onChange={(v) => setMdParams({...mdParams, pressure: Number(v)})} />
                  <NumberInput label="Duration (ns)" value={mdParams.duration} onChange={(v) => setMdParams({...mdParams, duration: Number(v)})} />
               </div>
            </div>
            <div className="p-4 border-t border-science-800 bg-science-900/50">
               <button onClick={() => runMD()} disabled={isRunningMD || !mdParams.targetPdb} className="w-full bg-science-accent/10 hover:bg-science-accent/20 text-science-accent border border-science-accent/50 py-3 rounded uppercase font-display font-bold tracking-widest transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  {isRunningMD ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                  <span>{isRunningMD ? 'Simulating...' : 'Run Simulation'}</span>
               </button>
            </div>
         </div>
      </div>

      <div className="col-span-12 lg:col-span-6 flex flex-col gap-4 min-h-[500px] lg:min-h-0">
         <div className="flex-1 sci-panel rounded-lg relative overflow-hidden border-science-700/50 shadow-2xl">
            <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start z-10 bg-gradient-to-b from-science-950/80 to-transparent pointer-events-none">
               <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isRunningMD ? 'bg-red-500 animate-pulse' : 'bg-green-500'}`}></div>
                  <span className="text-xs font-mono text-slate-400">MD_VIEWPORT ({mdParams.targetPdb})</span>
               </div>
            </div>
            <div className="w-full h-full bg-black">
               <ProteinViewer pdbId={mdParams.targetPdb} isSimulating={isRunningMD} />
            </div>
            {isRunningMD && (
               <div className="absolute bottom-4 left-4 right-4 flex gap-2 pointer-events-none">
                  <StatBadge label="Sim Time" value={`${simTimeRef.current * 0.1} ns`} color="text-yellow-400" />
                  <StatBadge label="Temp" value={`${mdParams.temperature + (Math.random()-0.5)*2} K`} />
               </div>
            )}
         </div>
      </div>

      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4 min-h-[400px] lg:min-h-0">
         <div className="h-1/2 sci-panel rounded-lg flex flex-col overflow-hidden">
            <PanelHeader icon={<BarChart3 className="w-4 h-4" />} title="Live Telemetry" />
            <div className="p-4 flex-1 flex flex-col gap-4 overflow-y-auto sci-scroll bg-black/20">
               <TelemetryChart 
                  title="Potential Energy" 
                  unit="kJ/mol"
                  color="bg-orange-500" 
                  dataPoints={(mdData.energy && mdData.energy.length > 0) ? mdData.energy : Array(40).fill(-6500)} 
               />
               <TelemetryChart 
                  title="RMSD (Backbone)" 
                  unit="Å"
                  color="bg-cyan-500" 
                  dataPoints={(mdData.rmsd && mdData.rmsd.length > 0) ? mdData.rmsd : Array(40).fill(0)} 
               />
            </div>
         </div>
         <div className="h-1/2 sci-panel rounded-lg flex flex-col overflow-hidden">
            <PanelHeader icon={<FileText className="w-4 h-4" />} title="Trajectory Analysis" />
            <div className="p-4 flex-1 bg-science-950/50 overflow-y-auto sci-scroll">
               {!mdResult ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-600 font-mono text-xs text-center p-4 gap-2">
                     <RefreshCw className={`w-6 h-6 ${isRunningMD ? 'animate-spin' : ''}`} />
                     <span>{isRunningMD ? 'CALCULATING TRAJECTORY...' : 'READY TO START'}</span>
                  </div>
               ) : (
                  <div className="markdown-content prose prose-invert prose-sm max-w-none leading-relaxed">
                     <Markdown remarkPlugins={[remarkGfm]}>{mdResult}</Markdown>
                  </div>
               )}
            </div>
         </div>
      </div>
    </div>
  );
};
export default SimulationView;
