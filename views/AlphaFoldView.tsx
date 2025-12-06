import React, { useState, useEffect, useRef } from 'react';
import { Settings, Play, Loader2, Image as ImageIcon, Box, Share2, Maximize2, FileText, Activity, Zap, Hexagon, Info, Grid3X3, CheckCircle2 } from 'lucide-react';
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
  "Tokenizing input sequence & MSAs...",
  "Running Evoformer blocks (48 iterations)...",
  "Predicting distograms and orientation...",
  "Structure Module: Violations refinement...",
  "Calculating pLDDT and PAE metrics...",
  "Finalizing coordinates..."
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
      // Standard AlphaFold PAE: Dark Green/Blue on diagonal (0 error), Lighter off-diagonal
      
      const domains = [
         { start: 0, end: 35 },
         { start: 35, end: 65 },
         { start: 65, end: 100 }
      ];

      for(let x=0; x<size; x++) {
         for(let y=0; y<size; y++) {
            let error = 25; // Default high error (background)

            // Check if x,y are within the same domain
            const domainX = domains.find(d => x >= d.start && x < d.end);
            const domainY = domains.find(d => y >= d.start && y < d.end);

            if (domainX && domainY && domainX === domainY) {
               // Within same domain: Very low error
               const dist = Math.abs(x - y);
               error = 2 + (dist / 10); // Increases slightly away from diagonal
            } else if (Math.abs(x - y) < 5) {
               // Near diagonal (local sequence neighbor)
               error = 3;
            } else if (domainX && domainY && ((x > 40 && y > 70) || (x > 70 && y > 40))) {
               // Simulated interaction between domain 2 and 3
               error = 8 + Math.random() * 2;
            }

            // Normalize error 0-30 to color
            // Low error (0) = Dark Emerald (#064e3b)
            // High error (30) = White (#ffffff) or Light Gray
            const normalized = Math.min(1, error / 30);
            
            // Interpolate RGB
            // Start: 6, 78, 59 (Emerald 900)
            // End: 240, 253, 244 (Emerald 50)
            const r = Math.floor(6 + (240 - 6) * normalized);
            const g = Math.floor(78 + (253 - 78) * normalized);
            const b = Math.floor(59 + (244 - 59) * normalized);
            
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(x*pixelSize, y*pixelSize, pixelSize, pixelSize);
         }
      }
      
      // Draw grid lines for domains
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1;
      domains.forEach(d => {
         ctx.strokeRect(d.start * pixelSize, d.start * pixelSize, (d.end-d.start)*pixelSize, (d.end-d.start)*pixelSize);
      });

   }, []);

   return (
      <div className="flex flex-col gap-2">
         {/* Limit width to prevent PAE plot from consuming all vertical space on wide screens */}
         <div className="aspect-square w-full max-w-[240px] mx-auto bg-white rounded-md overflow-hidden border border-slate-200 relative group">
            <canvas ref={canvasRef} width={400} height={400} className="w-full h-full rendering-pixelated" />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none"></div>
         </div>
         <div className="flex justify-between items-center px-1">
             <span className="text-[10px] font-mono text-emerald-500 font-bold">0Å (High Conf)</span>
             <div className="w-24 h-1 bg-gradient-to-r from-emerald-900 via-emerald-400 to-emerald-50 rounded-full"></div>
             <span className="text-[10px] font-mono text-slate-400">30Å (Low)</span>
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
  const [simParams, setSimParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [isSimulating, setIsSimulating] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [simulationResult, setSimulationResult] = useState('');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [view3D, setView3D] = useState(false);
  const simLog = useLogStream(isSimulating, LOG_MESSAGES);

  // Handle Voice Commands
  useEffect(() => {
     const handleVoice = (e: CustomEvent) => {
        if (e.detail.type === 'RUN_ALPHAFOLD') {
           const { sequence: seq, jobName: name } = e.detail.payload;
           if (seq) setSequence(seq);
           if (name) setJobName(name);
           // Auto-execute
           if (seq) runSimulation(seq, name);
        }
     };
     window.addEventListener('aether-voice-command', handleVoice as any);
     return () => window.removeEventListener('aether-voice-command', handleVoice as any);
  }, []);

  const runSimulation = async (overrideSeq?: string, overrideName?: string) => {
    const seqToRun = overrideSeq || sequence;
    const nameToRun = overrideName || jobName || 'Unknown Protein';
    
    if (!seqToRun) return;
    
    setIsSimulating(true);
    setHasRun(false);
    setSimulationResult('');
    setView3D(false); 
    
    // Simulate API delay and generative process
    try {
       // We use the "Engineering Objective" field concept for the prompt to Gemini
       const prompt = `A 3D scientific rendering of a protein structure named "${nameToRun}". 
       The protein has amino acid sequence starting with: ${seqToRun.substring(0,20)}. 
       Show alpha helices and beta sheets clearly. High tech, futuristic biological interface style.`;
       
       GeminiService.generateProteinVisualization(prompt)
        .then(setGeneratedImage).catch(console.error);
        
       const result = await GeminiService.runDeNovoSimulation(nameToRun, seqToRun, simParams);
       setSimulationResult(result);
    } catch (e) { console.error(e); } finally { 
       setIsSimulating(false); 
       setHasRun(true);
       setView3D(true); // Auto switch to 3D when done
    }
  };

  return (
    // Responsive Layout: Scrolls whole page on mobile, fixed dashboard panels on desktop
    <div className="grid grid-cols-12 gap-4 h-full animate-fade-in p-2 pb-20 lg:pb-2 overflow-y-auto lg:overflow-hidden">
      
      {/* LEFT COLUMN: Input Configuration */}
      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4 lg:h-full lg:overflow-hidden">
        <div className="sci-panel rounded-lg flex-1 flex flex-col overflow-hidden border-science-700/50 min-h-[500px] lg:min-h-0">
          <PanelHeader icon={<Settings className="w-4 h-4" />} title="AlphaFold Server" />
          
          <div className="p-5 space-y-6 overflow-y-auto sci-scroll flex-1">
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <p className="text-[10px] text-blue-200 leading-relaxed font-mono">
                   <strong>AlphaFold 3 Logic Active</strong><br/>
                   Capable of predicting protein-DNA-RNA-Ligand complexes with high accuracy.
                </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-science-400 uppercase flex items-center gap-2">
                 Job Description / Name
                 <Info className="w-3 h-3 text-slate-600" />
              </label>
              <input 
                 value={jobName} 
                 onChange={(e) => setJobName(e.target.value)} 
                 placeholder="e.g. Cas9 Variant A" 
                 className="w-full bg-science-950 border border-science-800 rounded px-3 py-2 text-sm text-white focus:border-science-accent outline-none font-mono" 
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-xs font-mono text-science-400 uppercase flex items-center gap-2">
                 Amino Acid Sequence
                 <Info className="w-3 h-3 text-slate-600" />
              </label>
              <textarea 
                 value={sequence} 
                 onChange={(e) => setSequence(e.target.value)} 
                 placeholder="MKTIIALSYIFCLVF..." 
                 className="w-full h-40 bg-science-950 border border-science-800 rounded px-3 py-2 text-xs text-white focus:border-science-accent outline-none resize-none font-mono leading-relaxed" 
              />
              <div className="flex justify-end">
                 <span className="text-[10px] text-slate-500 font-mono">{sequence.length} residues</span>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-science-800">
               <div className="flex items-center justify-between">
                  <label className="text-xs font-display font-bold text-white uppercase tracking-wider">Parameters</label>
                  <span className="text-[10px] text-science-500 bg-science-900 px-2 py-0.5 rounded border border-science-800">AMBER-99</span>
               </div>
               <div className="grid grid-cols-2 gap-3">
                  <NumberInput label="Relaxation Cycles" value={3} onChange={() => {}} step="1" />
                  <NumberInput label="Seed" value={42} onChange={() => {}} />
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
               <span>Prediction Job</span>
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
                  <div className="flex bg-black/40 rounded border border-white/10 p-0.5 mr-2">
                     <button onClick={() => setView3D(false)} className={`p-1.5 rounded ${!view3D ? 'bg-science-700 text-white' : 'text-slate-400 hover:text-white'}`}><ImageIcon className="w-4 h-4" /></button>
                     <button onClick={() => setView3D(true)} className={`p-1.5 rounded ${view3D ? 'bg-science-700 text-white' : 'text-slate-400 hover:text-white'}`}><Box className="w-4 h-4" /></button>
                  </div>
                  <IconButton icon={<Share2 className="w-4 h-4" />} />
                  <IconButton icon={<Maximize2 className="w-4 h-4" />} />
               </div>
            </div>

            {/* Main Viewport */}
            <div className="flex-1 bg-black flex items-center justify-center relative overflow-hidden">
               {/* Grid Background */}
               <div className="absolute inset-0 opacity-10 bg-[linear-gradient(rgba(255,255,255,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.1)_1px,transparent_1px)] bg-[size:40px_40px]"></div>
               
               {view3D ? (
                 <ProteinViewer 
                    pdbId={isSimulating ? undefined : '1CRN'} 
                    fileContent={undefined} 
                    name={jobName}
                  />
               ) : (
                 generatedImage ? (
                    <img src={generatedImage} className="w-full h-full object-contain p-8 relative z-10 animate-fade-in" />
                 ) : (
                    <div className="flex flex-col items-center justify-center opacity-30">
                       {isSimulating ? (
                          <div className="relative">
                             <Hexagon className="w-24 h-24 text-science-500 animate-spin-slow duration-[3s]" />
                             <div className="absolute inset-0 flex items-center justify-center">
                                <Activity className="w-8 h-8 text-white animate-pulse" />
                             </div>
                          </div>
                       ) : (
                          <>
                             <Hexagon className="w-16 h-16 text-slate-700 stroke-1" />
                             <p className="mt-4 font-mono text-xs text-slate-600 tracking-[0.2em]">READY FOR PREDICTION</p>
                          </>
                       )}
                    </div>
                 )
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
                  <PanelHeader icon={<Activity className="w-4 h-4" />} title="Reasoning Kernel" />
                  <div className="flex-1 bg-black p-4 font-mono text-[10px] leading-relaxed overflow-y-auto sci-scroll flex flex-col-reverse">
                     {simLog.map((log, i) => <div key={i} className="mb-1 border-l-2 border-science-800 pl-2 text-science-400/80">{log}</div>)}
                     {!isSimulating && simLog.length === 0 && (
                        <div className="text-slate-700 text-center mt-10">Awaiting Job Submission...</div>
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
