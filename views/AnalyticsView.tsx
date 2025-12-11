
import React, { useState, useEffect, useRef } from 'react';
import { Beaker, Microscope, Layers, Activity, Zap, Dna, Download, ChevronRight, BarChart3, Flame, PlayCircle, Grid3X3, Trash2, Clipboard, RefreshCw, Eye, EyeOff, MapPin, HeartPulse, ShieldAlert, Save, Check } from 'lucide-react';
import { PanelHeader, MetricBox } from '../components/Shared';
import * as GeminiService from '../services/gemini';
import { AnalysisResult } from '../types';

// --- CONSTANTS ---

const DEMO_SEQUENCE = "MVLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHFDLSHGSAQVKGHGKKVADALTNAVAHVDDMPNALSALSDLHAHKLRVDPVNFKLLSHCLLVTLAAHLPAEFTPAVHASLDKFLASVSTVLTSKYR";

// Approximate Chou-Fasman parameters for Secondary Structure Propensity
// H: Alpha Helix, E: Beta Sheet (Values > 1.0 indicate preference)
const AMINO_ACID_PROPENSITIES: Record<string, { H: number, E: number }> = {
  A: { H: 1.42, E: 0.83 }, R: { H: 0.98, E: 0.93 }, N: { H: 0.67, E: 0.89 },
  D: { H: 1.01, E: 0.54 }, C: { H: 0.70, E: 1.19 }, Q: { H: 1.11, E: 1.10 },
  E: { H: 1.51, E: 0.37 }, G: { H: 0.57, E: 0.75 }, H: { H: 1.00, E: 0.87 },
  I: { H: 1.08, E: 1.60 }, L: { H: 1.21, E: 1.30 }, K: { H: 1.16, E: 0.74 },
  M: { H: 1.45, E: 1.05 }, F: { H: 1.13, E: 1.38 }, P: { H: 0.57, E: 0.55 },
  S: { H: 0.77, E: 0.75 }, T: { H: 0.83, E: 1.19 }, W: { H: 1.08, E: 1.37 },
  Y: { H: 0.69, E: 1.47 }, V: { H: 1.06, E: 1.70 },
};

// --- VISUALIZATION COMPONENTS ---

const CellLocalizationViz: React.FC<{ location: string, confidence: number }> = ({ location, confidence }) => {
   // Simplified Schematic of a Cell
   const safeLocation = (location || 'Unknown').toLowerCase();

   const getColor = (target: string) => {
      if (safeLocation.includes(target)) return "fill-science-accent filter drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]";
      return "fill-science-800 opacity-30";
   };

   return (
      <div className="flex items-center gap-6">
         <div className="relative w-32 h-32 shrink-0">
             <svg viewBox="0 0 100 100" className="w-full h-full">
                {/* Cell Membrane */}
                <circle cx="50" cy="50" r="48" className={`stroke-2 stroke-slate-500 ${getColor('membrane')} ${getColor('secreted')}`} fill="none" />
                
                {/* Cytoplasm (Background Fill) */}
                <circle cx="50" cy="50" r="46" className={`fill-science-950 ${safeLocation.includes('cytoplasm') ? 'stroke-science-accent stroke-2 opacity-100' : 'opacity-50'}`} />

                {/* Nucleus */}
                <circle cx="50" cy="50" r="15" className={getColor('nucleus')} />
                
                {/* Mitochondria (Oval shapes) */}
                <ellipse cx="25" cy="70" rx="6" ry="3" transform="rotate(45 25 70)" className={getColor('mitochondria')} />
                <ellipse cx="75" cy="30" rx="6" ry="3" transform="rotate(-45 75 30)" className={getColor('mitochondria')} />
                
                {/* ER / Golgi (Wavy lines) */}
                <path d="M 65 65 Q 75 60 65 55 Q 55 60 65 65" className={`stroke-2 fill-none ${getColor('reticulum')} ${getColor('golgi')}`} stroke="currentColor" />
             </svg>
             
             {/* Confidence Badge */}
             <div className="absolute -bottom-2 -right-2 bg-black border border-science-500 text-science-accent text-[10px] font-bold px-1.5 py-0.5 rounded">
                {confidence || 0}%
             </div>
         </div>
         
         <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono uppercase text-slate-500">Predicted Compartment</span>
            <div className="text-xl font-display font-bold text-white flex items-center gap-2">
               <MapPin className="w-5 h-5 text-science-accent" />
               {location || "Unspecified"}
            </div>
            <p className="text-[10px] text-slate-400 leading-tight max-w-[200px]">
               {safeLocation === 'unknown' ? 'No specific sorting signals detected.' : `Protein contains specific sorting signals targeting the ${safeLocation}.`}
            </p>
         </div>
      </div>
   );
};

