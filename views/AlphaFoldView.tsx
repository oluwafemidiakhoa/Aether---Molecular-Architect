
import React, { useState, useEffect, useRef } from 'react';
import { Settings, Play, Loader2, Image as ImageIcon, Box, Share2, Maximize2, FileText, Activity, Zap, Hexagon, Info, Grid3X3, CheckCircle2, BrainCircuit, Dna, Disc, atom } from 'lucide-react';
import { PanelHeader, NumberInput, IconButton, ProgressBar } from '../components/Shared';
import ProteinViewer from '../components/ProteinViewer';
import { useLogStream } from '../hooks/useLogStream';
import * as GeminiService from '../services/gemini';
import { SimulationParams } from '../types';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// --- CONSTANTS ---

const LOG_MESSAGES = [
  "Initializing AlphaFold 3 Inference Engine...",
  "Tokenizing input sequences (Protein/DNA/RNA)...",
  "Assembling Pairformer & MSA representations...", 
  "Diffusion Module: Denoising structure coordinates...", // AF3 uses Diffusion
  "Refining ligand binding pockets...",
  "Calculating PAE and diffusion confidence...",
  "Finalizing atom positions..."
];

const DEFAULT_PARAMS: SimulationParams = {
  temperature: 37,
  phLevel: 7.4,
  solventType: 'WATER',
  optimizationTarget: 'STABILITY'
};

// --- VISUALIZATION COMPONENTS ---

const PAEPlot: React.FC = () => {
   const canvasRef = useRef<HTMLCanvasElement>(null);
   
   useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      const size = 100; // Resolution
      const pixelSize = canvas.width / size;
      
      ctx.clearRect(0,0, canvas.width, canvas.height);
      
      // Generate a structured PAE matrix (Domain blocks)
      const domains = [
         { start: 0, end: 35 },
         { start: 35, end: 65 },
         { start: 65, end: 100 }
      ];

      for(let x=0; x<size; x++) {
         for(let y=0; y<size; y++) {
            let error = 25; // Default high error

            // Check if x,y are within the same domain
            const domainX = domains.find(d => x >= d.start && x < d.end);
            const domainY = domains.find(d => y >= d.start && y < d.end);

            if (domainX && domainY && domainX === domainY) {
               // Within same domain: Very low error
               const dist = Math.abs(x - y);
               error = 2 + (dist / 10); // Increases slightly away from diagonal
            } else if (Math.abs(x - y) < 5) {
               // Near diagonal
               error = 3;
            } else if (domainX && domainY && ((x > 40 && y > 70) || (x > 70 && y > 40))) {
               // Simulated interaction
               error = 8 + Math.random() * 2;
            }

            const normalized = Math.min(1, error / 30);
            
            // DeepMind Style PAE: Dark Green (High Conf) to White (Low Conf)
            const r = Math.floor(20 + (255 - 20) * normalized);
            const g = Math.floor(100 + (255 - 100) * normalized);
            const b = Math.floor(80 + (255 - 80) * normalized);
            
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(x*pixelSize, y*pixelSize, pixelSize, pixelSize);
         }
      }
   }, []);

   return (
      <div className="flex flex-col gap-2">
         <div className="aspect-square w-full max-w-[240px] mx-auto bg-white rounded-md overflow-hidden border border-slate-200 relative group">
            <canvas ref={canvasRef} width={400} height={400} className="w-full h-full rendering-pixelated" />
         </div>
         <div className="flex justify-between items-center px-1">
             <span className="text-[10px] font-mono text-emerald-500 font-bold">0Å</span>
             <div className="w-24 h-1 bg-gradient-to-r from-emerald-600 to-white rounded-full"></div>
             <span className="text-[10px] font-mono text-slate-400">30Å</span>
         </div>
      </div>
   )
}

