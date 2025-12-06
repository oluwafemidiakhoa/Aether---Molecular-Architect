
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, SimulationParams, MDParams, GroundingChunk, GenomicAnalysisResult } from "../types";

// --- CONTEST CONFIGURATION: GEMINI 3 PRO ---
// The hackathon requires Gemini 3 Pro. We use it for the heavy lifting.
const REASONING_MODEL = 'gemini-3-pro-preview'; 
const FAST_MODEL = 'gemini-2.5-flash';
const IMAGE_MODEL = 'gemini-3-pro-image-preview'; 

// --- HELPER: Safe JSON Parsing ---
const parseGeminiJson = (text: string | undefined): any => {
  if (!text) return {};
  try {
    // Strip markdown code blocks if present (common with Flash model)
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanText);
  } catch (e) {
    console.error("JSON Parse Error:", e, text);
    return {};
  }
};

// --- HELPER: Clean Markdown Output ---
// Ensures text is not wrapped in ```markdown code blocks, which prevents proper rendering
const cleanMarkdown = (text: string | undefined): string => {
  if (!text) return "";
  // Remove starting ```markdown or ``` and ending ```
  return text.replace(/^```(?:\w+)?\s*/, '').replace(/\s*```$/, '').trim();
};

// --- SEARCH & DISCOVERY ---
export const searchProteinInfo = async (query: string): Promise<{ text: string; sources: { title: string; uri: string }[] }> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    // Grounding is best with Flash for speed, but let's use Pro if the query implies complex reasoning
    const response = await ai.models.generateContent({
      model: REASONING_MODEL,
      contents: `You are a structural biology intelligence engine.
      QUERY: "${query}"
      OUTPUT: Highly technical summary focusing on structure (PDB/AlphaFold IDs), architecture, and mechanism.`,
      config: { 
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingBudget: 1024 } // Low budget for search, but enabled
      },
    });
    
    // Clean the text output
    const text = cleanMarkdown(response.text) || "No data.";
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[] | undefined;
    const sources = chunks?.filter(c => c.web).map(c => ({ title: c.web!.title, uri: c.web!.uri })) || [];
    return { text, sources };
  } catch (error) { throw error; }
};

// --- MULTIMODAL VISION ANALYSIS (GEMINI 3 PRO) ---
export const analyzeLabImage = async (base64Image: string, mimeType: string, prompt: string): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: REASONING_MODEL, // STRICTLY using Gemini 3 Pro for Vision + Reasoning
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image
            }
          },
          {
            text: `ACT AS A SENIOR BIOCHEMIST. Analyze this scientific image (lab sketch, molecular diagram, western blot, or microscopy). 
            User Query: ${prompt}
            
            If it's a chemical structure, identify the molecule and properties.
            If it's a text/notes, transcribe and summarize the scientific findings.
            If it's a diagram, explain the mechanism shown.
            
            Provide a detailed technical breakdown in Markdown. DO NOT wrap the output in a code block.`
          }
        ]
      },
      config: {
        thinkingConfig: { thinkingBudget: 2048 }, // High reasoning budget for image analysis
        temperature: 0.2
      }
    });
    return cleanMarkdown(response.text) || "Image analysis failed.";
  } catch (error) { throw error; }
};

