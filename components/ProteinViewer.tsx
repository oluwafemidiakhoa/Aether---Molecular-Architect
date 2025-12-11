
import React, { useState, useEffect, useRef } from 'react';
import { Loader2, AlertCircle, Plus, Minus, RotateCw, Maximize2, Camera, HelpCircle, X, MousePointer2, Move, Search, Network, Activity } from 'lucide-react';
// @ts-ignore
import * as NGL from 'ngl';

interface ProteinViewerProps {
  pdbId?: string;
  fileContent?: string;
  name?: string;
  isSimulating?: boolean; 
}

const COMMON_LIGANDS: Record<string, string> = {
  'HEM': 'Heme', 'NAG': 'N-Acetylglucosamine', 'ATP': 'Adenosine Triphosphate',
  'ADP': 'Adenosine Diphosphate', 'GTP': 'Guanosine Triphosphate', 'GDP': 'Guanosine Diphosphate',
  'SO4': 'Sulfate', 'PO4': 'Phosphate', 'ZN':  'Zinc', 'MG':  'Magnesium',
  'CA':  'Calcium', 'FE':  'Iron', 'GLC': 'Glucose', 'MAN': 'Mannose',
  'FAD': 'Flavin Adenine Dinucleotide', 'NAD': 'Nicotinamide Adenine Dinucleotide', 'SAM': 'S-Adenosylmethionine'
};

