import { useCallback, useEffect, useState } from 'react';
import { ALL_SHEETS, configFor, sheetFromSlug } from '../constants/sheets.js';

const slugFromHash = () => window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];

/**
 * The active sheet, kept in the URL hash (#/a2z, #/leetcode-150, …) so every sheet
 * has a shareable, bookmarkable link and the browser back button works.
 */
export function useSheetRoute() {
  const [sheet, setSheet] = useState(() => sheetFromSlug(slugFromHash()));

  useEffect(() => {
    const onHashChange = () => setSheet(sheetFromSlug(slugFromHash()));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next) => {
    const slug = next === ALL_SHEETS ? '' : configFor(next).slug;
    const hash = `#/${slug}`;
    if (window.location.hash !== hash) window.location.hash = hash;
    setSheet(next);
  }, []);

  return [sheet, navigate];
}

export const hrefForSheet = (sheet) => `#/${sheet === ALL_SHEETS ? '' : configFor(sheet).slug}`;
