
import React, { useState, useRef, useEffect } from 'react';
import { Database, Search, ArrowRight, Beaker, HeartPulse, Globe, Loader2, ImagePlus, X, ScanEye, FileText, Sparkles, Orbit, UploadCloud, AlertTriangle, Mic, MicOff, Palette, Download, LayoutTemplate, Copy } from 'lucide-react';
import { ImpactCard } from '../components/Shared';
import * as GeminiService from '../services/gemini';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AspectRatio } from '../types';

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

// Specialized Card for Generative Feature
const GenCard: React.FC<{ onClick: () => void }> = ({ onClick }) => (
   <button onClick={onClick} className="sci-panel p-6 rounded-xl border-science-800/50 hover:border-purple-500/50 hover:bg-science-900/50 transition-all group h-full flex flex-col text-left relative overflow-hidden">
      <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
         <Palette className="w-24 h-24 text-purple-500" />
      </div>
      <div className="mb-4 p-3 bg-science-950 rounded-lg inline-block border border-science-800 group-hover:border-purple-500 transition-colors self-start z-10">
         <Sparkles className="w-6 h-6 text-purple-500" />
      </div>
      <h3 className="font-display font-bold text-lg text-white mb-2 z-10 flex items-center gap-2">
         Generative Studio
      </h3>
      <p className="text-sm text-slate-400 leading-relaxed flex-1 z-10">
         Create hyper-realistic 3D molecular renders using Gemini 3 Pro Image. Select aspect ratios for presentations.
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

  // Audio State
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Gen Studio State
  const [showGenStudio, setShowGenStudio] = useState(false);
  const [genPrompt, setGenPrompt] = useState('');
  const [genAspectRatio, setGenAspectRatio] = useState<AspectRatio>('1:1');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Auto-scroll to result when it appears
  useEffect(() => {
     if (searchResult && resultRef.current) {
        resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
     }
  }, [searchResult]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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

  // --- AUDIO LOGIC ---
  const toggleRecording = async () => {
     if (isRecording) {
        mediaRecorderRef.current?.stop();
        setIsRecording(false);
     } else {
        try {
           const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
           const mediaRecorder = new MediaRecorder(stream);
           mediaRecorderRef.current = mediaRecorder;
           audioChunksRef.current = [];

           mediaRecorder.ondataavailable = (event) => {
              if (event.data.size > 0) {
                 audioChunksRef.current.push(event.data);
              }
           };

           mediaRecorder.onstop = async () => {
              const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' }); // Use webm for browser compatibility
              const reader = new FileReader();
              reader.readAsDataURL(audioBlob);
              reader.onloadend = async () => {
                 const base64Audio = (reader.result as string).split(',')[1];
                 const mimeType = 'audio/webm';
                 
                 setIsSearching(true);
                 try {
                     const transcript = await GeminiService.transcribeAudio(base64Audio, mimeType);
                     setSearchQuery(prev => prev + (prev ? ' ' : '') + transcript);
                 } catch (err) {
                     console.error(err);
                     setError("Failed to transcribe audio.");
                 } finally {
                     setIsSearching(false);
                 }
              };
              stream.getTracks().forEach(track => track.stop());
           };

           mediaRecorder.start();
           setIsRecording(true);
        } catch (err) {
           console.error("Mic Error:", err);
           setError("Could not access microphone.");
        }
     }
  };

  // --- GENERATIVE STUDIO LOGIC ---
  const handleGenerateImage = async () => {
     if (!genPrompt) return;
     setIsGenerating(true);
     setError(null);
     setGeneratedImage(null);
     try {
        const result = await GeminiService.generateProteinVisualization(genPrompt, genAspectRatio);
        setGeneratedImage(result);
     } catch(e: any) {
        setError(e.message || "Image generation failed.");
     } finally {
        setIsGenerating(false);
     }
  };

  const downloadGeneratedImage = () => {
     if (generatedImage) {
        const a = document.createElement('a');
        a.href = generatedImage;
        a.download = `aether-render-${Date.now()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
     }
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

        {/* --- GEN STUDIO MODAL --- */}
        {showGenStudio && (
            <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-8 animate-fade-in">
               <div className="w-full max-w-5xl bg-science-950 border border-purple-500/30 rounded-2xl flex flex-col overflow-hidden shadow-[0_0_50px_rgba(168,85,247,0.1)] h-[85vh]">
                  <div className="p-4 border-b border-purple-900/50 flex justify-between items-center bg-purple-900/10">
                     <div className="flex items-center gap-3">
                        <Sparkles className="w-5 h-5 text-purple-400" />
                        <h2 className="font-display font-bold text-white tracking-widest text-lg">GENERATIVE STUDIO</h2>
                     </div>
                     <button onClick={() => setShowGenStudio(false)} className="text-slate-500 hover:text-white"><X className="w-6 h-6" /></button>
                  </div>
                  
                  <div className="flex-1 flex overflow-hidden flex-col lg:flex-row">
                     {/* Controls */}
                     <div className="w-full lg:w-1/3 p-6 border-r border-science-800 flex flex-col gap-6 bg-science-900/30 overflow-y-auto">
                        <div className="space-y-2">
                           <label className="text-xs font-mono text-purple-300 uppercase">Prompt</label>
                           <textarea 
                              value={genPrompt}
                              onChange={(e) => setGenPrompt(e.target.value)}
                              placeholder="Describe the protein or molecular scene..."
                              className="w-full h-32 bg-black border border-science-800 rounded p-3 text-sm text-white focus:border-purple-500 outline-none resize-none placeholder:text-slate-600"
                           />
                        </div>
                        <div className="space-y-3">
                           <label className="text-xs font-mono text-purple-300 uppercase flex items-center gap-2">
                              <LayoutTemplate className="w-3 h-3" /> Aspect Ratio
                           </label>
                           <div className="grid grid-cols-4 gap-2">
                              {(['1:1', '4:3', '3:4', '16:9', '9:16', '2:3', '3:2', '21:9'] as AspectRatio[]).map((ratio) => (
                                 <button 
                                    key={ratio}
                                    onClick={() => setGenAspectRatio(ratio)}
                                    className={`py-2 px-1 text-[10px] font-mono border rounded transition-all ${genAspectRatio === ratio ? 'bg-purple-500 text-white border-purple-400' : 'bg-science-950 border-science-800 text-slate-500 hover:border-purple-500/50'}`}
                                 >
                                    {ratio}
                                 </button>
                              ))}
                           </div>
                        </div>
                        <button 
                           onClick={handleGenerateImage}
                           disabled={isGenerating || !genPrompt}
                           className="mt-auto w-full py-4 bg-purple-600 hover:bg-purple-500 text-white font-bold font-display uppercase tracking-widest rounded transition-all shadow-lg shadow-purple-900/20 disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                           {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 fill-current" />}
                           Generate
                        </button>
                     </div>

                     {/* Preview */}
                     <div className="flex-1 bg-black flex items-center justify-center relative p-8">
                        {generatedImage ? (
                           <div className="relative group max-w-full max-h-full flex items-center justify-center">
                              <img src={generatedImage} alt="Generated Render" className="max-w-full max-h-full rounded-lg shadow-2xl border border-white/10" />
                              <button 
                                 onClick={downloadGeneratedImage}
                                 className="absolute bottom-4 right-4 bg-black/80 text-white p-3 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-purple-600"
                              >
                                 <Download className="w-5 h-5" />
                              </button>
                           </div>
                        ) : (
                           <div className="text-center text-slate-600 flex flex-col items-center gap-4 opacity-50">
                              <div className="w-24 h-24 rounded-full border border-dashed border-slate-700 flex items-center justify-center">
                                 <Palette className="w-8 h-8 opacity-20" />
                              </div>
                              <span className="font-mono text-xs">Configure parameters to begin</span>
                           </div>
                        )}
                        {isGenerating && (
                           <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-10">
                              <div className="flex flex-col items-center gap-3">
                                 <Loader2 className="w-10 h-10 text-purple-500 animate-spin" />
                                 <span className="text-purple-400 font-mono text-xs animate-pulse tracking-widest">GEMINI 3 PRO GENERATING...</span>
                              </div>
                           </div>
                        )}
                     </div>
                  </div>
               </div>
            </div>
        )}

        <div className="text-center mb-16 mt-16 relative">
           {/* AlphaFold 3 Style Gradient Glow */}
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-r from-cyan-500/20 via-purple-500/20 to-blue-600/20 blur-[100px] rounded-full pointer-events-none"></div>
           
           <div className="inline-flex items-center justify-center p-4 bg-black/40 backdrop-blur-lg rounded-2xl border border-white/10 mb-8 shadow-2xl relative z-10 group cursor-pointer hover:border-science-accent/50 transition-colors">
              <Sparkles className="w-10 h-10 text-science-accent group-hover:animate-pulse" />
           </div>
           
           <h1 className="text-8xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-white via-blue-200 to-science-accent mb-6 tracking-widest relative z-10 drop-shadow-2xl">
             AETHER
           </h1>
           
           <div className="flex items-center justify-center gap-3 mb-6 relative z-10">
             <span className="bg-gradient-to-r from-blue-900/50 to-purple-900/50 border border-white/10 px-4 py-1.5 rounded-full text-xs font-mono text-blue-200 shadow-lg backdrop-blur-md flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-science-accent animate-pulse"></span>
                Powered by AlphaFold 3 Logic
             </span>
           </div>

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
              
              {/* Mic Button */}
              <button 
                 onClick={toggleRecording}
                 className={`p-2 rounded-full transition-all ${isRecording ? 'bg-red-500/20 text-red-500 animate-pulse' : 'text-slate-400 hover:text-white'}`}
                 title="Transcribe Audio"
              >
                 {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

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
                 onClick={() => handleSearch()}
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
                  <span className="text-xs font-bold text-red-400 uppercase">System Error</span>
                  <span className="text-sm text-red-200">{error}</span>
               </div>
            </div>
        )}

        {searchResult ? (
           <div ref={resultRef} className="w-full sci-panel rounded-xl p-8 border border-science-700 animate-fade-in-up shadow-2xl relative bg-science-900/90 backdrop-blur-xl mb-12">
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
              
              {/* New Generative Feature Card */}
              <GenCard onClick={() => setShowGenStudio(true)} />
              
              <ImpactCard icon={<Orbit className="w-6 h-6 text-emerald-400" />} title="Omniscient Simulation" desc="Predict interactions across proteins, DNA, RNA, and ligands with unified physical accuracy." />
           </div>
        )}
     </div>
  );
};
export default DashboardView;
