import { useState, useEffect } from 'react';

export const useLogStream = (isActive: boolean, messages: string[]) => {
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    if (isActive) {
      setLogs([]);
      let step = 0;
      const interval = setInterval(() => {
        if (step < messages.length) {
          setLogs(prev => [...prev, `[T+${(step * 0.4).toFixed(1)}s] ${messages[step]}`]);
          step++;
        }
      }, 800);
      return () => clearInterval(interval);
    }
  }, [isActive, messages]);

  return logs;
};