// --- ANALYSIS ---
export const analyzeSequence = async (sequence: string): Promise<AnalysisResult> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Analyze this amino acid sequence: ${sequence}. 
    Return JSON with: 
    - molecularWeight (e.g., "55 kDa")
    - isoelectricPoint (e.g., "6.8")
    - primaryStructure (brief description)
    - predictedFunction
    - foldingTendencies: A list of 3-5 distinct, short bullet points describing thermodynamic stability, hydrophobic collapse, or key folding intermediates.
    - stabilityIndex (number 0-100 representing thermodynamic stability)
    - secondaryStructureMap: A string of max 60 characters representing the predicted fold of the first 60 residues using 'H' (Helix), 'E' (Sheet), 'C' (Coil). e.g. "HHHHHCCEEE..."
    - structurePropensity: estimated percentage (0-100) of Alpha Helix, Beta Sheet, and Random Coil based on composition.
    - subcellularLocalization: Object with 'location' (Must be one of: 'Nucleus', 'Cytoplasm', 'Membrane', 'Mitochondria', 'Secreted', 'Lysosome', 'Endoplasmic Reticulum', 'Golgi'), 'confidence' (0-100), and 'signals' (list of sorting signals like NLS, Signal Peptide).
    - clinicalSignificance: List of 1-3 potential disease associations or physiological implications if the protein is known or resembles a known family.`;

    const response = await ai.models.generateContent({
      model: FAST_MODEL, // Keep Flash for JSON structure speed
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            molecularWeight: { type: Type.STRING },
            isoelectricPoint: { type: Type.STRING },
            primaryStructure: { type: Type.STRING },
            predictedFunction: { type: Type.STRING },
            foldingTendencies: { 
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            stabilityIndex: { type: Type.NUMBER },
            secondaryStructureMap: { type: Type.STRING },
            structurePropensity: {
              type: Type.OBJECT,
              properties: {
                alphaHelix: { type: Type.NUMBER },
                betaSheet: { type: Type.NUMBER },
                coil: { type: Type.NUMBER },
              }
            },
            subcellularLocalization: {
               type: Type.OBJECT,
               properties: {
                  location: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  signals: { type: Type.ARRAY, items: { type: Type.STRING } }
               }
            },
            clinicalSignificance: { type: Type.ARRAY, items: { type: Type.STRING } }
          }
        }
      }
    });
    return parseGeminiJson(response.text);
  } catch (error) { throw error; }
};

// --- VISUALIZATION ---
export const generateProteinVisualization = async (description: string): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Generate a high-quality scientific 3D render of a protein structure. Description: ${description}. Style: hyper-realistic molecular dynamics, dark background, bioluminescent accents, scientific illustration.`;
    
    // Using Gemini 3 Pro Image Preview for high-fidelity scientific rendering (1K, 2K, 4K support)
    const response = await ai.models.generateContent({ 
       model: IMAGE_MODEL, 
       contents: { 
          parts: [{ text: prompt }] 
       },
       config: {
          imageConfig: {
            aspectRatio: "1:1",
            imageSize: "1K"
          }
       }
    });
    
    // Gemini 3 Pro Image model returns inlineData in parts
    const parts = response.candidates?.[0]?.content?.parts;
    if (parts) {
      for (const part of parts) {
        if (part.inlineData?.data) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    
    // Check if we got text instead (fallback behavior)
    const textOutput = parts?.find(p => p.text)?.text;
    if (textOutput) {
       console.warn("Gemini Image Model returned text:", textOutput);
    }
    
    throw new Error("No image generated by the model.");
  } catch (error) { throw error; }
};

// --- ALPHAFOLD ENGINEERING ---
export const runDeNovoSimulation = async (target: string, goal: string, params: SimulationParams): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `ACT AS COMPUTATIONAL BIOLOGIST.
    CURRENT DATE: ${new Date().toLocaleDateString()}
    Target: ${target}. Goal: ${goal}. Params: ${JSON.stringify(params)}.
    Output Markdown report: Abstract, Architecture, Thermodynamics, Reasoning.
    
    Use deep reasoning to evaluate the structural feasibility.
    IMPORTANT: Do NOT wrap the output in a code block. Use H3 (###) for headers, avoid H1 (#) and H2 (##).`;

    const response = await ai.models.generateContent({
      model: REASONING_MODEL,
      contents: prompt,
      config: { 
        thinkingConfig: { thinkingBudget: 16384 }, // MAX Reasoning for the "Core" feature
        temperature: 0.7 
      }
    });
    return cleanMarkdown(response.text) || "Simulation failed.";
  } catch (error) { throw error; }
};

// --- ALPHAGENOME INTELLIGENCE ---
export const analyzeGenomicQuery = async (query: string): Promise<GenomicAnalysisResult> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `ACT AS ALPHAGENOME.
    CURRENT DATE: ${new Date().toLocaleDateString()}
    QUERY: ${query}
    
    TASK: 
    1. Identify the gene/locus.
    2. Suggest a specific PDB ID that best represents this protein/gene (e.g., '1J59' for BRCA1). If unknown, use '1BNA' (DNA).
    3. Provide a markdown report on Locus Identity, Variant Prediction (AlphaMissense), and Clinical Implications.

    Return JSON: { report: string, structureId: string }`;

    const response = await ai.models.generateContent({
      model: FAST_MODEL, // Using Flash 2.5 for reliable JSON structure without reasoning overhead
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            report: { type: Type.STRING },
            structureId: { type: Type.STRING, description: "A valid PDB ID (4 characters) representing the protein." },
          }
        },
        temperature: 0.2, // Low temp for factual data
      }
    });

    const json = parseGeminiJson(response.text);
    return {
      report: cleanMarkdown(json.report) || "Analysis failed.",
      structureId: json.structureId || "1BNA"
    };
  } catch (error) { 
    console.error(error);
    return { report: "Error processing genomic query.", structureId: "1BNA" };
  }
}

// --- MOLECULAR DYNAMICS ---
export const runMolecularDynamics = async (params: MDParams): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Perform theoretical MD simulation for PDB ${params.targetPdb}.
    CURRENT DATE: ${new Date().toLocaleDateString()}
    Output Markdown report on Equilibration, RMSD, Conformational Changes.
    Do NOT wrap in code blocks. Use H3 headers.`;

    const response = await ai.models.generateContent({
      model: REASONING_MODEL,
      contents: prompt,
      config: { thinkingConfig: { thinkingBudget: 4096 }, temperature: 0.5 }
    });
    return cleanMarkdown(response.text) || "MD Simulation failed.";
  } catch (error) { throw error; }
};
