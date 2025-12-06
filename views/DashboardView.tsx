import React, { useState, useRef, useEffect } from 'react';
import { Database, Search, ArrowRight, Beaker, HeartPulse, Globe, Loader2, ImagePlus, X, ScanEye, FileText, Sparkles, Orbit, UploadCloud, AlertTriangle } from 'lucide-react';
import { ImpactCard } from '../components/Shared';
import * as GeminiService from '../services/gemini';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Specialized Card for the Vision Feature
const ScanCard: React.FC<{ onClick: () => void }> = ({ onClick }) => (
   <button onClick={onClick} className="sci-panel p-6 rounded-xl border-science-800/50 hover:border-science-accent/50 hover:bg-science-900/50 transition-all group h-full flex flex-col text-left relative overflow-hidden">
      <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
         <ScanEye className="w-24 h-24 text-science-accent" />
      </div>
      <div className="mb-4 p-3 bg-science-950 rounded-lg inline-block border border-science-800 group-hover:border-science-accent transition-colors self-start z-10">
         <ImagePlus className="w-6 h-6 text-science-accent" />
      </div>
      <h3 className="font-display font-bold text-lg text-white mb-2 z-10 flex items-center gap-2">
         Visual Analysis
      </h3>
      <p className="text-sm text-slate-400 leading-relaxed flex-1 z-10">
         Upload molecular diagrams, microscopy, or lab notes. Gemini 3 Pro reasoning engine extracts structural properties.
      </p>
   </button>
);