const PLDDTBar: React.FC<{ score: number, label: string }> = ({ score, label }) => {
   let color = 'bg-orange-500';
   if (score >= 90) color = 'bg-blue-600';
   else if (score >= 70) color = 'bg-cyan-500';
   else if (score >= 50) color = 'bg-yellow-400';

   return (
      <div className="space-y-1">
         <div className="flex justify-between text-[10px] font-mono text-slate-400 uppercase">
            <span>{label}</span>
            <span className="text-white">{score.toFixed(1)}</span>
         </div>
         <div className="h-1.5 w-full bg-science-950 rounded-full overflow-hidden flex">
            <div className={`h-full ${color} transition-all duration-1000`} style={{ width: `${score}%` }}></div>
         </div>
      </div>
   )
}

// --- MAIN VIEW ---

const AlphaFoldView: React.FC = () => {
  const [jobName, setJobName] = useState('');
  const [sequence, setSequence] = useState('');
  const [moleculeType, setMoleculeType] = useState<'PROTEIN' | 'DNA' | 'RNA' | 'COMPLEX'>('PROTEIN');
  const [simParams, setSimParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [isSimulating, setIsSimulating] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [simulationResult, setSimulationResult] = useState('');
  const simLog = useLogStream(isSimulating, LOG_MESSAGES);

  // Handle Voice Commands
  useEffect(() => {
     const handleVoice = (e: CustomEvent) => {
        if (e.detail.type === 'RUN_ALPHAFOLD') {
           const { sequence: seq, jobName: name } = e.detail.payload;
           if (seq) setSequence(seq);
           if (name) setJobName(name);
           if (seq) runSimulation(seq, name);
        }
     };
     window.addEventListener('aether-voice-command', handleVoice as any);
     return () => window.removeEventListener('aether-voice-command', handleVoice as any);
  }, []);

  const runSimulation = async (overrideSeq?: string, overrideName?: string) => {
    const seqToRun = overrideSeq || sequence;
    const nameToRun = overrideName || jobName || 'Unknown Job';
    
    if (!seqToRun) return;
    
    setIsSimulating(true);
    setHasRun(false);
    setSimulationResult('');
    
    try {
       // Passing moleculeType context in the job name or params for the LLM
       const fullJobName = `[${moleculeType}] ${nameToRun}`;
       const result = await GeminiService.runDeNovoSimulation(fullJobName, seqToRun, simParams);
       setSimulationResult(result);
    } catch (e) { console.error(e); } finally { 
       setIsSimulating(false); 
       setHasRun(true);
    }
  };

  return (
    <div className="grid grid-cols-12 gap-4 h-full animate-fade-in p-2 pb-20 lg:pb-2 overflow-y-auto lg:overflow-hidden">
      
      {/* LEFT COLUMN: Input Configuration */}
      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4 lg:h-full lg:overflow-hidden">
        <div className="sci-panel rounded-lg flex-1 flex flex-col overflow-hidden border-science-700/50 min-h-[500px] lg:min-h-0">
          <PanelHeader icon={<Settings className="w-4 h-4" />} title="AlphaFold Server" />
          
          <div className="p-5 space-y-6 overflow-y-auto sci-scroll flex-1">
            <div className="p-3 bg-gradient-to-r from-blue-900/20 to-purple-900/20 border border-blue-500/20 rounded-lg">
                <p className="text-[10px] text-blue-200 leading-relaxed font-mono">
                   <strong>AlphaFold 3 Logic Active</strong><br/>
                   Unified diffusion network for Protein, DNA, RNA, and Ligand complexes.
                </p>
            </div>

            <div className="space-y-2">
               <label className="text-xs font-mono text-science-400 uppercase">Molecule Type</label>
               <div className="grid grid-cols-2 gap-2">
                  {(['PROTEIN', 'DNA', 'RNA', 'COMPLEX'] as const).map(type => (
                     <button
                        key={type}
                        onClick={() => setMoleculeType(type)}
                        className={`text-[10px] font-bold py-2 rounded border transition-all ${moleculeType === type ? 'bg-science-500 text-white border-science-400' : 'bg-science-950 border-science-800 text-slate-500 hover:border-science-600'}`}
                     >
                        {type}
                     </button>
                  ))}
               </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-science-400 uppercase flex items-center gap-2">
                 Job Name
                 <Info className="w-3 h-3 text-slate-600" />
              </label>
              <input 
                 value={jobName} 
                 onChange={(e) => setJobName(e.target.value)} 
                 placeholder="e.g. 7U7M_DNA_Complex" 
                 className="w-full bg-science-950 border border-science-800 rounded px-3 py-2 text-sm text-white focus:border-science-accent outline-none font-mono" 
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-xs font-mono text-science-400 uppercase flex items-center gap-2">
                 Sequence / SMILES
                 <Info className="w-3 h-3 text-slate-600" />
              </label>
              <textarea 
                 value={sequence} 
                 onChange={(e) => setSequence(e.target.value)} 
                 placeholder={moleculeType === 'COMPLEX' ? "Enter SMILES or multiple chain sequences..." : "MKTIIALSYIFCLVF..."}
                 className="w-full h-32 bg-science-950 border border-science-800 rounded px-3 py-2 text-xs text-white focus:border-science-accent outline-none resize-none font-mono leading-relaxed" 
              />
              <div className="flex justify-end">
                 <span className="text-[10px] text-slate-500 font-mono">{sequence.length} chars</span>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-science-800">
               <div className="flex items-center justify-between">
                  <label className="text-xs font-display font-bold text-white uppercase tracking-wider">Parameters</label>
                  <span className="text-[10px] text-science-500 bg-science-900 px-2 py-0.5 rounded border border-science-800">AF3-DIFFUSION</span>
               </div>
               <div className="grid grid-cols-2 gap-3">
                  <NumberInput label="Diffusion Steps" value={200} onChange={() => {}} step="10" />
                  <NumberInput label="Seeds" value={5} onChange={() => {}} step="1" />
               </div>
            </div>
          </div>

          <div className="p-4 border-t border-science-800 bg-science-900/50 shrink-0">
            <button 
               onClick={() => runSimulation()} 
               disabled={isSimulating || !sequence} 
               className="w-full bg-science-accent hover:bg-white text-science-950 py-3 rounded uppercase font-display font-bold tracking-widest transition-all disabled:opacity-50 disabled:bg-slate-800 disabled:text-slate-500 flex items-center justify-center gap-2 shadow-lg shadow-science-accent/10"
            >
               {isSimulating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Hexagon className="w-4 h-4 fill-current" />}
               <span>Start Job</span>
            </button>
         </div>
        </div>
      </div>

      {/* MIDDLE COLUMN: Visualization */}
      <div className="col-span-12 lg:col-span-6 flex flex-col gap-4 lg:h-full lg:overflow-hidden">
         <div className="flex-1 sci-panel rounded-lg relative overflow-hidden group border-science-700/50 shadow-2xl flex flex-col min-h-[500px] lg:min-h-0">
            {/* Toolbar */}
            <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start z-10 bg-gradient-to-b from-science-950/90 to-transparent pointer-events-none">
               <div className="flex items-center gap-2 pointer-events-auto">
                  <div className={`w-2 h-2 rounded-full ${isSimulating ? 'bg-science-accent animate-pulse' : 'bg-emerald-500'}`}></div>
                  <span className="text-xs font-mono text-slate-300 font-bold tracking-wide">{jobName ? jobName.toUpperCase() : 'UNTITLED_JOB'}</span>
                  {hasRun && <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-1.5 rounded border border-emerald-500/30">RELAXED</span>}
               </div>
               <div className="flex gap-2 pointer-events-auto">
                  <IconButton icon={<Share2 className="w-4 h-4" />} />
                  <IconButton icon={<Maximize2 className="w-4 h-4" />} />
               </div>
            </div>

            {/* Main Viewport */}
            <div className="flex-1 bg-black flex items-center justify-center relative overflow-hidden">
                 <ProteinViewer 
                    pdbId={undefined} 
                    fileContent={undefined} 
                    name={jobName}
                    isSimulating={isSimulating}
                  />
                  
                  {/* Thinking Visualizer */}
                  {isSimulating && (
                     <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-20 flex flex-col items-center justify-center pointer-events-none">
                        <div className="w-24 h-24 rounded-full border border-science-500/30 bg-science-900/50 flex items-center justify-center relative animate-pulse-slow">
                           <BrainCircuit className="w-10 h-10 text-science-accent animate-pulse" />
                           <div className="absolute inset-0 rounded-full border-t border-science-accent animate-spin"></div>
                        </div>
                        <div className="mt-6 flex flex-col items-center gap-1">
                           <span className="text-science-accent font-display font-bold tracking-widest text-xl">GEMINI 3 PRO</span>
                           <span className="text-xs font-mono text-slate-400 uppercase tracking-widest">Diffusion Inference Active</span>
                        </div>
                     </div>
                  )}
            </div>
         </div>
      </div>

      {/* RIGHT COLUMN: Metrics & Logs */}
      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4 lg:h-full lg:overflow-hidden">
         {hasRun ? (
            /* RESULTS MODE */
            <div className="flex-1 flex flex-col gap-4 animate-fade-in lg:h-full lg:overflow-hidden">
                <div className="sci-panel rounded-lg p-4 flex flex-col gap-4 border-science-700/50 shrink-0">
                   <PanelHeader icon={<Activity className="w-4 h-4 text-emerald-400" />} title="Model Confidence" />
                   
                   {/* PAE Plot */}
                   <div className="space-y-2">
                      <div className="flex justify-between items-center">
                         <span className="text-xs font-mono text-slate-400">Predicted Aligned Error (PAE)</span>
                         <span className="text-[10px] text-emerald-400 bg-emerald-900/30 px-1.5 rounded border border-emerald-900">High Accuracy</span>
                      </div>
                      <PAEPlot />
                   </div>

                   {/* pLDDT Scores */}
                   <div className="space-y-4 pt-2">
                      <PLDDTBar score={94.5} label="Global pLDDT" />
                      <PLDDTBar score={88.2} label="Interface pTM" />
                      <PLDDTBar score={98.1} label="Ligand Docking" />
                   </div>
                </div>

                <div className="flex-1 sci-panel rounded-lg flex flex-col overflow-hidden min-h-[300px] lg:min-h-0">
                   <PanelHeader icon={<FileText className="w-4 h-4" />} title="Structure Details" />
                   <div className="flex-1 p-4 overflow-y-auto sci-scroll markdown-content prose prose-invert prose-sm max-w-none">
                      {simulationResult ? 
                        <Markdown remarkPlugins={[remarkGfm]}>{simulationResult}</Markdown> : 
                        "Analysis not available."
                      }
                   </div>
                </div>
            </div>
         ) : (
            /* STANDBY / SIMULATION MODE */
            <div className="flex-1 flex flex-col gap-4 animate-fade-in lg:h-full lg:overflow-hidden">
               <div className="flex-1 sci-panel rounded-lg flex flex-col overflow-hidden min-h-[400px] lg:min-h-0">
                  <PanelHeader icon={<Activity className="w-4 h-4" />} title="Diffusion Log" />
                  <div className="flex-1 bg-black p-4 font-mono text-[10px] leading-relaxed overflow-y-auto sci-scroll flex flex-col-reverse">
                     {simLog.map((log, i) => <div key={i} className="mb-1 border-l-2 border-science-800 pl-2 text-science-400/80">{log}</div>)}
                     {!isSimulating && simLog.length === 0 && (
                        <div className="text-slate-700 text-center mt-10">
                           <div className="mb-2 opacity-50"><Dna className="w-6 h-6 mx-auto" /></div>
                           Awaiting Job Submission...
                        </div>
                     )}
                  </div>
               </div>
               
               <div className="h-auto sci-panel rounded-lg p-4 flex flex-col gap-4 shrink-0">
                  <div className="flex items-center justify-between border-b border-science-800 pb-2">
                     <span className="text-xs font-mono text-slate-500 uppercase">Resource Monitor</span>
                     <Zap className="w-3 h-3 text-yellow-500" />
                  </div>
                  <div className="space-y-3">
                     <ProgressBar label="TPU v4 Pods" percent={isSimulating ? 85 : 0} color="bg-science-accent" />
                     <ProgressBar label="System Memory" percent={42} />
                  </div>
               </div>
            </div>
         )}
      </div>
    </div>
  );
};
export default AlphaFoldView;
