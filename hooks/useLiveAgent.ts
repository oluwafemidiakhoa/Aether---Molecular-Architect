
import { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, FunctionDeclaration, Type, Tool } from "@google/genai";
import { ViewMode } from '../types';

// --- AUDIO UTILS ---
function floatTo16BitPCM(input: Float32Array): Int16Array {
  // Guard against undefined input causing length access error
  if (!input) return new Int16Array(0);

  const output = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    output[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  return output;
}

function base64EncodeAudio(float32Array: Float32Array): string {
  const int16Array = floatTo16BitPCM(float32Array);
  const bytes = new Uint8Array(int16Array.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64DecodeAudio(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// --- TOOL DEFINITIONS ---
// Defined outside hook to prevent re-creation and ensure stability
const TOOLS: Tool[] = [
  {
    functionDeclarations: [
      {
        name: 'navigate_to_module',
        description: 'Navigate to a specific module or view in the Helix app.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            module: {
              type: Type.STRING,
              description: 'The module name. Valid values: mission, alphafold, alphagenome, simulation, analysis.',
            }
          },
          required: ['module']
        }
      },
      {
        name: 'run_alphafold_simulation',
        description: 'Run a new protein folding simulation in the Engineering/AlphaFold module.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            sequence: { type: Type.STRING, description: 'Amino acid sequence.' },
            jobName: { type: Type.STRING, description: 'Name of the job.' }
          },
          required: ['sequence']
        }
      },
      {
        name: 'run_genomic_analysis',
        description: 'Analyze a gene or variant in the Genomics module.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: { type: Type.STRING, description: 'Gene symbol or variant (e.g. BRCA1).' }
          },
          required: ['query']
        }
      },
      {
        name: 'run_molecular_dynamics',
        description: 'Start a molecular dynamics simulation.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            pdbId: { type: Type.STRING, description: 'PDB ID to simulate (e.g. 1CRN).' }
          },
          required: ['pdbId']
        }
      },
      {
        name: 'run_protein_analytics',
        description: 'Analyze protein sequence properties in the Analytics module.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            sequence: { type: Type.STRING, description: 'Protein sequence.' }
          },
          required: ['sequence']
        }
      }
    ]
  }
];

