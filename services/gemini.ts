
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { AnalysisResult, SimulationParams, MDParams, GroundingChunk, GenomicAnalysisResult, AspectRatio } from "../types";

// --- MODEL CONFIGURATION ---
const SEARCH_MODEL = 'gemini-2.5-flash';
const AUDIO_MODEL = 'gemini-2.5-flash';
const FAST_MODEL = 'gemini-2.5-flash';
const VISION_MODEL = 'gemini-3-pro-preview';
const THINKING_MODEL = 'gemini-3-pro-preview';
const IMAGE_GEN_MODEL = 'gemini-3-pro-image-preview';

// --- HELPER: Safe JSON Parsing ---
const parseGeminiJson = (text: string | undefined): any => {
  if (!text) return {};
  try {
    // Strip markdown code blocks if present
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanText);
  } catch (e) {
    console.error("JSON Parse Error:", e, text);
    return {};
  }
};

// --- HELPER: Clean Markdown Output ---
const cleanMarkdown = (text: string | undefined): string => {
  if (!text) return "";
  return text.replace(/^```(?:\w+)?\s*/, '').replace(/\s*```$/, '').trim();
};

// --- HELPER: Centralized Error Handler ---
const handleApiError = (error: any) => {
  const msg = error.message || JSON.stringify(error);
  if (msg.includes("403") || msg.includes("Permission denied") || msg.includes("PERMISSION_DENIED") || msg.includes("Requested entity was not found")) {
     console.error("Authentication Error Detected:", msg);
     window.dispatchEvent(new Event('RESET_API_KEY'));
     throw new Error("Access Denied: Please check your API Key permissions.");
  }
  throw error;
};

// --- AUDIO TRANSCRIPTION (GEMINI 2.5 FLASH) ---
export const transcribeAudio = async (base64Audio: string, mimeType: string): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: AUDIO_MODEL,
      contents: {
        parts: [
          { inlineData: { mimeType, data: base64Audio } },
          { text: "Transcribe this scientific query precisely. Ignore background noise." }
        ]
      }
    });
    return cleanMarkdown(response.text);
  } catch (error) { return handleApiError(error); }
};

// --- SEARCH & DISCOVERY (SEARCH GROUNDING) ---
export const searchProteinInfo = async (query: string): Promise<{ text: string; sources: { title: string; uri: string }[] }> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: SEARCH_MODEL,
      contents: `You are a structural biology intelligence engine.
      QUERY: "${query}"
      OUTPUT: Highly technical summary focusing on structure (PDB/AlphaFold IDs), architecture, and mechanism.`,
      config: { 
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingBudget: 1024 } // Small budget for search optimization
      },
    });
    
    const text = cleanMarkdown(response.text) || "No data.";
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[] | undefined;
    const sources = chunks?.filter(c => c.web).map(c => ({ title: c.web!.title, uri: c.web!.uri })) || [];
    return { text, sources };
  } catch (error) { return handleApiError(error); }
};

// --- MULTIMODAL VISION ANALYSIS (GEMINI 3 PRO) ---
export const analyzeLabImage = async (base64Image: string, mimeType: string, prompt: string): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: VISION_MODEL, // Upgraded to Gemini 3 Pro Preview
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
            
            Identify structures, quantify data if visible, and explain mechanisms.
            Provide a detailed technical breakdown in Markdown. DO NOT wrap the output in a code block.`
          }
        ]
      }
    });
    return cleanMarkdown(response.text) || "Image analysis failed.";
  } catch (error) { return handleApiError(error); }
};

// --- ANALYSIS ---
export const analyzeSequence = async (sequence: string): Promise<AnalysisResult> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Analyze this amino acid sequence: ${sequence}. 
    Return JSON with molecularWeight, isoelectricPoint, primaryStructure, predictedFunction, foldingTendencies, stabilityIndex, secondaryStructureMap, structurePropensity, subcellularLocalization, clinicalSignificance.`;

    const response = await ai.models.generateContent({
      model: FAST_MODEL, 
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
            foldingTendencies: { type: Type.ARRAY, items: { type: Type.STRING } },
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
  } catch (error) { return handleApiError(error); }
};

// --- VISUALIZATION (GEMINI 3 PRO IMAGE) ---
export const generateProteinVisualization = async (description: string, aspectRatio: AspectRatio = "1:1"): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Generate a high-quality scientific 3D render of a protein structure. Description: ${description}. Style: hyper-realistic molecular dynamics, dark background, bioluminescent accents, scientific illustration.`;
    
    // Upgraded to Gemini 3 Pro Image Preview
    const response = await ai.models.generateContent({ 
       model: IMAGE_GEN_MODEL, 
       contents: { 
          parts: [{ text: prompt }] 
       },
       config: {
          imageConfig: {
             aspectRatio: aspectRatio,
             imageSize: "1K" 
          }
       }
    });
    
    const parts = response.candidates?.[0]?.content?.parts;
    if (parts) {
      for (const part of parts) {
        if (part.inlineData?.data) return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("No image generated.");
  } catch (error) { return handleApiError(error); }
};

// --- ALPHAFOLD ENGINEERING (THINKING MODE) ---
export const runDeNovoSimulation = async (target: string, goal: string, params: SimulationParams): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `ACT AS COMPUTATIONAL BIOLOGIST.
    CURRENT DATE: ${new Date().toLocaleDateString()}
    Target: ${target}. Goal: ${goal}. Params: ${JSON.stringify(params)}.
    Output Markdown report: Abstract, Architecture, Thermodynamics, Reasoning.
    
    Use deep reasoning to evaluate structural feasibility.`;

    const response = await ai.models.generateContent({
      model: THINKING_MODEL, // Upgraded to Gemini 3 Pro Preview
      contents: prompt,
      config: { 
        thinkingConfig: { thinkingBudget: 32768 }, // MAX Thinking Budget for deep reasoning
      }
    });
    return cleanMarkdown(response.text) || "Simulation failed.";
  } catch (error) { return handleApiError(error); }
};

// --- ALPHAGENOME INTELLIGENCE ---
export const analyzeGenomicQuery = async (query: string): Promise<GenomicAnalysisResult> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `ACT AS ALPHAGENOME.
    CURRENT DATE: ${new Date().toLocaleDateString()}
    QUERY: ${query}
    TASK: Identify gene/locus, suggest PDB ID, provide report.
    Return JSON: { report: string, structureId: string }`;

    const response = await ai.models.generateContent({
      model: FAST_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            report: { type: Type.STRING },
            structureId: { type: Type.STRING },
          }
        }
      }
    });

    const json = parseGeminiJson(response.text);
    return {
      report: cleanMarkdown(json.report) || "Analysis failed.",
      structureId: json.structureId || "1BNA"
    };
  } catch (error) { return handleApiError(error); }
}

// --- MOLECULAR DYNAMICS ---
export const runMolecularDynamics = async (params: MDParams): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Perform theoretical MD simulation for PDB ${params.targetPdb}.
    Output Markdown report on Equilibration, RMSD, Conformational Changes.`;

    const response = await ai.models.generateContent({
      model: THINKING_MODEL, // Use Pro for complex physics reasoning
      contents: prompt,
      config: { thinkingConfig: { thinkingBudget: 4096 } }
    });
    return cleanMarkdown(response.text) || "MD Simulation failed.";
  } catch (error) { return handleApiError(error); }
};