const DashboardView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<{ text: string; sources: any[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Vision State
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to result when it appears
  useEffect(() => {
     if (searchResult && resultRef.current) {
        resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
     }
  }, [searchResult]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!searchQuery && !selectedImage) return;
    
    setIsSearching(true);
    setSearchResult(null);
    setError(null);
    
    try {
      if (selectedImage) {
         // Multimodal Vision Search
         // Extract MIME type from Data URL
         const mimeType = selectedImage.substring(5, selectedImage.indexOf(';'));
         const text = await GeminiService.analyzeLabImage(
            selectedImage.split(',')[1], 
            mimeType,
            searchQuery || "Analyze this scientific image in detail. Identify structures, equations, and biological context."
         );
         setSearchResult({ text, sources: [] });
      } else {
         // Standard Text Search
         const res = await GeminiService.searchProteinInfo(searchQuery);
         setSearchResult(res);
      }
    } catch(e: any) { 
       console.error(e); 
       setError(e.message || "Analysis failed due to a network or model error.");
    } finally { setIsSearching(false); }
  };

  const processFile = (file: File) => {
    if (file && file.type.startsWith('image/')) {
       const reader = new FileReader();
       reader.onloadend = () => {
         setSelectedImage(reader.result as string);
       };
       reader.readAsDataURL(file);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
     e.preventDefault();
     setIsDragging(false);
     const file = e.dataTransfer.files?.[0];
     if (file) processFile(file);
  };

  const triggerFileUpload = () => fileInputRef.current?.click();
  const clearImage = () => {
     setSelectedImage(null);
     if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
     <div 
        className={`h-full flex flex-col items-center max-w-6xl mx-auto animate-fade-in-up p-8 overflow-y-auto sci-scroll relative transition-colors duration-300 ${isDragging ? 'bg-science-900/30' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
     >
        {/* Drag Overlay */}
        {isDragging && (
           <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm border-2 border-dashed border-science-accent/50 rounded-xl m-4 pointer-events-none">
              <div className="flex flex-col items-center gap-4 animate-bounce">
                 <UploadCloud className="w-16 h-16 text-science-accent" />
                 <h2 className="text-2xl font-display font-bold text-white tracking-widest">DROP TO ANALYZE</h2>
              </div>
           </div>
        )}

        <div className="text-center mb-16 mt-16 relative">
           {/* Glow Effect */}
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-science-500/10 blur-[100px] rounded-full pointer-events-none"></div>
           
           <div className="inline-flex items-center justify-center p-4 bg-science-950 rounded-2xl border border-science-500/20 mb-8 shadow-[0_0_30px_rgba(59,130,246,0.1)] relative z-10">
              <Sparkles className="w-10 h-10 text-science-accent" />
           </div>
           
           <h1 className="text-8xl font-display font-bold text-white mb-6 tracking-widest relative z-10">
             AETHER
           </h1>
           
           <p className="text-slate-300 text-2xl max-w-3xl mx-auto leading-relaxed font-light relative z-10">
             The Universal Biological Intelligence.
           </p>
           
           <div className="mt-8 flex items-center justify-center gap-6 relative z-10">
              <span className="text-science-500 text-xs font-mono uppercase tracking-[0.2em] font-bold border-r border-science-800 pr-6">De Novo Design</span>
              <span className="text-science-500 text-xs font-mono uppercase tracking-[0.2em] font-bold border-r border-science-800 pr-6">Genomic Prediction</span>
              <span className="text-science-500 text-xs font-mono uppercase tracking-[0.2em] font-bold">Molecular Dynamics</span>
           </div>
        </div>

        {/* Search & Multimodal Input */}
        <div className={`w-full max-w-3xl sci-panel p-2 rounded-xl flex flex-col shadow-2xl relative group mb-12 border-science-700/50 transition-all ${selectedImage ? 'border-science-accent/50 shadow-science-accent/10' : ''}`}>
           
           {/* Image Preview Area */}
           {selectedImage && (
              <div className="mx-2 mt-2 mb-2 p-3 bg-science-950 rounded-lg border border-science-800 flex items-center justify-between animate-fade-in">
                 <div className="flex items-center gap-4">
                    <img src={selectedImage} alt="Analysis Target" className="w-16 h-16 object-cover rounded border border-white/20" />
                    <div className="flex flex-col">
                       <span className="text-xs text-science-accent font-bold font-display uppercase tracking-wider flex items-center gap-2">
                          <ScanEye className="w-3 h-3" /> Vision Input Active
                       </span>
                       <span className="text-[10px] text-slate-400 font-mono mt-1">Gemini 3 Pro will analyze this image.</span>
                    </div>
                 </div>
                 <button onClick={clearImage} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-4 h-4 text-slate-400" /></button>
              </div>
           )}

           <div className="flex items-center gap-2 pl-4">
              <Search className="w-5 h-5 text-slate-500" />
              <input 
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
                 placeholder={selectedImage ? "Ask a question about this image (optional)..." : "Query the Aether: PDB, UniProt, Lab Notes..."}
                 className="flex-1 bg-transparent border-none outline-none text-white h-14 font-mono text-sm placeholder:text-slate-600"
                 onKeyDown={(e) => e.key === 'Enter' && handleSearch(e)}
              />
              
              {/* Vision Button */}
              <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
              <button 
                 onClick={triggerFileUpload}
                 className={`p-3 rounded-lg transition-all border border-transparent ${selectedImage ? 'text-science-accent bg-science-900 border-science-800' : 'text-slate-400 hover:text-white hover:bg-science-900'}`}
                 title="Scan Lab Notes / Upload Image"
              >
                 <ImagePlus className="w-5 h-5" />
              </button>

              <button 
                 onClick={handleSearch}
                 disabled={isSearching}
                 className="bg-science-accent text-black rounded-lg w-14 h-14 flex items-center justify-center hover:bg-white transition-colors ml-1 shadow-[0_0_15px_rgba(6,182,212,0.3)] hover:shadow-[0_0_25px_rgba(6,182,212,0.5)]"
              >
                 {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
              </button>
           </div>
        </div>

        {error && (
            <div className="w-full max-w-3xl mb-8 p-4 bg-red-950/50 border border-red-500/30 rounded-lg flex items-center gap-4 animate-fade-in">
               <AlertTriangle className="w-6 h-6 text-red-500" />
               <div className="flex flex-col">
                  <span className="text-xs font-bold text-red-400 uppercase">Analysis Error</span>
                  <span className="text-sm text-red-200">{error}</span>
               </div>
            </div>
        )}

        {searchResult ? (
           <div ref={resultRef} className="w-full sci-panel rounded-xl p-8 border border-science-700 animate-fade-in-up shadow-2xl relative bg-science-900/90 backdrop-blur-xl">
              <button onClick={() => setSearchResult(null)} className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-full text-slate-500 hover:text-white transition-colors">
                 <X className="w-5 h-5" />
              </button>
              <h3 className="font-display text-xl text-science-accent mb-4 border-b border-science-800 pb-2 flex items-center gap-2">
                 <FileText className="w-5 h-5" /> Intelligence Brief
              </h3>
              
              {/* Markdown Content with explicit text styling fallback */}
              <div className="markdown-content prose prose-invert prose-sm max-w-none text-slate-300">
                 <Markdown remarkPlugins={[remarkGfm]}>{searchResult.text}</Markdown>
              </div>
              
              <div className="mt-6 flex gap-2 flex-wrap pt-4 border-t border-science-800">
                 {searchResult.sources.map((s, i) => (
                    <a key={i} href={s.uri} target="_blank" className="bg-science-900 border border-science-800 px-3 py-1.5 rounded text-[10px] text-science-400 hover:text-white hover:border-science-500 transition-colors truncate max-w-[200px] flex items-center gap-2">
                       <Globe className="w-3 h-3" /> {s.title}
                    </a>
                 ))}
              </div>
           </div>
        ) : (
           <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl animate-fade-in">
              {/* Primary Vision Feature Card */}
              <ScanCard onClick={triggerFileUpload} />
              
              <ImpactCard icon={<Orbit className="w-6 h-6 text-pink-400" />} title="Omniscient Simulation" desc="Predict interactions across proteins, DNA, RNA, and ligands with unified physical accuracy." />
              <ImpactCard icon={<HeartPulse className="w-6 h-6 text-emerald-400" />} title="Therapeutic Catalyst" desc="Accelerate drug discovery by predicting binding affinity with industry-leading precision." />
           </div>
        )}
     </div>
  );
};
export default DashboardView;