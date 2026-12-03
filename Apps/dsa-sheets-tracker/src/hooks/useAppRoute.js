import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_SHEETS, configFor, sheetFromSlug } from '../constants/sheets.js';

/**
 * Routes (hash based, so no server config is needed):
 *   #/                 all sheets
 *   #/<sheet-slug>     one sheet, e.g. #/a2z
 *   #/p/<problem-uid>  a problem's solution workspace
 */
export function parseHash(hash) {
  const path = hash.replace(/^#\/?/, '');
  const problem = path.match(/^p\/([^/?]+)/);
  if (problem) return { problemUid: decodeURIComponent(problem[1]) };
  return { sheet: sheetFromSlug(path.split(/[/?]/)[0]) };
}

export const hrefForSheet = (sheet) => `#/${sheet === ALL_SHEETS ? '' : configFor(sheet).slug}`;
export const hrefForProblem = (uid) => `#/p/${encodeURIComponent(uid)}`;

const setHash = (hash) => {
  if (window.location.hash !== hash) window.location.hash = hash;
};

/**
 * Current route. While a workspace is open, `sheet` stays on the list the user came from,
 * so filters and open sections survive the round trip. On a direct link to a workspace it
 * falls back to the problem's own sheet via `sheetOfProblem`.
 */
export function useAppRoute(sheetOfProblem) {
  const [route, setRoute] = useState(() => {
    const r = parseHash(window.location.hash);
    return r.problemUid
      ? { sheet: sheetOfProblem(r.problemUid) ?? ALL_SHEETS, problemUid: r.problemUid }
      : { sheet: r.sheet, problemUid: null };
  });
  const openedFromListRef = useRef(false);

  useEffect(() => {
    const onHashChange = () => {
      const r = parseHash(window.location.hash);
      if (!r.problemUid) openedFromListRef.current = false;
      setRoute((prev) =>
        r.problemUid
          ? { sheet: prev.sheet, problemUid: r.problemUid }
          : { sheet: r.sheet, problemUid: null }
      );
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((sheet) => {
    openedFromListRef.current = false;
    setHash(hrefForSheet(sheet));
    setRoute({ sheet, problemUid: null });
  }, []);

  const openProblem = useCallback((uid) => {
    openedFromListRef.current = true;
    setHash(hrefForProblem(uid));
    setRoute((prev) => ({ sheet: prev.sheet, problemUid: uid }));
  }, []);

  /** Back to the list: the browser's back when we came from the list, else the sheet's link. */
  const closeProblem = useCallback(() => {
    if (openedFromListRef.current) {
      window.history.back();
      return;
    }
    setRoute((prev) => ({ sheet: prev.sheet, problemUid: null }));
    setHash(hrefForSheet(route.sheet));
  }, [route.sheet]);

  return { sheet: route.sheet, problemUid: route.problemUid, navigate, openProblem, closeProblem };
}
