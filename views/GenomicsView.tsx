import React, { useState, useEffect } from 'react';
import { Dna, ShieldCheck, Loader2, FileText, Activity } from 'lucide-react';
import { PanelHeader } from '../components/Shared';
import ProteinViewer from '../components/ProteinViewer';
import { useLogStream } from '../hooks/useLogStream';
import * as GeminiService from '../services/gemini';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const GENOME_LOG_MESSAGES = [
  "Accessing AlphaGenome Reference Assembly (GRCh38)...",
  "Aligning sequence reads to reference...",
  "Predicting missense pathogenicity (AlphaMissense)...",
  "Scanning non-coding regulatory elements...",
  "Mapping ClinVar phenotypic associations...",
  "Generating variant effect report..."
];

const GenomicsView: React.FC = () => {
  const [genomicQuery, setGenomicQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState('');
  const [structureId, setStructureId] = useState('1BNA'); // Default DNA
  const simLog = useLogStream(isAnalyzing, GENOME_LOG_MESSAGES);

  // Handle Voice Commands
  useEffect(() => {
     const handleVoice = (e: CustomEvent) => {
        if (e.detail.type === 'RUN_GENOMICS') {
           const { query } = e.detail.payload;
           if (query) {
              setGenomicQuery(query);
              runAnalysis(query);
           }
        }
     };
     window.addEventListener('aether-voice-command', handleVoice as any);
     return () => window.removeEventListener('aether-voice-command', handleVoice as any);
  }, []);

  const runAnalysis = async (overrideQuery?: string) => {
     const queryToRun = overrideQuery || genomicQuery;
     if(!queryToRun) return;
     
     setIsAnalyzing(true);
     setResult('');
     try {
       const res = await GeminiService.analyzeGenomicQuery(queryToRun);
       setResult(res.report);
       setStructureId(res.structureId);
     } catch (e) { console.error(e); } finally { setIsAnalyzing(false); }
  };

  return (
    <div className="grid grid-cols-12 gap-4 h-full animate-fade-in overflow-y-auto lg:overflow-hidden">
       <div className="col-span-12 lg:col-span-3 flex flex-col gap-4 min-h-[400px] lg:min-h-0">
          <div className="sci-panel rounded-lg flex-1 flex flex-col overflow-hidden">
             <PanelHeader icon={<Dna className="w-4 h-4 text-emerald-400" />} title="Genomic Query" />
             <div className="p-4 space-y-4 flex-1 overflow-y-auto sci-scroll">
                <div className="space-y-2">
                   <label className="text-xs font-mono text-emerald-400 uppercase">Locus / Gene Symbol</label>
                   <input 
                      value={genomicQuery}
                      onChange={(e) => setGenomicQuery(e.target.value)}
                      placeholder="e.g. BRCA1, rs4680..."
                      className="w-full bg-science-950 border border-emerald-900/50 rounded px-3 py-3 text-sm text-white focus:border-emerald-500 outline-none"
                   />
                </div>
                <div className="p-4 bg-emerald-900/10 border border-emerald-500/20 rounded-lg">
                   <h4 className="text-[10px] font-bold text-emerald-400 uppercase mb-2 flex items-center gap-2"><ShieldCheck className="w-3 h-3" /> AlphaMissense Active</h4>
                   <p className="text-[10px] text-slate-400 leading-relaxed">
                      Simulating AlphaMissense prediction engine to categorize missense variants based on evolutionary constraints.
                   </p>
                </div>
             </div>
             <div className="p-4 border-t border-science-800 bg-science-900/50">
                <button onClick={() => runAnalysis()} disabled={isAnalyzing || !genomicQuery} className="w-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 py-3 rounded uppercase font-display font-bold tracking-widest transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                   {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Dna className="w-4 h-4" />}
                   <span>Analyze Variant</span>
                </button>
             </div>
          </div>
       </div>
       
       <div className="col-span-12 lg:col-span-6 flex flex-col gap-4 min-h-[500px] lg:min-h-0">
         <div className="flex-1 sci-panel rounded-lg relative overflow-hidden border-emerald-900/30 shadow-2xl">
            <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start z-10 bg-gradient-to-b from-science-950/80 to-transparent pointer-events-none">
               <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isAnalyzing ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-700'}`}></div>
                  <span className="text-xs font-mono text-slate-400">GENOME_VIEWPORT ({structureId})</span>
               </div>
            </div>
            <div className="w-full h-full bg-black">
               <ProteinViewer pdbId={structureId} /> 
            </div>
            <div className="absolute bottom-6 left-6 right-6">
               <div className="flex gap-1 items-end h-8">
                  {[...Array(40)].map((_, i) => (
                     <div key={i} className={`flex-1 rounded-sm ${Math.random() > 0.8 ? 'bg-emerald-500 h-full animate-pulse' : 'bg-slate-800 h-2'}`}></div>
                  ))}
               </div>
            </div>
         </div>
       </div>

       <div className="col-span-12 lg:col-span-3 flex flex-col gap-4 min-h-[400px] lg:min-h-0">
          <div className="flex-1 sci-panel rounded-lg flex flex-col overflow-hidden">
             <PanelHeader icon={<FileText className="w-4 h-4 text-emerald-400" />} title="Genomic Intelligence" />
             <div className="p-6 overflow-y-auto sci-scroll flex-1 bg-science-950/50">
                {!result ? <div className="h-full flex flex-col items-center justify-center text-slate-600 font-mono text-xs gap-3"><Dna className="w-8 h-8 opacity-20" /><span>AWAITING SEQUENCING DATA</span></div> : 
                   <div className="markdown-content prose prose-invert prose-sm max-w-none">
                     <Markdown remarkPlugins={[remarkGfm]}>{result}</Markdown>
                  </div>
                }
             </div>
          </div>
          <div className="h-1/3 sci-panel rounded-lg p-4 flex flex-col gap-4">
             <PanelHeader icon={<Activity className="w-4 h-4 text-emerald-400" />} title="Variant Logs" />
             <div className="flex-1 bg-black p-4 font-mono text-[10px] leading-relaxed overflow-y-auto sci-scroll flex flex-col-reverse">
               {simLog.map((log, i) => <div key={i} className="mb-1 border-l-2 border-emerald-800 pl-2 text-emerald-400/80">{log}</div>)}
            </div>
          </div>
       </div>
    </div>
  );
};
export default GenomicsView;
