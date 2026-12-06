import { useCallback, useState } from 'react';

export const LINK_SOLVED_KEY = 'dsa_link_solved';

function readSaved() {
  try {
    return localStorage.getItem(LINK_SOLVED_KEY) !== '0';
  } catch {
    return true;
  }
}

/**
 * "Solved everywhere": when on (the default), solving a problem in one sheet also counts in
 * every other sheet that has it. Remembered per browser.
 */
export function useLinkSolved() {
  const [linkSolved, setState] = useState(readSaved);
  const setLinkSolved = useCallback((on) => {
    setState(on);
    try {
      localStorage.setItem(LINK_SOLVED_KEY, on ? '1' : '0');
    } catch {
      // Storage unavailable: the choice lasts for this session only.
    }
  }, []);
  return [linkSolved, setLinkSolved];
}
