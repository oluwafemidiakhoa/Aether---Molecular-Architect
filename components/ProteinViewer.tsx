
import React, { useState, useEffect, useRef } from 'react';
import { Loader2, AlertCircle, Plus, Minus, RotateCw, Maximize2, Camera, HelpCircle, X, MousePointer2, Move, Search, Layers, Network, Activity } from 'lucide-react';
// @ts-ignore
import { Stage, Selection } from 'ngl';

interface ProteinViewerProps {
  pdbId?: string;
  fileContent?: string;
  name?: string;
  isSimulating?: boolean; // New prop for visual feedback
}

const COMMON_LIGANDS: Record<string, string> = {
  'HEM': 'Heme',
  'NAG': 'N-Acetylglucosamine',
  'ATP': 'Adenosine Triphosphate',
  'ADP': 'Adenosine Diphosphate',
  'GTP': 'Guanosine Triphosphate',
  'GDP': 'Guanosine Diphosphate',
  'SO4': 'Sulfate',
  'PO4': 'Phosphate',
  'ZN':  'Zinc',
  'MG':  'Magnesium',
  'CA':  'Calcium',
  'FE':  'Iron',
  'GLC': 'Glucose',
  'MAN': 'Mannose',
  'FAD': 'Flavin Adenine Dinucleotide',
  'NAD': 'Nicotinamide Adenine Dinucleotide',
  'SAM': 'S-Adenosylmethionine'
};