const ContactMap: React.FC<{ sequence: string; structureMap?: string }> = ({ sequence, structureMap }) => {
   const canvasRef = useRef<HTMLCanvasElement>(null);
   const [hoverInfo, setHoverInfo] = useState<{x: number, y: number} | null>(null);
   // Visibility state for filtering
   const [visible, setVisible] = useState<{H: boolean, E: boolean, C: boolean}>({H: true, E: true, C: true});

   useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Seed random for consistent visualization of the same sequence
      let seed = (sequence || '').length;
      const random = () => {
         const x = Math.sin(seed++) * 10000;
         return x - Math.floor(x);
      };

      const size = 60; // Grid resolution
      const pixelSize = canvas.width / size;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      for (let x = 0; x < size; x++) {
         for (let y = 0; y < size; y++) {
            
            // Filter Logic based on Secondary Structure
            if (structureMap && structureMap.length > 0) {
               // Map grid coordinate to sequence index
               const idxX = Math.floor(x * (structureMap.length / size));
               const idxY = Math.floor(y * (structureMap.length / size));
               
               // Get structure type (H, E, C) or default to C
               const typeX = (structureMap[idxX] || 'C') as 'H' | 'E' | 'C';
               const typeY = (structureMap[idxY] || 'C') as 'H' | 'E' | 'C';

               // If the feature is hidden in legend, do not draw interactions involving it
               if (!visible[typeX] || !visible[typeY]) {
                  ctx.fillStyle = 'rgba(11, 16, 27, 1)';
                  ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
                  continue;
               }
            }

            const dist = Math.abs(x - y);
            // Simulate AlphaFold PAE (Predicted Aligned Error) style patterns
            
            // Create some "domain" blocks
            const isDomainA = (x < 25 && y < 25);
            const isDomainB = (x > 30 && y > 30);
            
            let value = 0;
            
            if (dist < 3) {
               value = 0.95 + random() * 0.05; // Diagonal
            } else if ((isDomainA || isDomainB) && random() > 0.4) {
               value = 0.6 + random() * 0.3; // Within domain
            } else if (Math.abs(x - (60 - y)) < 5 && random() > 0.6) {
               value = 0.4 + random() * 0.4; // Antiparallel-like feature
            } else {
               value = random() * 0.15; // Noise/No contact
            }

            // Color Map: Sci-Fi Heatmap: Dark -> Blue -> Cyan -> White
            let color = `rgba(11, 16, 27, 1)`; // Base
            if (value > 0.1) color = `rgba(30, 58, 138, ${value})`; // Blue
            if (value > 0.5) color = `rgba(6, 182, 212, ${value})`; // Cyan
            if (value > 0.85) color = `rgba(52, 211, 153, ${value})`; // Emerald

            ctx.fillStyle = color;
            ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
         }
      }
   }, [sequence, structureMap, visible]);

   const handleMouseMove = (e: React.MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const x = Math.floor(((e.clientX - rect.left) / rect.width) * 60);
      const y = Math.floor(((e.clientY - rect.top) / rect.height) * 60);
      setHoverInfo({ x, y });
   };

   const toggle = (key: 'H'|'E'|'C') => setVisible(p => ({ ...p, [key]: !p[key] }));

   return (
      <div className="flex flex-col gap-2">
         <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
               <span className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-2">
                  <Grid3X3 className="w-3 h-3 text-science-accent" />
                  Predicted Contact Map (PAE)
               </span>
               <div className="flex gap-1.5">
                   <button onClick={() => toggle('H')} className={`px-1.5 py-0.5 rounded text-[8px] font-bold font-mono border transition-all flex items-center gap-1 ${visible.H ? 'bg-purple-500/20 border-purple-500 text-purple-400' : 'bg-science-900 border-science-800 text-slate-600'}`}>
                     {visible.H ? <Eye className="w-2 h-2" /> : <EyeOff className="w-2 h-2" />} HELIX
                   </button>
                   <button onClick={() => toggle('E')} className={`px-1.5 py-0.5 rounded text-[8px] font-bold font-mono border transition-all flex items-center gap-1 ${visible.E ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400' : 'bg-science-900 border-science-800 text-slate-600'}`}>
                     {visible.E ? <Eye className="w-2 h-2" /> : <EyeOff className="w-2 h-2" />} SHEET
                   </button>
                   <button onClick={() => toggle('C')} className={`px-1.5 py-0.5 rounded text-[8px] font-bold font-mono border transition-all flex items-center gap-1 ${visible.C ? 'bg-slate-500/20 border-slate-500 text-slate-400' : 'bg-science-900 border-science-800 text-slate-600'}`}>
                     {visible.C ? <Eye className="w-2 h-2" /> : <EyeOff className="w-2 h-2" />} COIL
                   </button>
               </div>
            </div>
            <span className="text-[10px] font-mono text-science-500">
               {hoverInfo ? `RES ${hoverInfo.x + 1} : RES ${hoverInfo.y + 1}` : 'HOVER TO INSPECT'}
            </span>
         </div>
         <div className="relative w-full aspect-square bg-science-950 border border-science-800 rounded-lg overflow-hidden group">
            <canvas 
               ref={canvasRef} 
               width={600} 
               height={600} 
               className="w-full h-full object-cover rendering-pixelated"
               onMouseMove={handleMouseMove}
               onMouseLeave={() => setHoverInfo(null)}
            />
            {/* Overlay Grid Lines */}
            <div className="absolute inset-0 pointer-events-none opacity-20 bg-[linear-gradient(rgba(255,255,255,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.1)_1px,transparent_1px)] bg-[size:20%_20%]"></div>
         </div>
         <div className="flex justify-between items-center px-1">
            <span className="text-[8px] font-mono text-slate-600">N-TERM</span>
            <div className="h-1 flex-1 mx-4 bg-gradient-to-r from-science-900 via-science-500 to-emerald-400 rounded-full opacity-50"></div>
            <span className="text-[8px] font-mono text-slate-600">C-TERM</span>
         </div>
      </div>
   )
}

