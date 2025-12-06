import React from 'react';
import { Database, Cpu, Dna, Wind, X, BookOpen, Microscope, ScanEye } from 'lucide-react';

const SystemGuide: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="absolute inset-0 z-[60] bg-science-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
    <div className="bg-science-900 border border-science-700 rounded-2xl w-full max-w-5xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl relative">
       {/* Header */}
       <div className="p-6 border-b border-science-800 flex justify-between items-center bg-science-950/50 shrink-0">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-xl bg-science-500/10 border border-science-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.15)]">
                <BookOpen className="w-6 h-6 text-science-accent" />
             </div>
             <div>
                <h2 className="text-2xl font-display font-bold text-white tracking-widest">AETHER PROTOCOLS</h2>
                <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <p className="text-xs font-mono text-science-400 uppercase">System Status: Nominal</p>
                </div>
             </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors group">
            <X className="w-6 h-6 text-slate-500 group-hover:text-white" />
          </button>
       </div>
       
       {/* Content Grid */}
       <div className="p-8 overflow-y-auto sci-scroll grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <GuideModule 
             icon={<Database className="w-5 h-5" />} 
             title="01 / MISSION CONTROL" 
             desc="Central command for biological intelligence. Query global databases (PDB, UniProt) or use Vision Analysis to interpret lab notes and diagrams."
             action="Try: 'Analyze Cas9 structure' or Upload an image."
          />
          <GuideModule 
             icon={<Cpu className="w-5 h-5" />} 
             title="02 / ENGINEERING CORE" 
             desc="AlphaFold-powered de novo protein design. Hallucinate new molecular structures to solve specific biological problems."
             action="Directive: 'Design a plastic-degrading enzyme.'"
          />
          <GuideModule 
             icon={<Dna className="w-5 h-5" />} 
             title="03 / GENOMIC PREDICTION" 
             desc="AlphaGenome integration for variant analysis. Predict pathogenicity of missense mutations and evolutionary conservation."
             action="Directive: 'Analyze BRCA1 variants.'"
          />
          <GuideModule 
             icon={<Wind className="w-5 h-5" />} 
             title="04 / MOLECULAR DYNAMICS" 
             desc="Physics-based simulation engine. Test structural stability under varying thermodynamic conditions (Temp, Pressure)."
             action="Directive: 'Run MD on 1CRN.'"
          />
          <GuideModule 
             icon={<Microscope className="w-5 h-5" />} 
             title="05 / STRUCTURAL ANALYTICS" 
             desc="Deep learning characterization. Predict subcellular localization, physiological impact, and folding propensities."
             action="Directive: Paste FASTA sequence."
          />
          <GuideModule 
             icon={<ScanEye className="w-5 h-5" />} 
             title="06 / VISUAL REASONING" 
             desc="Multimodal visual cortex. Capable of understanding complex molecular diagrams, microscopy, and handwritten formulas."
             action="Upload via Mission Control."
          />
       </div>

       {/* Footer */}
       <div className="p-6 border-t border-science-800 bg-science-950/50 flex justify-between items-center shrink-0">
          <span className="text-[10px] font-mono text-slate-500 uppercase">
             Aether Intelligence v3.1.0 // Powered by Gemini 3 Pro
          </span>
          <button onClick={onClose} className="px-8 py-3 bg-science-accent hover:bg-white text-science-950 font-bold font-display uppercase tracking-widest rounded transition-all shadow-[0_0_20px_rgba(6,182,212,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)]">
             Initialize Interface
          </button>
       </div>
    </div>
  </div>
);

const GuideModule = ({ icon, title, desc, action }: any) => (
   <div className="p-6 rounded-xl bg-science-950/40 border border-science-800 hover:border-science-500 hover:bg-science-900 transition-all group hover:-translate-y-1 duration-300">
      <div className="flex items-center gap-3 mb-4 text-science-400 group-hover:text-science-accent transition-colors">
         <div className="p-2 rounded bg-science-900 border border-science-800 group-hover:border-science-500/50">
            {icon}
         </div>
         <span className="font-display font-bold tracking-wide">{title}</span>
      </div>
      <p className="text-slate-400 text-xs leading-relaxed mb-6 h-16">{desc}</p>
      <div className="bg-black/40 rounded p-3 border border-white/5 text-[10px] font-mono text-science-300 flex items-start gap-2">
         <span className="text-science-600 uppercase font-bold shrink-0">CMD:</span>
         {action}
      </div>
   </div>
);

export default SystemGuide;