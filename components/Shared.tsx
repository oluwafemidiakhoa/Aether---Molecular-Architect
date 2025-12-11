
import React from 'react';

export const NavTab: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode; label: string }> = ({ active, onClick, icon, label }) => (
  <button 
    onClick={onClick}
    className={`flex items-center gap-2 px-3 py-1.5 rounded-md transition-all ${active ? 'bg-science-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300 hover:bg-science-900'}`}
  >
    {icon}
    <span className="text-xs font-medium hidden md:inline">{label}</span>
  </button>
);

export const PanelHeader: React.FC<{ icon: React.ReactNode; title: string }> = ({ icon, title }) => (
  <div className="h-10 border-b border-science-800 bg-science-900/50 flex items-center px-4 gap-2 shrink-0">
     <span className="text-science-500">{icon}</span>
     <span className="text-xs font-display font-bold uppercase tracking-wider text-slate-300">{title}</span>
  </div>
);

export const NumberInput: React.FC<{ label: string; value: number; onChange: (v: string) => void; step?: string }> = ({ label, value, onChange, step }) => (
  <div className="bg-science-950 border border-science-800 rounded px-2 py-1.5 flex flex-col">
     <label className="text-[10px] text-slate-500 font-mono uppercase">{label}</label>
     <input type="number" step={step} value={value} onChange={(e) => onChange(e.target.value)} className="bg-transparent text-white text-sm font-mono outline-none w-full" />
  </div>
);

export const IconButton: React.FC<{ icon: React.ReactNode; onClick?: () => void }> = ({ icon, onClick }) => (
   <button onClick={onClick} className="w-8 h-8 rounded bg-black/40 hover:bg-black/60 backdrop-blur border border-white/10 flex items-center justify-center text-white transition-colors">
      {icon}
   </button>
);

export const StatBadge: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color = "text-white" }) => (
   <div className="px-3 py-1.5 rounded bg-black/60 backdrop-blur border border-white/10 flex items-center gap-2">
      <span className="text-[10px] text-slate-400 font-mono uppercase">{label}</span>
      <span className={`text-xs font-bold font-mono ${color}`}>{value}</span>
   </div>
);

export const ProgressBar: React.FC<{ label: string; percent: number; color?: string }> = ({ label, percent, color = "bg-blue-500" }) => (
   <div className="space-y-1">
      <div className="flex justify-between text-[10px] font-mono text-slate-500">
         <span>{label}</span>
         <span>{percent}%</span>
      </div>
      <div className="h-1 w-full bg-science-950 rounded-full overflow-hidden">
         <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${percent}%` }}></div>
      </div>
   </div>
);

export const MetricBox: React.FC<{ label: string; value: string }> = ({ label, value }) => (
   <div className="bg-science-950/50 border border-science-800 rounded p-4">
      <div className="text-[10px] text-slate-500 font-mono uppercase mb-1">{label}</div>
      <div className="text-lg font-display text-white">{value}</div>
   </div>
);

export const ImpactCard: React.FC<{ icon: React.ReactNode; title: string; desc: string }> = ({ icon, title, desc }) => (
   <div className="sci-panel p-6 rounded-xl border-science-800/50 hover:border-science-500/50 transition-colors group h-full flex flex-col">
      <div className="mb-4 p-3 bg-science-950 rounded-lg inline-block border border-science-800 group-hover:border-science-600 transition-colors self-start">
         {icon}
      </div>
      <h3 className="font-display font-bold text-lg text-white mb-2">{title}</h3>
      <p className="text-sm text-slate-400 leading-relaxed flex-1">{desc}</p>
   </div>
);

export const TelemetryChart: React.FC<{ title: string; color: string; dataPoints: number[]; unit?: string }> = ({ title, color, dataPoints, unit }) => {
  // Use a default empty array if dataPoints is undefined or null
  const safeData = Array.isArray(dataPoints) && dataPoints.length > 0 ? dataPoints : [0, 0];
  
  // Calculate Min/Max with fallback to avoid Infinity issues
  let max = Math.max(...safeData);
  let min = Math.min(...safeData);
  
  // Handle flat-line data or zero variance
  if (max === min) {
     max += 5;
     min -= 5;
  }
  
  const range = max - min;
  const lastValue = safeData[safeData.length - 1];

  return (
    <div className="w-full h-36 bg-science-950/50 border border-science-800 rounded p-3 flex flex-col relative overflow-hidden">
       <div className="flex justify-between items-center mb-2 z-10">
          <span className="text-[10px] font-mono uppercase text-slate-500">{title}</span>
          <span className={`text-xs font-mono font-bold ${color.replace('bg-', 'text-')}`}>
             {lastValue !== undefined ? lastValue.toFixed(2) : '0.00'} {unit}
          </span>
       </div>
       
       {/* Grid Lines */}
       <div className="absolute inset-0 flex flex-col justify-between p-3 pt-8 opacity-10 pointer-events-none">
          <div className="w-full h-px bg-white"></div>
          <div className="w-full h-px bg-white"></div>
          <div className="w-full h-px bg-white"></div>
          <div className="w-full h-px bg-white"></div>
       </div>

       <div className="flex-1 flex items-end gap-[2px] relative z-0">
          {safeData.map((v, i) => {
             // Safe normalize
             const heightPercent = range > 0 ? ((v - min) / range) * 80 + 5 : 5;
             return (
               <div 
                 key={i} 
                 className={`flex-1 ${color} opacity-80 hover:opacity-100 transition-all rounded-t-[1px]`}
                 style={{ height: `${heightPercent}%` }}
               ></div>
             );
          })}
       </div>
    </div>
  );
};
