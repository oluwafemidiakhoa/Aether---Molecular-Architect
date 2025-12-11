
import React, { useEffect, useState, useRef } from 'react';
import { Database, Cpu, Dna, Wind, X, BookOpen, Microscope, ScanEye, Sparkles, BrainCircuit, Mic, Palette, Activity, ChevronRight, Play, FolderTree, Layers, FileCode } from 'lucide-react';
import { ViewMode } from '../types';

interface SystemGuideProps {
   onClose: () => void;
   onNavigate?: (mode: ViewMode) => void;
}

const SystemGuide: React.FC<SystemGuideProps> = ({ onClose, onNavigate }) => {
  const [activeItem, setActiveItem] = useState<number | null>(null);
  const [showArch, setShowArch] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Background Neural Animation
  useEffect(() => {
     const canvas = canvasRef.current;
     if (!canvas) return;
     const ctx = canvas.getContext('2d');
     if (!ctx) return;

     let w = canvas.width = canvas.parentElement?.clientWidth || 0;
     let h = canvas.height = canvas.parentElement?.clientHeight || 0;
     
     const particles: {x: number, y: number, vx: number, vy: number, s: number}[] = [];
     for(let i=0; i<60; i++) {
        particles.push({
           x: Math.random() * w,
           y: Math.random() * h,
           vx: (Math.random() - 0.5) * 0.5,
           vy: (Math.random() - 0.5) * 0.5,
           s: Math.random() * 2 + 1
        });
     }

     let frame = 0;
     const animate = () => {
        ctx.clearRect(0, 0, w, h);
        
        ctx.fillStyle = '#4285F4';
        ctx.strokeStyle = 'rgba(66, 133, 244, 0.1)';
        
        particles.forEach((p, i) => {
           p.x += p.vx;
           p.y += p.vy;
           if (p.x < 0 || p.x > w) p.vx *= -1;
           if (p.y < 0 || p.y > h) p.vy *= -1;
           
           ctx.globalAlpha = 0.2;
           ctx.beginPath();
           ctx.arc(p.x, p.y, p.s, 0, Math.PI*2);
           ctx.fill();

           // Connect
           particles.forEach((p2, j) => {
              if (j > i) {
                 const dx = p.x - p2.x;
                 const dy = p.y - p2.y;
                 const dist = Math.sqrt(dx*dx + dy*dy);
                 if (dist < 100) {
                    ctx.lineWidth = 1 - (dist/100);
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                 }
              }
           });
        });
        
        frame = requestAnimationFrame(animate);
     };
     animate();

     return () => cancelAnimationFrame(frame);
  }, []);

  const handleNav = (mode: ViewMode) => {
     if (onNavigate) onNavigate(mode);
  };

  if (showArch) {
     return (
        <div className="absolute inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-8 animate-fade-in">
           <div className="w-full max-w-5xl h-[80vh] sci-panel border-science-700 rounded-2xl flex flex-col overflow-hidden relative shadow-2xl">
              <div className="p-6 border-b border-science-800 flex justify-between items-center bg-science-950/50">
                 <div className="flex items-center gap-3">
                    <FolderTree className="w-6 h-6 text-science-accent" />
                    <h2 className="text-xl font-display font-bold text-white tracking-widest">SYSTEM ARCHITECTURE</h2>
                 </div>
                 <button onClick={() => setShowArch(false)} className="text-slate-500 hover:text-white flex items-center gap-2 text-xs font-mono uppercase">
                    Return to Manual <X className="w-4 h-4" />
                 </button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 font-mono text-sm grid grid-cols-2 gap-12">
                 
                 {/* File Structure Column */}
                 <div className="space-y-4">
                    <h3 className="text-science-500 text-xs uppercase tracking-widest border-b border-science-800 pb-2 mb-4">Repository Structure</h3>
                    <div className="text-slate-400 space-y-2 text-xs leading-relaxed">
                       <FileItem name="src" type="folder" />
                       <div className="pl-4 space-y-2 border-l border-science-800 ml-1.5">
                          <FileItem name="index.html" type="file" />
                          <FileItem name="index.tsx" type="file" />
                          <FileItem name="App.tsx" type="file" />
                          <FileItem name="types.ts" type="file" />
                          
                          <FileItem name="components" type="folder" />
                          <div className="pl-4 space-y-2 border-l border-science-800 ml-1.5">
                             <FileItem name="ProteinViewer.tsx" type="file" desc="NGL WebGL Engine" />
                             <FileItem name="SystemGuide.tsx" type="file" desc="Documentation Module" />
                             <FileItem name="VoiceOrb.tsx" type="file" desc="Live API Indicator" />
                             <FileItem name="Shared.tsx" type="file" />
                          </div>

                          <FileItem name="views" type="folder" />
                          <div className="pl-4 space-y-2 border-l border-science-800 ml-1.5">
                             <FileItem name="DashboardView.tsx" type="file" desc="Mission Control & Vision" />
                             <FileItem name="AlphaFoldView.tsx" type="file" desc="De Novo Logic" />
                             <FileItem name="GenomicsView.tsx" type="file" desc="AlphaGenome" />
                             <FileItem name="SimulationView.tsx" type="file" desc="MD Engine" />
                             <FileItem name="AnalyticsView.tsx" type="file" desc="Data Profiling" />
                          </div>

                          <FileItem name="services" type="folder" />
                          <div className="pl-4 space-y-2 border-l border-science-800 ml-1.5">
                             <FileItem name="gemini.ts" type="file" desc="AI Model Interface" />
                          </div>
                          
                          <FileItem name="hooks" type="folder" />
                          <div className="pl-4 space-y-2 border-l border-science-800 ml-1.5">
                             <FileItem name="useLiveAgent.ts" type="file" desc="Voice/WebSocket Hook" />
                          </div>
                       </div>
                    </div>
                 </div>

                 {/* Tech Stack & Logic Column */}
                 <div className="space-y-8">
                    <div>
                       <h3 className="text-science-500 text-xs uppercase tracking-widest border-b border-science-800 pb-2 mb-4">Technical Stack</h3>
                       <div className="grid grid-cols-2 gap-4">
                          <TechItem label="Frontend" value="React 19 + TypeScript" />
                          <TechItem label="Styling" value="Tailwind CSS (Scientific Theme)" />
                          <TechItem label="3D Engine" value="NGL.js (WebGL)" />
                          <TechItem label="State" value="React Hooks + Context" />
                       </div>
                    </div>

                    <div>
                       <h3 className="text-science-500 text-xs uppercase tracking-widest border-b border-science-800 pb-2 mb-4">AI Model Pipeline</h3>
                       <div className="space-y-3">
                          <ModelItem name="gemini-3-pro-preview" role="Reasoning Kernel" desc="Complex simulation logic, Vision analysis, Thinking process." />
                          <ModelItem name="gemini-2.5-flash-native-audio-preview" role="Voice Agent" desc="Real-time WebSocket audio streaming & function calling." />
                          <ModelItem name="gemini-2.5-flash" role="Fast Query" desc="Search grounding & quick JSON extraction." />
                          <ModelItem name="gemini-3-pro-image-preview" role="Generative Studio" desc="High-fidelity 3D renders." />
                       </div>
                    </div>

                    <div className="bg-science-900/20 p-4 rounded border border-science-800/50">
                       <h4 className="text-white text-xs font-bold mb-2">AlphaFold 3 Logic Integration</h4>
                       <p className="text-slate-400 text-xs leading-relaxed">
                          The application simulates the AlphaFold 3 pipeline by using Gemini 3 Pro to reason about protein structures. Instead of running local Evoformers (too heavy for browser), it "hallucinates" plausible scientific data structures (PAE matrices, pLDDT scores) based on the input sequence, providing a high-fidelity conceptual interface.
                       </p>
                    </div>
                 </div>

              </div>
           </div>
        </div>
     )
  }

  return (
    <div className="absolute inset-0 z-[100] bg-science-950/90 backdrop-blur-xl flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-science-900/80 border border-science-700/50 rounded-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col shadow-[0_0_100px_rgba(66,133,244,0.1)] relative">
         
         {/* Dynamic Canvas Background */}
         <div className="absolute inset-0 pointer-events-none opacity-50">
            <canvas ref={canvasRef} className="w-full h-full" />
         </div>
         
         {/* Background Static Blurs */}
         <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-science-500/5 rounded-full blur-[100px] pointer-events-none"></div>
         <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-purple-500/5 rounded-full blur-[80px] pointer-events-none"></div>

         {/* Header */}
         <div className="p-8 border-b border-science-800 flex justify-between items-start bg-science-950/50 shrink-0 relative z-10 backdrop-blur-md">
            <div className="flex gap-6">
               <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-science-900 to-science-950 border border-science-700 flex items-center justify-center shadow-2xl group">
                  <div className="absolute inset-0 bg-science-500/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                  <BookOpen className="w-8 h-8 text-science-accent relative z-10" />
               </div>
               <div className="space-y-1">
                  <div className="flex items-center gap-3">
                     <h2 className="text-3xl font-display font-bold text-white tracking-widest">AETHER MANUAL</h2>
                     <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-science-500/20 text-science-400 border border-science-500/30">v3.3.0</span>
                  </div>
                  <p className="text-slate-400 text-sm max-w-lg leading-relaxed font-light">
                     The Universal Biological Intelligence. Powered by Gemini 3 Pro with deep reasoning and multimodal sensor fusion.
                  </p>
               </div>
            </div>
            
            <div className="flex flex-col items-end gap-4">
               <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors group">
                  <X className="w-8 h-8 text-slate-500 group-hover:text-white" />
               </button>
               <div className="flex items-center gap-2 text-[10px] font-mono text-emerald-400 bg-emerald-950/30 px-3 py-1 rounded-full border border-emerald-900">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  SYSTEM ONLINE
               </div>
            </div>
         </div>
         
         {/* Content Grid */}
         <div className="p-8 overflow-y-auto sci-scroll grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
            <GuideModule 
               index={0}
               icon={<Database className="w-6 h-6" />} 
               title="MISSION CONTROL" 
               subtitle="Multimodal Nexus"
               features={['Voice Commands (Flash 2.5)', 'Visual Analysis (Pro Vision)', 'Literature Search']}
               color="text-science-400"
               borderColor="group-hover:border-science-500"
               isActive={activeItem === 0}
               onHover={() => setActiveItem(0)}
               onLeave={() => setActiveItem(null)}
               onClick={() => handleNav(ViewMode.DASHBOARD)}
               actionLabel="Launch Mission"
            />
            
            <GuideModule 
               index={1}
               icon={<BrainCircuit className="w-6 h-6" />} 
               title="ENGINEERING CORE" 
               subtitle="De Novo Design"
               features={['AlphaFold 3 Logic', 'Diffusion Network', 'Protein/DNA/RNA']}
               color="text-pink-400"
               borderColor="group-hover:border-pink-500"
               isActive={activeItem === 1}
               onHover={() => setActiveItem(1)}
               onLeave={() => setActiveItem(null)}
               onClick={() => handleNav(ViewMode.DE_NOVO)}
               actionLabel="Open Architect"
            />

            <GuideModule 
               index={2}
               icon={<Palette className="w-6 h-6" />} 
               title="GENERATIVE STUDIO" 
               subtitle="Molecular Artistry"
               features={['Gemini 3 Pro Image', '8 Aspect Ratios', 'Hyper-realistic Renders']}
               color="text-purple-400"
               borderColor="group-hover:border-purple-500"
               isActive={activeItem === 2}
               onHover={() => setActiveItem(2)}
               onLeave={() => setActiveItem(null)}
               onClick={() => handleNav(ViewMode.DASHBOARD)} 
               actionLabel="Enter Studio"
            />

            <GuideModule 
               index={3}
               icon={<Dna className="w-6 h-6" />} 
               title="GENOMIC PREDICTION" 
               subtitle="AlphaGenome"
               features={['Variant Pathogenicity', 'Evolutionary Conservation', '3D Locus Mapping']}
               color="text-emerald-400"
               borderColor="group-hover:border-emerald-500"
               isActive={activeItem === 3}
               onHover={() => setActiveItem(3)}
               onLeave={() => setActiveItem(null)}
               onClick={() => handleNav(ViewMode.GENOMICS)}
               actionLabel="Analyze Variants"
            />

            <GuideModule 
               index={4}
               icon={<Wind className="w-6 h-6" />} 
               title="MOLECULAR DYNAMICS" 
               subtitle="Physics Engine"
               features={['Amber-99 Forcefield', 'Thermodynamic Simulation', 'Real-time Telemetry']}
               color="text-orange-400"
               borderColor="group-hover:border-orange-500"
               isActive={activeItem === 4}
               onHover={() => setActiveItem(4)}
               onLeave={() => setActiveItem(null)}
               onClick={() => handleNav(ViewMode.SIMULATION)}
               actionLabel="Start Physics"
            />

            <GuideModule 
               index={5}
               icon={<Layers className="w-6 h-6" />} 
               title="SYSTEM ARCHITECTURE" 
               subtitle="Internal Docs"
               features={['Repository Structure', 'Data Flow Diagrams', 'Model Specification']}
               color="text-slate-300"
               borderColor="group-hover:border-slate-500"
               isActive={activeItem === 5}
               onHover={() => setActiveItem(5)}
               onLeave={() => setActiveItem(null)}
               onClick={() => setShowArch(true)}
               actionLabel="View Internals"
            />
         </div>

         {/* Footer */}
         <div className="p-6 border-t border-science-800 bg-science-950/50 flex justify-between items-center shrink-0 relative z-10 backdrop-blur-md">
            <div className="flex items-center gap-6">
                <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                   <Activity className="w-4 h-4" />
                   <span>LATENCY: 12ms</span>
                </div>
                <div className="w-px h-4 bg-science-800"></div>
                <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                   <Cpu className="w-4 h-4" />
                   <span>TPU CLUSTER: ACTIVE</span>
                </div>
            </div>
            
            <button 
              onClick={onClose} 
              className="px-8 py-3 bg-white text-black font-bold font-display uppercase tracking-widest rounded hover:bg-science-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105 active:scale-95 flex items-center gap-2"
            >
               Close Manual <X className="w-4 h-4" />
            </button>
         </div>
      </div>
    </div>
  );
};

