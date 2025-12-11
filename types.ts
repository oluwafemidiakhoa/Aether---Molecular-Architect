
export interface ProteinData {
  name: string;
  description: string;
  function: string;
  structure: string;
  sources: string[];
}

export interface AnalysisResult {
  molecularWeight: string;
  isoelectricPoint: string;
  primaryStructure: string;
  predictedFunction: string;
  foldingTendencies: string[];
  stabilityIndex: number; // 0-100 score
  secondaryStructureMap: string; // e.g. "HHHHEEECCCHHH..."
  structurePropensity?: {
    alphaHelix: number;
    betaSheet: number;
    coil: number;
  };
  // New Helix Omics Features
  subcellularLocalization?: {
    location: 'Nucleus' | 'Cytoplasm' | 'Membrane' | 'Mitochondria' | 'Secreted' | 'Lysosome' | 'Endoplasmic Reticulum' | 'Golgi' | 'Unknown';
    confidence: number;
    signals: string[]; // e.g. "Nuclear Localization Signal", "Signal Peptide"
  };
  clinicalSignificance?: string[]; // Disease associations or physiological roles
}

export enum ViewMode {
  DASHBOARD = 'DASHBOARD',
  DE_NOVO = 'DE_NOVO', // AlphaFold
  GENOMICS = 'GENOMICS', // AlphaGenome
  ANALYSIS = 'ANALYSIS',
  SIMULATION = 'SIMULATION'
}

export interface SimulationParams {
  temperature: number; // Celsius
  phLevel: number;
  solventType: 'WATER' | 'LIPID' | 'VACUUM';
  optimizationTarget: 'STABILITY' | 'AFFINITY' | 'CATALYSIS';
}

export interface MDParams {
  targetPdb: string;
  temperature: number; // Kelvin
  pressure: number; // Bar
  solvent: 'Explicit Water' | 'Implicit Solvent' | 'Vacuum' | 'Membrane';
  duration: number; // ns
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
}

export interface GenomicAnalysisResult {
  report: string;
  structureId: string; // PDB ID for visualization
}

export interface VoiceCommand {
  type: 'RUN_ALPHAFOLD' | 'RUN_ANALYTICS' | 'RUN_GENOMICS' | 'RUN_SIMULATION';
  payload: any;
}

export type AspectRatio = '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9';