const StructurePropensityStrip: React.FC<{ sequence: string }> = ({ sequence }) => {
   // Limit to first 60 residues for visual clarity in this widget
   const safeSequence = sequence || "";
   const displaySeq = safeSequence.slice(0, 60).toUpperCase();
   const [visible, setVisible] = useState({ H: true, E: true, C: true });

   // Color scale helpers - UPDATED to match ProteinViewer (Helix=Purple, Sheet=Cyan)
   const getHelixColor = (val: number) => {
      const t = Math.max(0, Math.min(1, (val - 0.5) / 1.1));
      // Purple Hue Range (260-290)
      const hue = 260 + (t * 30); 
      return `hsl(${hue}, 90%, ${60 - t * 10}%)`;
   };

   const getSheetColor = (val: number) => {
      const t = Math.max(0, Math.min(1, (val - 0.4) / 1.3));
      // Cyan Hue Range (180-200)
      const hue = 180 + (t * 20);
      return `hsl(${hue}, 90%, ${50 + t * 5}%)`;
   };

   const getCoilColor = (val: number) => {
      const t = Math.max(0, Math.min(1, (val - 0.5) / 1.1));
      const l = 50 + t * 30; // 50-80% Lightness
      return `hsl(215, 20%, ${l}%)`; // Slate blue-ish gray
   };
   
   const toggle = (key: 'H'|'E'|'C') => setVisible(p => ({ ...p, [key]: !p[key] }));

   return (
      <div className="w-full overflow-hidden">
         <div className="flex justify-between items-end mb-2">
            <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-2">
               <Flame className="w-3 h-3 text-orange-500" />
               Propensity Scan (Chou-Fasman)
            </span>
            <div className="flex gap-2">
               <button onClick={() => toggle('H')} className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[8px] font-mono border transition-all ${visible.H ? 'bg-purple-500/20 border-purple-500 text-purple-400' : 'bg-science-900 border-science-800 text-slate-600'}`}>
                  {visible.H ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />} HELIX
               </button>
               <button onClick={() => toggle('E')} className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[8px] font-mono border transition-all ${visible.E ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400' : 'bg-science-900 border-science-800 text-slate-600'}`}>
                   {visible.E ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />} SHEET
               </button>
               <button onClick={() => toggle('C')} className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[8px] font-mono border transition-all ${visible.C ? 'bg-slate-500/20 border-slate-500 text-slate-400' : 'bg-science-900 border-science-800 text-slate-600'}`}>
                   {visible.C ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />} COIL
               </button>
            </div>
         </div>
         
         <div className="flex flex-col gap-1 w-full overflow-x-auto sci-scroll pb-2">
            {/* Helix Row */}
            {visible.H && (
               <div className="flex w-full min-w-max h-6 gap-[1px] animate-fade-in">
                  <div className="w-12 shrink-0 flex items-center text-[8px] font-bold font-mono px-2 rounded-l bg-science-900 border-l border-purple-500 text-slate-400">HELIX</div>
                  {displaySeq.split('').map((res, i) => {
                     const val = AMINO_ACID_PROPENSITIES[res]?.H || 0.5;
                     return (
                        <div 
                           key={i} 
                           className="w-3 h-full hover:scale-110 transition-transform" 
                           style={{ backgroundColor: getHelixColor(val) }} 
                           title={`${res}: Helix ${val.toFixed(2)}`}
                        ></div>
                     )
                  })}
               </div>
            )}

            {/* Sheet Row */}
            {visible.E && (
               <div className="flex w-full min-w-max h-6 gap-[1px] animate-fade-in">
                  <div className="w-12 shrink-0 flex items-center text-[8px] font-bold font-mono px-2 rounded-l bg-science-900 border-l border-cyan-500 text-slate-400">SHEET</div>
                  {displaySeq.split('').map((res, i) => {
                     const val = AMINO_ACID_PROPENSITIES[res]?.E || 0.5;
                     return (
                        <div 
                           key={i} 
                           className="w-3 h-full hover:scale-110 transition-transform" 
                           style={{ backgroundColor: getSheetColor(val) }} 
                           title={`${res}: Sheet ${val.toFixed(2)}`}
                        ></div>
                     )
                  })}
               </div>
            )}

            {/* Coil Row */}
            {visible.C && (
               <div className="flex w-full min-w-max h-6 gap-[1px] animate-fade-in">
                  <div className="w-12 shrink-0 flex items-center text-[8px] font-bold font-mono px-2 rounded-l bg-science-900 border-l border-slate-500 text-slate-400">COIL</div>
                  {displaySeq.split('').map((res, i) => {
                     const h = AMINO_ACID_PROPENSITIES[res]?.H || 0.5;
                     const e = AMINO_ACID_PROPENSITIES[res]?.E || 0.5;
                     // Heuristic: Coil is high when Helix and Sheet are low
                     const val = Math.max(0.2, 2.0 - (h + e)); 
                     
                     return (
                        <div 
                           key={i} 
                           className="w-3 h-full hover:scale-110 transition-transform" 
                           style={{ backgroundColor: getCoilColor(val) }} 
                           title={`${res}: Coil ${val.toFixed(2)}`}
                        ></div>
                     )
                  })}
               </div>
            )}
         </div>
      </div>
   )
}

const CompositionRings: React.FC<{ helix: number; sheet: number; coil: number }> = ({ helix, sheet, coil }) => {
   // SVG Configuration
   const radius = 50;
   const stroke = 6;
   const circumference = 2 * Math.PI * radius;
   
   return (
      <div className="relative w-48 h-48 flex items-center justify-center">
         {/* Background Circles */}
         <svg className="absolute inset-0 w-full h-full -rotate-90">
            {/* Helix Ring (Outer) */}
            <circle cx="50%" cy="50%" r={radius + 15} fill="none" stroke="#161f32" strokeWidth={stroke} />
            <circle 
               cx="50%" cy="50%" r={radius + 15} fill="none" stroke="#a855f7" strokeWidth={stroke} strokeLinecap="round"
               strokeDasharray={`${(2 * Math.PI * (radius + 15))}`}
               strokeDashoffset={`${(2 * Math.PI * (radius + 15)) * (1 - helix / 100)}`}
               className="transition-all duration-1000 ease-out"
            />
            
            {/* Sheet Ring (Middle) */}
            <circle cx="50%" cy="50%" r={radius} fill="none" stroke="#161f32" strokeWidth={stroke} />
            <circle 
               cx="50%" cy="50%" r={radius} fill="none" stroke="#06b6d4" strokeWidth={stroke} strokeLinecap="round"
               strokeDasharray={`${circumference}`}
               strokeDashoffset={`${circumference * (1 - sheet / 100)}`}
               className="transition-all duration-1000 ease-out"
            />

            {/* Coil Ring (Inner) */}
            <circle cx="50%" cy="50%" r={radius - 15} fill="none" stroke="#161f32" strokeWidth={stroke} />
            <circle 
               cx="50%" cy="50%" r={radius - 15} fill="none" stroke="#475569" strokeWidth={stroke} strokeLinecap="round"
               strokeDasharray={`${(2 * Math.PI * (radius - 15))}`}
               strokeDashoffset={`${(2 * Math.PI * (radius - 15)) * (1 - coil / 100)}`}
               className="transition-all duration-1000 ease-out"
            />
         </svg>
         
         {/* Center Text */}
         <div className="flex flex-col items-center z-10">
            <span className="text-3xl font-display font-bold text-white tracking-widest">{helix + sheet + coil > 0 ? '100%' : '0%'}</span>
            <span className="text-[10px] font-mono text-slate-500 uppercase">Fold</span>
         </div>
      </div>
   );
};

const MetricLegend: React.FC<{ label: string; percent: number; color: string }> = ({ label, percent, color }) => (
   <div className="flex items-center justify-between w-full p-2 bg-science-950/30 rounded border border-science-800/50">
      <div className="flex items-center gap-2">
         <div className={`w-2 h-2 rounded-full ${color}`}></div>
         <span className="text-xs font-mono text-slate-300">{label}</span>
      </div>
      <span className="text-sm font-bold font-display text-white">{percent}%</span>
   </div>
);

// --- MAIN VIEW ---

const AnalyticsView: React.FC = () => {
  const [sequence, setSequence] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved'>('idle');

  const handleAnalyze = async () => {
    if(!sequence) return;
    setIsAnalyzing(true);
    setAnalysisResult(null);
    try {
      const res = await GeminiService.analyzeSequence(sequence);
      setAnalysisResult(res);
    } catch(e) { console.error(e); } finally { setIsAnalyzing(false); }
  };

  const loadDemo = () => {
     setSequence(DEMO_SEQUENCE);
     setIsAnalyzing(true);
     setAnalysisResult(null);
     setTimeout(async () => {
        try {
           const res = await GeminiService.analyzeSequence(DEMO_SEQUENCE);
           setAnalysisResult(res);
        } catch(e) { console.error(e); } finally { setIsAnalyzing(false); }
     }, 100);
  };

  const handleClear = () => {
     setSequence('');
     setAnalysisResult(null);
  };

  const handlePaste = async () => {
     try {
        const text = await navigator.clipboard.readText();
        setSequence(text);
     } catch (err) {
        console.error('Failed to read clipboard', err);
     }
  };

  const handleDownload = () => {
    if (!analysisResult) return;
    const exportData = {
        metadata: {
            version: "Aether v3.1",
            date: new Date().toISOString(),
            type: "Protein Analysis"
        },
        input: { sequence },
        analysis: analysisResult
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aether_analysis_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveToLocal = () => {
    if (!analysisResult) return;
    const exportData = {
        input: { sequence },
        analysis: analysisResult,
        timestamp: Date.now()
    };
    localStorage.setItem('aether_latest_analysis', JSON.stringify(exportData));
    setSaveStatus('saved');
    setTimeout(() => setSaveStatus('idle'), 2000);
  };

  // Handle Voice Commands (Previously implemented)
  useEffect(() => {
     const handleVoice = (e: CustomEvent) => {
        if (e.detail.type === 'RUN_ANALYTICS') {
           const { sequence: seq } = e.detail.payload;
           if (seq) {
              setSequence(seq);
              // Trigger analysis
              setIsAnalyzing(true);
              setAnalysisResult(null);
              GeminiService.analyzeSequence(seq)
                 .then(setAnalysisResult)
                 .catch(console.error)
                 .finally(() => setIsAnalyzing(false));
           }
        }
     };
     window.addEventListener('aether-voice-command', handleVoice as any);
     return () => window.removeEventListener('aether-voice-command', handleVoice as any);
  }, []);

  return (
     <div className="h-full grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-in overflow-y-auto">
        
        {/* LEFT COLUMN: Input & Basic Metrics */}
        <div className="flex flex-col gap-4">
           {/* Input Panel */}
           <div className="sci-panel rounded-lg p-6 flex flex-col h-auto min-h-[300px]">
              <div className="flex justify-between items-center mb-2">
                 <PanelHeader icon={<Beaker className="w-4 h-4" />} title="Sequence Input" />
                 <div className="flex gap-2">
                    <button onClick={handlePaste} className="p-1.5 rounded hover:bg-science-900 text-science-400 hover:text-white transition-colors" title="Paste from Clipboard">
                       <Clipboard className="w-4 h-4" />
                    </button>
                    <button onClick={handleClear} className="p-1.5 rounded hover:bg-red-900/30 text-slate-500 hover:text-red-400 transition-colors" title="Clear Sequence">
                       <Trash2 className="w-4 h-4" />
                    </button>
                 </div>
              </div>
              
              <textarea 
                 value={sequence}
                 onChange={(e) => setSequence(e.target.value)}
                 placeholder="Paste FASTA sequence here (e.g. MVLSPADKTNVKAA...)"
                 className="flex-1 mt-2 bg-science-950 border border-science-800 rounded p-4 font-mono text-xs text-green-400 focus:border-green-500/50 outline-none resize-none leading-relaxed placeholder:text-slate-700 min-h-[150px]"
              />
              
              <div className="grid grid-cols-2 gap-3 mt-4">
                 <button 
                    onClick={loadDemo}
                    disabled={isAnalyzing}
                    className="bg-science-900 hover:bg-science-800 text-slate-400 py-3 rounded border border-science-800 font-mono text-xs uppercase transition-colors flex items-center justify-center gap-2"
                 >
                    <PlayCircle className="w-4 h-4" /> Load Demo
                 </button>
                 <button 
                    onClick={handleAnalyze}
                    disabled={isAnalyzing || !sequence}
                    className="bg-science-800 hover:bg-science-700 text-white py-3 rounded border border-science-700 font-display font-bold uppercase tracking-wide transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                 >
                    {isAnalyzing ? <Activity className="w-4 h-4 animate-spin" /> : <Microscope className="w-4 h-4" />} 
                    {isAnalyzing ? "Processing..." : "Execute"}
                 </button>
              </div>
           </div>

           {/* Metrics Grid */}
           <div className="grid grid-cols-2 gap-4">
               {analysisResult ? (
                  <>
                     <MetricBox label="Mol. Weight" value={analysisResult.molecularWeight} />
                     <MetricBox label="Isoelectric Pt" value={analysisResult.isoelectricPoint} />
                     <div className="col-span-2 sci-panel rounded-lg p-4 flex flex-col justify-center">
                        <div className="flex justify-between items-end mb-2">
                           <span className="text-xs font-mono text-science-400 uppercase">Stability Index</span>
                           <span className="text-2xl font-display font-bold text-white">{analysisResult.stabilityIndex}/100</span>
                        </div>
                        <div className="w-full h-3 bg-science-950 rounded-full overflow-hidden border border-science-800 relative">
                           <div 
                              className="h-full bg-gradient-to-r from-red-500 via-yellow-500 to-green-500 transition-all duration-1000"
                              style={{ width: `${analysisResult.stabilityIndex}%` }}
                           ></div>
                           {/* Marker */}
                           <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_10px_white]" style={{ left: `${analysisResult.stabilityIndex}%` }}></div>
                        </div>
                     </div>
                     <div className="col-span-2 flex gap-2">
                        <button 
                           onClick={handleDownload}
                           className="flex-1 bg-science-900 hover:bg-science-800 text-science-400 border border-science-800 hover:border-science-500 py-3 rounded-lg font-mono text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 group"
                        >
                           <Download className="w-4 h-4 group-hover:text-white" /> 
                           <span className="group-hover:text-white">Download</span>
                        </button>
                        <button 
                           onClick={handleSaveToLocal}
                           className="flex-1 bg-science-900 hover:bg-science-800 text-science-400 border border-science-800 hover:border-science-500 py-3 rounded-lg font-mono text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 group"
                        >
                           {saveStatus === 'saved' ? <Check className="w-4 h-4 text-green-500" /> : <Save className="w-4 h-4 group-hover:text-white" />}
                           <span className={saveStatus === 'saved' ? 'text-green-500' : 'group-hover:text-white'}>
                              {saveStatus === 'saved' ? 'Saved' : 'Save Local'}
                           </span>
                        </button>
                     </div>
                  </>
               ) : (
                  <div className="col-span-2 sci-panel rounded-lg flex items-center justify-center text-slate-700 font-mono text-xs p-8 border-dashed border-2 border-science-800/50">
                     AWAITING METRICS
                  </div>
               )}
           </div>
        </div>

        {/* RIGHT COLUMN: Advanced Visualization */}
        <div className="sci-panel rounded-lg p-6 relative flex flex-col h-full min-h-[600px]">
           <PanelHeader icon={<Layers className="w-4 h-4" />} title="Structural Intelligence" />
           
           {!analysisResult ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 font-mono text-xs opacity-50 gap-4">
                 <Dna className="w-12 h-12 stroke-1 animate-pulse" />
                 <span>AWAITING SEQUENCE DATA</span>
              </div>
           ) : (
              <div className="mt-4 space-y-6 overflow-y-auto max-h-[calc(100%-3rem)] sci-scroll pr-2 pb-10">
                 
                 {/* 1. LOCALIZATION INTELLIGENCE (NEW) */}
                 {analysisResult.subcellularLocalization && (
                     <div className="p-6 bg-gradient-to-br from-science-950 to-science-900/50 border border-science-800 rounded-xl">
                        <div className="flex items-center gap-2 mb-4">
                           <MapPin className="w-4 h-4 text-science-accent" />
                           <label className="text-[10px] font-mono text-science-400 uppercase">Subcellular Localization</label>
                        </div>
                        <CellLocalizationViz 
                           location={analysisResult.subcellularLocalization.location} 
                           confidence={analysisResult.subcellularLocalization.confidence} 
                        />
                        {Array.isArray(analysisResult.subcellularLocalization.signals) && analysisResult.subcellularLocalization.signals.length > 0 && (
                           <div className="mt-4 flex gap-2 flex-wrap">
                              {analysisResult.subcellularLocalization.signals.map((sig, i) => (
                                 <div key={i} className="text-[9px] font-mono px-2 py-1 rounded bg-science-900 border border-science-700 text-slate-300">
                                    DETECTED: {sig}
                                 </div>
                              ))}
                           </div>
                        )}
                     </div>
                 )}

                 {/* 2. HEATMAP (2D CONTACT MAP) */}
                 <div className="p-4 bg-science-950/50 border border-science-800 rounded-xl shadow-lg relative">
                     <ContactMap sequence={sequence} structureMap={analysisResult.secondaryStructureMap} />
                 </div>

                 {/* 3. COMPOSITION RINGS */}
                 {analysisResult.structurePropensity && (
                    <div className="p-6 bg-science-950/50 border border-science-800 rounded-xl relative overflow-hidden">
                       <div className="absolute top-0 right-0 p-2 opacity-20"><Activity className="w-16 h-16 text-science-500" /></div>
                       <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
                          <CompositionRings 
                             helix={analysisResult.structurePropensity.alphaHelix} 
                             sheet={analysisResult.structurePropensity.betaSheet} 
                             coil={analysisResult.structurePropensity.coil} 
                          />
                          <div className="flex flex-col gap-3 w-full sm:w-auto min-w-[140px]">
                             <MetricLegend label="Alpha Helix" percent={analysisResult.structurePropensity.alphaHelix} color="bg-purple-500" />
                             <MetricLegend label="Beta Sheet" percent={analysisResult.structurePropensity.betaSheet} color="bg-cyan-500" />
                             <MetricLegend label="Random Coil" percent={analysisResult.structurePropensity.coil} color="bg-slate-500" />
                          </div>
                       </div>
                    </div>
                 )}

                 {/* 4. PROPENSITY STRIP (1D) */}
                 <div className="p-4 bg-science-950/50 border border-science-800 rounded-xl">
                    <StructurePropensityStrip sequence={sequence} />
                 </div>

                 {/* 5. TEXT ANALYSIS */}
                 <div className="grid grid-cols-1 gap-4">
                    <div className="p-4 bg-science-950/50 border border-science-800 rounded-xl">
                       <div className="flex items-center gap-2 mb-2">
                          <Zap className="w-3 h-3 text-yellow-500" />
                          <label className="text-[10px] font-mono text-science-400 uppercase">Predicted Function</label>
                       </div>
                       <p className="text-sm text-slate-300 leading-relaxed font-light">{analysisResult.predictedFunction}</p>
                    </div>

                     {/* CLINICAL SIGNIFICANCE (NEW) */}
                    {Array.isArray(analysisResult.clinicalSignificance) && analysisResult.clinicalSignificance.length > 0 && (
                       <div className="p-4 bg-red-950/20 border border-red-500/20 rounded-xl">
                          <div className="flex items-center gap-2 mb-4 border-b border-red-500/20 pb-2">
                             <ShieldAlert className="w-3 h-3 text-red-500" />
                             <label className="text-[10px] font-mono text-red-400 uppercase">Physiological Impact</label>
                          </div>
                          <div className="space-y-3">
                           {analysisResult.clinicalSignificance.map((trait, i) => (
                              <div key={i} className="flex items-start gap-3 group">
                                 <ChevronRight className="w-3 h-3 text-red-500 mt-1 shrink-0 group-hover:text-red-400 transition-colors" />
                                 <span className="text-sm text-slate-300 font-light leading-relaxed">{trait}</span>
                              </div>
                           ))}
                          </div>
                       </div>
                    )}

                    <div className="p-4 bg-science-950/50 border border-science-800 rounded-xl">
                       <div className="flex items-center gap-2 mb-4">
                          <Activity className="w-3 h-3 text-science-accent" />
                          <label className="text-[10px] font-mono text-science-400 uppercase">Folding Analysis</label>
                       </div>
                       <div className="space-y-3">
                        {Array.isArray(analysisResult.foldingTendencies) && analysisResult.foldingTendencies.map((trait, i) => (
                           <div key={i} className="flex items-start gap-3 group">
                              <ChevronRight className="w-3 h-3 text-science-500 mt-1 shrink-0 group-hover:text-science-accent transition-colors" />
                              <span className="text-sm text-slate-300 font-light leading-relaxed">{trait}</span>
                           </div>
                        ))}
                       </div>
                    </div>
                 </div>

              </div>
           )}
        </div>
     </div>
  );
};
export default AnalyticsView;
