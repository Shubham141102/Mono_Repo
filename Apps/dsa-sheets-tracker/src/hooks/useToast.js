import { useCallback, useEffect, useRef, useState } from 'react';

const TOAST_DURATION_MS = 3000;

/** Single-slot toast. Each new message restarts the timer so it gets its full display time. */
export function useToast(duration = TOAST_DURATION_MS) {
  const [message, setMessage] = useState('');
  const timerRef = useRef(null);

  const showToast = useCallback(
    (msg) => {
      clearTimeout(timerRef.current);
      setMessage(msg);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setMessage('');
      }, duration);
    },
    [duration]
  );

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return { message, showToast };
}