const ProteinViewer: React.FC<ProteinViewerProps> = ({ pdbId, fileContent, name, isSimulating = false }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const componentRef = useRef<any>(null); 
  const showInteractionsRef = useRef(false);
  const hasLigandsRef = useRef(false); // Track ligands in ref for event listener access
  const tooltipRef = useRef<HTMLDivElement>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSpinning, setIsSpinning] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [showInteractions, setShowInteractions] = useState(false);
  const [tooltipContent, setTooltipContent] = useState<{ name: string; formula: string } | null>(null);
  const [hasLigands, setHasLigands] = useState(false);

  // Sync refs for event listeners
  useEffect(() => { showInteractionsRef.current = showInteractions; }, [showInteractions]);
  useEffect(() => { hasLigandsRef.current = hasLigands; }, [hasLigands]);

  // Handle Simulation Visuals
  useEffect(() => {
     const stage = stageRef.current;
     if (!stage) return;
     try {
       if (isSimulating) {
          stage.setSpin(true);
          stage.setParameters({ backgroundColor: "#020408", fogNear: 40, fogFar: 80 });
       } else {
          stage.setSpin(isSpinning);
          stage.setParameters({ backgroundColor: "black", fogNear: 50, fogFar: 100 });
       }
     } catch (e) { console.warn("Sim visual update failed", e); }
  }, [isSimulating, isSpinning]);

  // Initialize NGL
  useEffect(() => {
    if (!containerRef.current) return;
    
    // Ensure container is empty and ready
    containerRef.current.innerHTML = '';
    setError(null);

    let stage: any;
    let frameId: number;

    const initStage = () => {
       try {
         // Using NGL namespace to avoid named export issues with CDN
         // @ts-ignore
         const StageClass = NGL.Stage || NGL.default?.Stage;
         
         if (!StageClass) {
            throw new Error("NGL Library not loaded correctly");
         }

         if (!containerRef.current) return;

         stage = new StageClass(containerRef.current, { 
            backgroundColor: "black",
            tooltip: false,
            sampleLevel: 4 
         });
         stageRef.current = stage;
         
         stage.setParameters({
            cameraType: "perspective",
            fogType: "linear",
            fogNear: 50, 
            fogFar: 100,
            lightIntensity: 1.2,
            ambientIntensity: 0.3
         });
         
         // Resize Observer
         resizeObserverRef.current = new ResizeObserver(() => {
            if (stageRef.current) {
               try { stageRef.current.handleResize(); } catch(e) {}
            }
         });
         resizeObserverRef.current.observe(containerRef.current);

         // Hover Signals
         stage.signals.hovered.add((pickingProxy: any) => {
           try {
             // Only show tooltips when interactions are visualized AND a ligand is present
             if (showInteractionsRef.current && hasLigandsRef.current && pickingProxy && (pickingProxy.atom || pickingProxy.bond)) {
                const atom = pickingProxy.atom || pickingProxy.bond.atom1;
                if (atom) {
                   if (atom.hetero && atom.resname !== 'HOH') {
                       // 1. Ligand Tooltip
                       const residue = atom.residue;
                       const counts: Record<string, number> = {};
                       if (residue && typeof residue.eachAtom === 'function') {
                          residue.eachAtom((a: any) => {
                              const el = a.element;
                              if(el) counts[el] = (counts[el] || 0) + 1;
                          });
                       }
                       
                       let formula = '';
                       Object.keys(counts).sort().forEach(el => {
                           formula += `${el}${counts[el] > 1 ? counts[el] : ''}`;
                       });
    
                       const code = residue?.resname || 'UNK';
                       const resno = residue?.resno || '';
                       const fullName = COMMON_LIGANDS[code];
                       setTooltipContent({ 
                          name: fullName ? `${fullName} (${code} ${resno})` : `${code} ${resno}`, 
                          formula 
                       });
                   } else if (!atom.hetero) {
                       // 2. Protein Residue Tooltip (Interaction Mode)
                       // Shows: Residue Name, Sequence Number, Chain ID
                       const residue = atom.residue;
                       if (residue) {
                           const resName = residue.resname;
                           const resNo = residue.resno;
                           const chainId = residue.chainname || (residue.chain ? residue.chain.name : '');
                           setTooltipContent({
                               name: `${resName} ${resNo}`,
                               formula: `Chain: ${chainId}`
                           });
                       }
                   } else {
                       setTooltipContent(null);
                   }
                } else {
                   setTooltipContent(null);
                }
             } else {
                setTooltipContent(null);
             }
           } catch (e) { }
         });
         
         // Trigger initial load after stage is ready
         loadInitialData();

       } catch (err: any) {
         console.error("NGL Init failed", err);
         setError(`3D Engine Error: ${err.message}`);
       }
    };

    // Use rAF to ensure DOM is painted and has dimensions
    frameId = requestAnimationFrame(initStage);

    return () => {
       cancelAnimationFrame(frameId);
       if (resizeObserverRef.current) resizeObserverRef.current.disconnect();
       if (stage) try { stage.dispose(); } catch(e) {}
       stageRef.current = null;
       componentRef.current = null;
    };
  }, []); // Run once on mount

  // Separated Load Logic to avoid re-initializing stage
  const loadInitialData = () => {
     if (fileContent) {
        loadData(new Blob([fileContent], { type: 'text/plain' }), 'pdb');
     } else {
        const targetId = (pdbId && /^[a-zA-Z0-9]{4}$/.test(pdbId)) ? pdbId : '1CRN';
        loadPdb(targetId);
     }
  };

  // Watch for prop changes
  useEffect(() => {
     if (!stageRef.current) return;
     if (fileContent) {
        loadData(new Blob([fileContent], { type: 'text/plain' }), 'pdb');
     } else if (pdbId) {
        loadPdb(pdbId);
     }
  }, [pdbId, fileContent]);

  const applyVisuals = (o: any) => {
      if (!stageRef.current || !o) return;
      componentRef.current = o;
      
      try {
         o.autoView();
         o.addRepresentation("cartoon", { color: "sstruc", quality: "high", aspectRatio: 4 });
         
         // Ligand detection with safe NGL namespace access
         try {
           // @ts-ignore
           const SelectionClass = NGL.Selection || NGL.default?.Selection;
           if (SelectionClass && o.structure) {
             const ligandSelString = "ligand and not water";
             const selection = new SelectionClass(ligandSelString);
             const atomSet = o.structure.getAtomSet(selection);
             
             if (atomSet && atomSet.getSize() > 0) {
                setHasLigands(true);
                o.addRepresentation("ball+stick", { sele: ligandSelString, color: "element", radiusScale: 2.0 });
             } else {
                setHasLigands(false);
             }
           }
         } catch (e) {
            console.warn("Ligand visual failed", e);
         }

         o.addRepresentation("surface", { sele: "polymer", opacity: 0.1, color: "white", side: "front", quality: 'low' });
         
         if (stageRef.current) {
            stageRef.current.setSpin(true);
            setIsSpinning(true);
         }
      } catch (err) { console.error("Visuals error", err); }
  };

  const loadData = (blob: Blob, ext: string) => {
     if (!stageRef.current) return;
     const stage = stageRef.current;
     
     setIsLoading(true);
     stage.removeAllComponents();
     
     stage.loadFile(blob, { ext, defaultRepresentation: false })
       .then((o: any) => {
          applyVisuals(o);
          setIsLoading(false);
          setError(null);
       })
       .catch((e: any) => {
          console.error("Load failed", e);
          setError("Failed to parse structure data.");
          setIsLoading(false);
       });
  };

  const loadPdb = async (id: string) => {
    if (!stageRef.current) return;
    setIsLoading(true);
    try {
       const response = await fetch(`https://files.rcsb.org/download/${id}.pdb`);
       if (!response.ok) throw new Error(`RCSB API Error: ${response.status}`);
       const text = await response.text();
       if (text.includes("404 Not Found")) throw new Error("PDB ID not found");
       
       loadData(new Blob([text], { type: 'text/plain' }), 'pdb');
    } catch (e: any) {
       console.warn("Fetch failed", e);
       setError(`Could not load ${id}: ${e.message}`);
       setIsLoading(false);
       // Fallback only if we aren't already showing an error for this specific ID
       if (id !== '1CRN' && !error) loadPdb('1CRN');
    }
  };

  // Interactions / Ligands Update
  useEffect(() => {
     const comp = componentRef.current;
     if (!comp || !stageRef.current) return;
     
     try {
       // Clean up previous interaction representations
       const repsToRemove: any[] = [];
       comp.eachRepresentation((r: any) => {
          if (r.name && r.name.startsWith('interaction-')) {
             repsToRemove.push(r);
          }
       });
       repsToRemove.forEach(r => comp.removeRepresentation(r));

       if (showInteractions && hasLigands) {
          // Stop spinning to focus
          stageRef.current.setSpin(false);
          setIsSpinning(false);

          // 1. Direct Interactions ONLY
          // Focused on protein residues within 3.5A of ligand for high specificity
          comp.addRepresentation("ball+stick", {
              name: "interaction-pocket",
              sele: "(protein) and within 3.5 of ligand",
              color: "element", 
              radiusScale: 1.2, // Distinctly larger than standard
              aspectRatio: 1.5, // Thicker bonds for emphasis
              opacity: 1.0,
              quality: 'high'
          });

          // 2. Hydrogen Bonds / Contacts
          comp.addRepresentation("contact", {
              name: "interaction-contacts",
              sele: "ligand",
              filterSele: "(protein) and within 3.5 of ligand", 
              weakHydrogenBond: true,
              hydrogenBond: true,
              backboneHydrogenBond: true,
              hydrophobic: false,
              clash: false,
              color: "#06b6d4",
              labelUnit: 'angstrom'
          });
          
          comp.autoView("ligand", 2000);
       } else if (!showInteractions) {
          comp.autoView(1000);
          setTooltipContent(null);
       }
     } catch (e) {
       console.warn("Interaction update failed", e);
     }
  }, [showInteractions, hasLigands]);

  const handleMouseMove = (e: React.MouseEvent) => {
     if (tooltipRef.current && tooltipContent) {
        tooltipRef.current.style.left = `${e.clientX + 20}px`;
        tooltipRef.current.style.top = `${e.clientY + 20}px`;
     }
  };

  // Controls
  const zoom = (delta: number) => stageRef.current?.animationControls.zoom(delta);
  const toggleSpin = () => {
     if(stageRef.current) {
        const s = !isSpinning;
        stageRef.current.setSpin(s);
        setIsSpinning(s);
     }
  }

  return (
    <div className="relative w-full h-full bg-black group overflow-hidden" onMouseMove={handleMouseMove}>
      <div ref={containerRef} className="w-full h-full cursor-crosshair" />
      
      {/* HUD Controls */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-science-900/90 backdrop-blur-md border border-science-700/50 rounded-full p-1.5 shadow-2xl z-30 transition-transform duration-300 hover:scale-105">
        <ControlButton icon={<Minus className="w-4 h-4" />} onClick={() => zoom(8)} tooltip="Zoom Out" />
        <div className="w-px h-4 bg-white/10 mx-1"></div>
        <ControlButton icon={<Plus className="w-4 h-4" />} onClick={() => zoom(-8)} tooltip="Zoom In" />
        <div className="w-px h-4 bg-white/10 mx-1"></div>
        <ControlButton icon={<RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />} onClick={toggleSpin} active={isSpinning} tooltip="Auto Rotate" />
        <ControlButton icon={<Maximize2 className="w-4 h-4" />} onClick={() => stageRef.current?.autoView(1000)} tooltip="Reset Camera" />
        <ControlButton icon={<Network className={`w-4 h-4 ${!hasLigands && showInteractions ? 'opacity-50' : ''}`} />} onClick={() => setShowInteractions(!showInteractions)} active={showInteractions} tooltip="Toggle Interactions" />
        <div className="w-px h-4 bg-white/10 mx-1"></div>
        <ControlButton icon={<HelpCircle className="w-4 h-4" />} onClick={() => setShowHelp(!showHelp)} active={showHelp} tooltip="Help" />
      </div>

      {showHelp && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-science-950/95 backdrop-blur border border-science-700 rounded-xl p-5 z-40 shadow-2xl animate-fade-in w-72">
           <div className="flex justify-between items-center mb-3 border-b border-science-800 pb-2">
              <span className="text-xs font-display font-bold uppercase text-white">Viewer Controls</span>
              <button onClick={() => setShowHelp(false)} className="text-slate-500 hover:text-white"><X className="w-3 h-3" /></button>
           </div>
           <div className="space-y-4">
              <div className="space-y-1.5">
                 <ControlRow icon={<MousePointer2 className="w-3 h-3" />} label="Rotate" desc="Left Click + Drag" />
                 <ControlRow icon={<Move className="w-3 h-3" />} label="Pan" desc="Right Click + Drag" />
                 <ControlRow icon={<Search className="w-3 h-3" />} label="Zoom" desc="Scroll Wheel" />
              </div>
           </div>
        </div>
      )}

      {tooltipContent && (
         <div ref={tooltipRef} className="fixed pointer-events-none z-50 bg-science-950/90 backdrop-blur-md border border-science-500/50 p-3 rounded-lg shadow-2xl flex flex-col gap-1 min-w-[140px]">
            <div className="text-xs font-bold text-white font-display tracking-wider flex items-center gap-2">
               <div className="w-2 h-2 rounded-full bg-science-accent animate-pulse"></div>
               {tooltipContent.name}
            </div>
            {tooltipContent.formula && <div className="text-[10px] font-mono text-science-400 border-t border-white/10 pt-1 mt-1">{tooltipContent.formula}</div>}
         </div>
      )}

      {isLoading && (
         <div className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-20">
            <Loader2 className="w-8 h-8 text-science-500 animate-spin" />
         </div>
      )}
      {error && (
         <div className="absolute inset-0 flex items-center justify-center bg-black/90 z-20">
            <div className="flex items-center gap-3 px-4 py-3 border border-red-500/30 bg-red-900/20 rounded-lg max-w-[90%]">
               <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
               <span className="text-[10px] text-red-300 font-mono">{error}</span>
            </div>
         </div>
      )}
    </div>
  );
};

const ControlButton: React.FC<{ icon: React.ReactNode; onClick: () => void; active?: boolean; tooltip: string }> = ({ icon, onClick, active, tooltip }) => (
  <button onClick={onClick} title={tooltip} className={`p-2 rounded-full transition-all duration-200 group relative ${active ? 'bg-science-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/10'}`}>
    {icon}
  </button>
);

const ControlRow: React.FC<{ icon: React.ReactNode; label: string; desc: string }> = ({ icon, label, desc }) => (
   <div className="flex items-center gap-3 text-xs">
      <div className="w-6 h-6 rounded bg-science-900 border border-science-800 flex items-center justify-center text-science-400 shrink-0">{icon}</div>
      <div className="flex flex-col"><span className="text-white font-medium">{label}</span><span className="text-slate-500 font-mono text-[10px]">{desc}</span></div>
   </div>
);

export default ProteinViewer;