const GuideModule = ({ index, icon, title, subtitle, features, color, borderColor, isActive, onHover, onLeave, onClick, actionLabel }: any) => (
   <button 
      onClick={onClick}
      className={`text-left w-full h-full p-6 rounded-xl bg-science-950/40 border transition-all duration-300 group cursor-pointer relative overflow-hidden ${isActive ? `bg-science-900 border-${borderColor.split('-')[2]} shadow-lg shadow-${color.split('-')[1]}-500/10` : 'border-science-800 hover:bg-science-900'}`}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      style={{ animationDelay: `${index * 50}ms` }}
   >
      {/* Hover Gradient */}
      <div className={`absolute inset-0 bg-gradient-to-br from-${color.split('-')[1]}-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`}></div>

      <div className="flex items-start justify-between mb-4 relative z-10">
         <div className={`p-3 rounded-lg bg-science-950 border border-science-800 ${borderColor} transition-colors group-hover:scale-110 duration-300`}>
            <div className={`${color}`}>{icon}</div>
         </div>
         <span className="text-[10px] font-mono text-slate-600 uppercase tracking-widest">0{index + 1}</span>
      </div>
      
      <div className="relative z-10">
         <h3 className="font-display font-bold text-lg text-white tracking-wide mb-1 group-hover:text-white transition-colors flex items-center gap-2">
            {title}
            <ChevronRight className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-all duration-300 -translate-x-2 group-hover:translate-x-0 ${color}`} />
         </h3>
         <span className={`text-xs font-mono ${color} uppercase tracking-wider mb-4 block`}>{subtitle}</span>
         
         <ul className="space-y-2 mt-4 min-h-[80px]">
            {features.map((f: string, i: number) => (
               <li key={i} className="text-sm text-slate-400 flex items-center gap-2">
                  <div className={`w-1 h-1 rounded-full ${isActive ? 'bg-white' : 'bg-slate-600'} transition-colors`}></div>
                  {f}
               </li>
            ))}
         </ul>

         <div className={`mt-4 pt-4 border-t border-white/5 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-all duration-500 transform translate-y-2 group-hover:translate-y-0`}>
            <span className="text-[10px] font-mono uppercase text-slate-400">Status: Ready</span>
            <span className={`text-xs font-bold uppercase ${color} flex items-center gap-1`}>
               {actionLabel} <Play className="w-3 h-3 fill-current" />
            </span>
         </div>
      </div>

      {/* Decorative Line */}
      <div className={`absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-${color.split('-')[1]}-500 to-transparent transition-all duration-500 ${isActive ? 'w-full' : 'w-0'}`}></div>
   </button>
);

const FileItem = ({ name, type, desc }: { name: string, type: 'folder'|'file', desc?: string }) => (
   <div className="flex items-center gap-2 group">
      {type === 'folder' ? <FolderTree className="w-3 h-3 text-science-500" /> : <FileCode className="w-3 h-3 text-slate-500" />}
      <span className={`${type === 'folder' ? 'text-white font-bold' : 'text-slate-300'} group-hover:text-science-400 transition-colors`}>{name}</span>
      {desc && <span className="text-slate-600 opacity-50 text-[10px] border-l border-slate-700 pl-2 ml-2">{desc}</span>}
   </div>
);

const TechItem = ({ label, value }: { label: string, value: string }) => (
   <div className="bg-science-950 p-2 border border-science-800 rounded">
      <div className="text-[10px] text-science-500 uppercase mb-1">{label}</div>
      <div className="text-xs text-white font-mono">{value}</div>
   </div>
);

const ModelItem = ({ name, role, desc }: { name: string, role: string, desc: string }) => (
   <div className="flex gap-4 p-2 hover:bg-science-900/50 rounded transition-colors border border-transparent hover:border-science-800">
      <div className="w-8 h-8 rounded bg-science-950 border border-science-800 flex items-center justify-center shrink-0">
         <Cpu className="w-4 h-4 text-science-500" />
      </div>
      <div>
         <div className="flex items-center gap-2 mb-0.5">
            <span className="text-white text-xs font-bold">{role}</span>
            <span className="text-[9px] font-mono text-science-400 bg-science-950 px-1 rounded">{name}</span>
         </div>
         <p className="text-[10px] text-slate-400 leading-tight">{desc}</p>
      </div>
   </div>
);

export default SystemGuide;