const ProteinViewer: React.FC<ProteinViewerProps> = ({ pdbId, fileContent, name, isSimulating = false }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const componentRef = useRef<any>(null); 
  
  // Refs for State Access inside NGL Callbacks
  const showInteractionsRef = useRef(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Controls State
  const [isSpinning, setIsSpinning] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [showInteractions, setShowInteractions] = useState(false);
  const [tooltipContent, setTooltipContent] = useState<{ name: string; formula: string } | null>(null);
  const [hasLigands, setHasLigands] = useState(false);

  // Sync ref for NGL callbacks
  useEffect(() => {
    showInteractionsRef.current = showInteractions;
  }, [showInteractions]);

  // Handle Simulation Visuals (Thermal Vibration)
  useEffect(() => {
     if (!stageRef.current || !componentRef.current) return;
     
     if (isSimulating) {
        // High thermal energy visual: Rocking animation + faster spin
        stageRef.current.setSpin(true);
        stageRef.current.setParameters({ 
           backgroundColor: "#050505", // Slightly lighter black during sim
           fogNear: 40,
           fogFar: 80
        });
        // NGL doesn't expose speed easily in public API, but we can toggle spin
     } else {
        // Return to stable state
        stageRef.current.setSpin(isSpinning);
        stageRef.current.setParameters({ 
           backgroundColor: "black",
           fogNear: 50,
           fogFar: 100
        });
     }
  }, [isSimulating, isSpinning]);

  // Initialize NGL Stage with Cinematic Quality
  useEffect(() => {
    if (!containerRef.current) return;
    
    let stage: any;

    try {
      stage = new Stage(containerRef.current, { 
        backgroundColor: "black",
        tooltip: false,
        sampleLevel: 4 // High antialiasing
      });
      stageRef.current = stage;
      
      // Cinematic Lighting Setup
      stage.setParameters({
         cameraType: "perspective",
         fogType: "linear",
         fogNear: 50, 
         fogFar: 100,
         lightIntensity: 1.2,
         ambientIntensity: 0.3
      });
      
      // Handle resizing
      resizeObserverRef.current = new ResizeObserver(() => {
        stage.handleResize();
      });
      resizeObserverRef.current.observe(containerRef.current);

      // Chemical Intelligence Hover
      stage.signals.hovered.add((pickingProxy: any) => {
        try {
          if (showInteractionsRef.current && pickingProxy && (pickingProxy.atom || pickingProxy.bond)) {
             const atom = pickingProxy.atom || pickingProxy.bond.atom1;
             
             if (atom.hetero && atom.resname !== 'HOH') {
                const residue = atom.residue;
                const counts: Record<string, number> = {};
                residue.eachAtom((a: any) => {
                    const el = a.element;
                    counts[el] = (counts[el] || 0) + 1;
                });
                
                let formula = '';
                if (counts['C']) { formula += `C${counts['C'] > 1 ? counts['C'] : ''}`; delete counts['C']; }
                if (counts['H']) { formula += `H${counts['H'] > 1 ? counts['H'] : ''}`; delete counts['H']; }
                Object.keys(counts).sort().forEach(el => {
                    formula += `${el}${counts[el] > 1 ? counts[el] : ''}`;
                });

                const code = residue.resname;
                const fullName = COMMON_LIGANDS[code];
                const displayName = fullName 
                   ? `${fullName} (${code} ${residue.resno})` 
                   : `${code} ${residue.resno}`;

                setTooltipContent({ name: displayName, formula });
             } else {
                setTooltipContent(null);
             }
          } else {
             setTooltipContent(null);
          }
        } catch (e) { }
      });

    } catch (err) {
      console.error("NGL Initialization failed", err);
      setError("Viewer init failed. WebGL may be disabled.");
    }

    return () => {
      if (resizeObserverRef.current) resizeObserverRef.current.disconnect();
      if (stage) try { stage.dispose(); } catch(e) {}
      stageRef.current = null;
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent) => {
     if (tooltipRef.current && tooltipContent) {
        tooltipRef.current.style.left = `${e.clientX + 20}px`;
        tooltipRef.current.style.top = `${e.clientY + 20}px`;
     }
  };

  // Interaction / Ligand View Logic
  useEffect(() => {
    const comp = componentRef.current;
    if (!comp) return;

    const repsToRemove: any[] = [];
    comp.eachRepresentation((r: any) => {
       if (r.name === 'interaction-pocket' || r.name === 'interaction-contacts') {
          repsToRemove.push(r);
       }
    });
    repsToRemove.forEach(r => comp.removeRepresentation(r));

    if (showInteractions) {
       if (stageRef.current) {
         stageRef.current.setSpin(false);
         setIsSpinning(false);
       }

       if (hasLigands) {
          comp.addRepresentation("ball+stick", {
              name: "interaction-pocket",
              sele: "(not ligand and not water) and within 4.0 of ligand",
              color: "element", 
              radiusScale: 0.6,
              opacity: 1.0,
              quality: 'high'
          });

          comp.addRepresentation("contact", {
              name: "interaction-contacts",
              sele: "ligand",
              filterSele: "not ligand and not water", 
              weakHydrogenBond: true,
              hydrogenBond: true,
              backboneHydrogenBond: true,
              hydrophobic: false,
              clash: false,
              color: "#06b6d4",
              labelUnit: 'angstrom'
          });
          
          comp.autoView("ligand", 2000);
       }
    } else {
       comp.autoView(1000);
       setTooltipContent(null);
    }

  }, [showInteractions, hasLigands]);

  // Load Structure
  useEffect(() => {
    if (!stageRef.current) return;
    const stage = stageRef.current;
    
    stage.removeAllComponents();
    componentRef.current = null;
    setError(null);
    setShowInteractions(false);
    setTooltipContent(null);
    setHasLigands(false);

    const loadParams = { defaultRepresentation: false };

    const applyVisuals = (o: any) => {
      componentRef.current = o;
      o.autoView();
      
      // High Quality Cartoon
      o.addRepresentation("cartoon", { 
         color: "sstruc", 
         quality: "high", 
         aspectRatio: 4,
         roughness: 0.2,
         metalness: 0.0 
      });
      
      try {
        const ligandSelString = "ligand and not water";
        const selection = new Selection(ligandSelString);
        const atomSet = o.structure.getAtomSet(selection);
        
        if (atomSet.getSize() > 0) {
           setHasLigands(true);
           o.addRepresentation("ball+stick", { 
              sele: ligandSelString, 
              color: "element", 
              radiusScale: 2.0,
              quality: 'high' 
           });
        } else {
           setHasLigands(false);
        }
      } catch (e) {
        setHasLigands(false);
      }
      
      // Subtle surface for depth
      o.addRepresentation("surface", { 
         sele: "polymer", 
         opacity: 0.05, 
         color: "white", 
         side: "front",
         quality: 'low' // Performance optimization
      });
      
      stage.setSpin(true);
      setIsSpinning(true);
    };

    const loadPdb = async (id: string, isFallback = false) => {
      try {
        setIsLoading(true);
        const response = await fetch(`https://files.rcsb.org/download/${id}.pdb`);
        if (!response.ok) throw new Error(`Fetch failed: ${response.status}`);
        
        const pdbText = await response.text();
        if (!pdbText.trim()) throw new Error("Empty Data");
        
        const blob = new Blob([pdbText], { type: 'text/plain' });
        await stage.loadFile(blob, { ext: 'pdb', ...loadParams }).then(applyVisuals);
        setIsLoading(false);
      } catch (e: any) {
        console.warn(`Load failed: ${id}`, e);
        if (!isFallback) {
          loadPdb('4HHB', true); 
        } else {
          setError(`Visualization Error: ${e.message}`);
          setIsLoading(false);
        }
      }
    };

    if (fileContent) {
      setIsLoading(true);
      const blob = new Blob([fileContent], { type: 'text/plain' });
      stage.loadFile(blob, { ext: 'pdb', ...loadParams })
        .then((o: any) => { applyVisuals(o); setIsLoading(false); })
        .catch(() => { setError("Invalid data"); setIsLoading(false); });
    } else {
      const targetId = (pdbId && /^[a-zA-Z0-9]{4}$/.test(pdbId)) ? pdbId : '1CRN';
      loadPdb(targetId);
    }
  }, [pdbId, fileContent]);

  // Controls
  const handleZoomIn = () => stageRef.current?.animationControls.zoom(-8);
  const handleZoomOut = () => stageRef.current?.animationControls.zoom(8);
  const handleToggleSpin = () => {
    if (stageRef.current) {
      const newState = !isSpinning;
      stageRef.current.setSpin(newState);
      setIsSpinning(newState);
    }
  };
  const handleResetView = () => stageRef.current?.autoView(1000);
  const handleScreenshot = () => {
    if (stageRef.current) {
      stageRef.current.makeImage({ factor: 2, antialias: true, trim: false, transparent: true })
        .then((blob: Blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          const safeName = (name || pdbId || 'structure').replace(/[^a-z0-9]/gi, '_').toLowerCase();
          link.download = `aether_${safeName}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        });
    }
  };

  return (
    <div className="relative w-full h-full bg-black group overflow-hidden" onMouseMove={handleMouseMove}>
      <div ref={containerRef} className="w-full h-full cursor-crosshair" />
      
      {/* Simulation Overlay */}
      {isSimulating && (
         <div className="absolute inset-0 pointer-events-none z-10 bg-gradient-to-t from-red-500/10 to-transparent animate-pulse-slow">
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 text-red-500 font-mono text-xs font-bold tracking-[0.2em] animate-pulse flex items-center gap-2">
               <Activity className="w-4 h-4" /> THERMAL DYNAMICS ACTIVE
            </div>
         </div>
      )}

      {/* Custom Tooltip */}
      {tooltipContent && (
         <div 
            ref={tooltipRef}
            className="fixed pointer-events-none z-50 bg-science-950/90 backdrop-blur-md border border-science-500/50 p-3 rounded-lg shadow-2xl animate-fade-in flex flex-col gap-1 min-w-[140px]"
            style={{ left: 0, top: 0 }} 
         >
            <div className="text-xs font-bold text-white font-display tracking-wider flex items-center gap-2">
               <div className="w-2 h-2 rounded-full bg-science-accent animate-pulse"></div>
               {tooltipContent.name}
            </div>
            <div className="text-[10px] font-mono text-science-400 border-t border-white/10 pt-1 mt-1 flex justify-between">
               <span>Formula:</span>
               <span className="text-white">{tooltipContent.formula}</span>
            </div>
         </div>
      )}
      
      {/* HUD */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-science-900/90 backdrop-blur-md border border-science-700/50 rounded-full p-1.5 shadow-2xl z-30 transition-transform duration-300 hover:scale-105">
        <ControlButton icon={<Minus className="w-4 h-4" />} onClick={handleZoomOut} tooltip="Zoom Out" />
        <div className="w-px h-4 bg-white/10 mx-1"></div>
        <ControlButton icon={<Plus className="w-4 h-4" />} onClick={handleZoomIn} tooltip="Zoom In" />
        <div className="w-px h-4 bg-white/10 mx-1"></div>
        <ControlButton icon={<RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />} onClick={handleToggleSpin} active={isSpinning} tooltip="Auto Rotate" />
        <ControlButton icon={<Maximize2 className="w-4 h-4" />} onClick={handleResetView} tooltip="Reset Camera" />
        <ControlButton icon={<Network className={`w-4 h-4 ${!hasLigands && showInteractions ? 'opacity-50' : ''}`} />} onClick={() => setShowInteractions(!showInteractions)} active={showInteractions} tooltip={hasLigands ? "Toggle Interactions" : "No Ligands Detected"} />
        <div className="w-px h-4 bg-white/10 mx-1"></div>
        <ControlButton icon={<Camera className="w-4 h-4" />} onClick={handleScreenshot} tooltip="Screenshot" />
        <ControlButton icon={<HelpCircle className="w-4 h-4" />} onClick={() => setShowHelp(!showHelp)} active={showHelp} tooltip="Help" />
      </div>

      {showHelp && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-science-950/95 backdrop-blur border border-science-700 rounded-xl p-5 z-40 shadow-2xl animate-fade-in w-72">
           <div className="flex justify-between items-center mb-3 border-b border-science-800 pb-2">
              <span className="text-xs font-display font-bold uppercase text-white">Viewer Controls</span>
              <button onClick={() => setShowHelp(false)} className="text-slate-500 hover:text-white"><X className="w-3 h-3" /></button>
           </div>
           
           <div className="space-y-4">
              <div>
                 <div className="space-y-1.5">
                    <ControlRow icon={<MousePointer2 className="w-3 h-3" />} label="Rotate" desc="Left Click + Drag" />
                    <ControlRow icon={<Move className="w-3 h-3" />} label="Pan" desc="Right Click + Drag" />
                    <ControlRow icon={<Search className="w-3 h-3" />} label="Zoom" desc="Scroll Wheel" />
                 </div>
              </div>

              <div>
                 <span className="text-[10px] font-mono text-science-400 uppercase mb-2 block border-t border-science-800 pt-2 mt-2">Structure Key</span>
                 <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[10px] text-slate-400 font-mono">
                    <div className="flex items-center gap-2">
                       <div className="w-2 h-2 bg-[#ff0080] rounded-sm shadow-[0_0_4px_rgba(255,0,128,0.5)]"></div> Helix
                    </div>
                    <div className="flex items-center gap-2">
                       <div className="w-2 h-2 bg-[#ffc800] rounded-sm shadow-[0_0_4px_rgba(255,200,0,0.5)]"></div> Sheet
                    </div>
                    <div className="flex items-center gap-2">
                       <div className="w-2 h-2 bg-white/50 rounded-sm"></div> Coil
                    </div>
                    <div className="flex items-center gap-2">
                       <div className="w-2 h-2 bg-red-500 rounded-full"></div> Ligand
                    </div>
                 </div>
              </div>
           </div>
           <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-science-950 border-b border-r border-science-700 transform rotate-45"></div>
        </div>
      )}

      {isLoading && (
         <div className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-20">
            <div className="flex flex-col items-center gap-3">
               <Loader2 className="w-8 h-8 text-science-500 animate-spin" />
               <div className="flex flex-col items-center">
                  <span className="text-xs font-mono text-science-400 tracking-widest uppercase">Fetching Structure</span>
                  <span className="text-[10px] text-slate-500 font-mono">{pdbId || 'DEFAULT'}</span>
               </div>
            </div>
         </div>
      )}
      {error && (
         <div className="absolute inset-0 flex items-center justify-center bg-black/90 z-20">
            <div className="flex items-center gap-3 px-4 py-3 border border-red-500/30 bg-red-900/20 rounded-lg max-w-[90%]">
               <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
               <div className="flex flex-col">
                  <span className="text-xs font-bold text-red-400 font-display uppercase">Rendering Error</span>
                  <span className="text-[10px] text-red-300/70 font-mono">{error}</span>
               </div>
            </div>
         </div>
      )}
    </div>
  );
};

const ControlButton: React.FC<{ icon: React.ReactNode; onClick: () => void; active?: boolean; tooltip: string }> = ({ icon, onClick, active, tooltip }) => (
  <button onClick={onClick} title={tooltip} className={`p-2 rounded-full transition-all duration-200 group relative ${active ? 'bg-science-500 text-white shadow-lg shadow-science-500/25' : 'text-slate-400 hover:text-white hover:bg-white/10'}`}>
    {icon}
  </button>
);

const ControlRow: React.FC<{ icon: React.ReactNode; label: string; desc: string }> = ({ icon, label, desc }) => (
   <div className="flex items-center gap-3 text-xs">
      <div className="w-6 h-6 rounded bg-science-900 border border-science-800 flex items-center justify-center text-science-400 shrink-0">
         {icon}
      </div>
      <div className="flex flex-col">
         <span className="text-white font-medium">{label}</span>
         <span className="text-slate-500 font-mono text-[10px]">{desc}</span>
      </div>
   </div>
);

export default ProteinViewer;
