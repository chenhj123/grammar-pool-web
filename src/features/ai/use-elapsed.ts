import { useEffect, useState } from 'react';

/**
 * How long the call has been running. The model can take minutes, so the
 * wait is shown rather than left as a button that does nothing.
 */
export function useElapsed(running: boolean): number {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  return running ? seconds : 0;
}