// --- HOOK ---
export const useLiveAgent = (onChangeView: (mode: ViewMode) => void) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Audio Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  
  const inputStreamRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  
  const currentSessionRef = useRef<Promise<any> | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const connect = useCallback(async () => {
    try {
      setError(null);
      console.log("Initializing Agent...");

      // Instantiate fresh client to ensure API key is current
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      // 1. Setup Audio Input
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        sampleRate: 16000,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }});
      
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      
      // Input Context
      const inputCtx = new AudioContextClass({ sampleRate: 16000 });
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }
      inputAudioContextRef.current = inputCtx;
      
      // Output Context (Persistent)
      const outputCtx = new AudioContextClass({ sampleRate: 24000 });
      if (outputCtx.state === 'suspended') {
        await outputCtx.resume();
      }
      outputAudioContextRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      // 2. Start Live Session
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          // Strictly use Modality enum
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          },
          tools: TOOLS,
          systemInstruction: "You are AETHER, a sentient biological intelligence interface. You are helpful, scientific, and concise. You can navigate the user interface, populate data fields, and execute simulations.",
        },
        callbacks: {
          onopen: () => {
            console.log("Session Opened");
            setIsConnected(true);
            
            if (!inputAudioContextRef.current) return;
            
            const source = inputAudioContextRef.current.createMediaStreamSource(stream);
            inputStreamRef.current = source;
            
            // ScriptProcessor is deprecated but reliable for raw PCM extraction in this context
            const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const b64Data = base64EncodeAudio(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({
                  media: {
                    mimeType: 'audio/pcm;rate=16000',
                    data: b64Data
                  }
                });
              });
            };

            source.connect(processor);
            processor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
             // Handle Audio Output
             const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
             if (audioData) {
               setIsSpeaking(true);
               const rawBytes = base64DecodeAudio(audioData);
               
               // Use the PERSISTENT output context
               const ctx = outputAudioContextRef.current;
               if (!ctx) return;

               const float32Data = new Float32Array(rawBytes.length / 2);
               const dataView = new DataView(rawBytes.buffer);
               
               for (let i = 0; i < float32Data.length; i++) {
                 float32Data[i] = dataView.getInt16(i * 2, true) / 32768.0;
               }
               
               const buffer = ctx.createBuffer(1, float32Data.length, 24000);
               buffer.getChannelData(0).set(float32Data);
               
               const source = ctx.createBufferSource();
               source.buffer = buffer;
               source.connect(ctx.destination);
               
               // Scheduling Logic
               const now = ctx.currentTime;
               // If next start time is behind current time (gap in speech), reset to now
               if (nextStartTimeRef.current < now) {
                 nextStartTimeRef.current = now;
               }
               
               source.start(nextStartTimeRef.current);
               nextStartTimeRef.current += buffer.duration;
               
               // Reset speaking indicator when audio finishes
               source.onended = () => {
                   // Check if queue is empty (approximate)
                   setTimeout(() => {
                      if (ctx && ctx.currentTime >= nextStartTimeRef.current - 0.1) {
                        setIsSpeaking(false);
                      }
                   }, 100);
               };
             }

             // Handle Function Calls
             if (msg.toolCall) {
                console.log("Tool Call:", msg.toolCall);
                for (const fc of msg.toolCall.functionCalls) {
                   
                   // Helper to dispatch commands
                   const dispatch = (type: string, payload: any) => {
                      setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('aether-voice-command', {
                            detail: { type, payload }
                        }));
                      }, 100); // Slight delay to allow view mount
                   };

                   if (fc.name === 'navigate_to_module') {
                      const mod = (fc.args as any).module;
                      let mode = ViewMode.DASHBOARD;
                      if (mod?.toLowerCase().includes('alphafold') || mod?.toLowerCase().includes('engineering')) mode = ViewMode.DE_NOVO;
                      else if (mod?.toLowerCase().includes('alphagenome') || mod?.toLowerCase().includes('genomics')) mode = ViewMode.GENOMICS;
                      else if (mod?.toLowerCase().includes('simulation') || mod?.toLowerCase().includes('dynamics')) mode = ViewMode.SIMULATION;
                      else if (mod?.toLowerCase().includes('analysis') || mod?.toLowerCase().includes('analytics')) mode = ViewMode.ANALYSIS;
                      onChangeView(mode);
                   }
                   else if (fc.name === 'run_alphafold_simulation') {
                      onChangeView(ViewMode.DE_NOVO);
                      dispatch('RUN_ALPHAFOLD', fc.args);
                   }
                   else if (fc.name === 'run_genomic_analysis') {
                      onChangeView(ViewMode.GENOMICS);
                      dispatch('RUN_GENOMICS', fc.args);
                   }
                   else if (fc.name === 'run_molecular_dynamics') {
                      onChangeView(ViewMode.SIMULATION);
                      dispatch('RUN_SIMULATION', fc.args);
                   }
                   else if (fc.name === 'run_protein_analytics') {
                      onChangeView(ViewMode.ANALYSIS);
                      dispatch('RUN_ANALYTICS', fc.args);
                   }

                   // Acknowledge the tool call
                   sessionPromise.then(s => s.sendToolResponse({
                       functionResponses: {
                          id: fc.id,
                          name: fc.name,
                          response: { result: "Action executed successfully." }
                       }
                   }));
                }
             }
          },
          onclose: () => {
            console.log("Session Closed");
            setIsConnected(false);
            setIsSpeaking(false);
          },
          onerror: (err) => {
            console.error("Live API Error:", err);
            const msg = (err as any).message || JSON.stringify(err);
            if (msg.includes("403") || msg.includes("Permission denied") || msg.includes("PERMISSION_DENIED")) {
                window.dispatchEvent(new Event('RESET_API_KEY'));
                setError("Access Denied. Please reset API key.");
            } else if (msg.includes("Network error")) {
               setError("Connection failed. Check network or permissions.");
            } else {
               setError("Voice connection disrupted.");
            }
            setIsConnected(false);
          }
        }
      });
      currentSessionRef.current = sessionPromise;

    } catch (e) {
      console.error("Connection Setup Failed:", e);
      setError("Failed to access microphone or connect");
      setIsConnected(false);
    }
  }, [onChangeView]);

  const disconnect = useCallback(async () => {
    console.log("Disconnecting...");
    
    // 1. Close Session explicitly
    if (currentSessionRef.current) {
       try {
          const session = await currentSessionRef.current;
          session.close(); 
       } catch (e) {
          console.warn("Error closing session:", e);
       }
       currentSessionRef.current = null;
    }

    // 2. Stop Audio Processing
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (inputStreamRef.current) {
      inputStreamRef.current.disconnect();
      inputStreamRef.current = null;
    }
    
    // 3. Close Audio Contexts
    if (inputAudioContextRef.current) {
      if (inputAudioContextRef.current.state !== 'closed') {
        await inputAudioContextRef.current.close();
      }
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      if (outputAudioContextRef.current.state !== 'closed') {
         await outputAudioContextRef.current.close();
      }
      outputAudioContextRef.current = null;
    }

    // 4. Reset State
    setIsConnected(false);
    setIsSpeaking(false);
    nextStartTimeRef.current = 0;
    
  }, []);

  // Cleanup on unmount to prevent internal errors from zombie sessions
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return { connect, disconnect, isConnected, isSpeaking, error };
};
