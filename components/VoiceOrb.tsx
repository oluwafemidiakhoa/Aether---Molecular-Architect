import React from 'react';
import { Mic, MicOff, Activity, Loader2 } from 'lucide-react';

interface VoiceOrbProps {
  isConnected: boolean;
  isSpeaking: boolean;
  onToggle: () => void;
}

const VoiceOrb: React.FC<VoiceOrbProps> = ({ isConnected, isSpeaking, onToggle }) => {
  const [isConnecting, setIsConnecting] = React.useState(false);

  const handleClick = () => {
    if (!isConnected) {
        setIsConnecting(true);
        // Timeout to reset loading if connection fails silently or takes too long
        setTimeout(() => setIsConnecting(false), 5000);
    }
    onToggle();
  };
  
  // Reset connecting state when connected
  React.useEffect(() => {
     if (isConnected) setIsConnecting(false);
  }, [isConnected]);

  return (
    <button 
      onClick={handleClick}
      disabled={isConnecting}
      className={`relative group flex items-center justify-center transition-all duration-500 ${isConnected ? 'w-16 h-16' : 'w-12 h-12'}`}
    >
      {/* Outer Glow */}
      <div className={`absolute inset-0 rounded-full blur-xl transition-all duration-500 ${isConnected ? 'bg-science-accent/40 scale-150' : 'bg-transparent scale-100'}`}></div>
      
      {/* Core Orb */}
      <div className={`relative z-10 rounded-full flex items-center justify-center border transition-all duration-300 overflow-hidden
        ${isConnected 
          ? 'w-14 h-14 bg-black border-science-accent shadow-[0_0_20px_rgba(6,182,212,0.5)]' 
          : 'w-10 h-10 bg-science-900 border-science-700 hover:border-science-500'
        }
      `}>
        {isConnecting ? (
            <Loader2 className="w-4 h-4 text-science-accent animate-spin" />
        ) : isConnected ? (
           <div className="relative w-full h-full flex items-center justify-center">
              {isSpeaking ? (
                 // Waveform Simulation
                 <div className="flex items-center gap-1 h-full w-full justify-center px-3">
                    <div className="w-1 bg-science-accent animate-[pulse_0.4s_ease-in-out_infinite] h-4"></div>
                    <div className="w-1 bg-science-accent animate-[pulse_0.6s_ease-in-out_infinite] h-8"></div>
                    <div className="w-1 bg-science-accent animate-[pulse_0.5s_ease-in-out_infinite] h-6"></div>
                    <div className="w-1 bg-science-accent animate-[pulse_0.7s_ease-in-out_infinite] h-5"></div>
                 </div>
              ) : (
                 // Listening State
                 <div className="w-4 h-4 rounded-full bg-science-accent animate-pulse shadow-[0_0_10px_#06b6d4]"></div>
              )}
           </div>
        ) : (
           <Mic className="w-4 h-4 text-slate-400 group-hover:text-white" />
        )}
      </div>

      {/* Status Label */}
      <div className={`absolute -bottom-8 left-1/2 -translate-x-1/2 text-[10px] font-mono whitespace-nowrap transition-opacity duration-300 ${isConnected ? 'opacity-100 text-science-accent' : 'opacity-0'}`}>
         {isSpeaking ? 'TRANSMITTING...' : 'LISTENING'}
      </div>
    </button>
  );
};

export default VoiceOrb;