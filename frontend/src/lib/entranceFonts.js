import { useEffect } from 'react';
import { loadFonts } from './fonts';

// Font loading is best-effort work, never an effect cleanup callback.
export function startEntranceFontLoad(openingFont, passwordFont) {
  void loadFonts([openingFont, passwordFont]);
}

export function useEntranceFontPreload(openingFont, passwordFont) {
  useEffect(() => startEntranceFontLoad(openingFont, passwordFont), [openingFont, passwordFont]);
}
