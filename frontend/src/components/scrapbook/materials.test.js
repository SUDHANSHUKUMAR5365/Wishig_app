import { artBackground, albumVars } from './materials';

describe('offline theme artwork paths', () => {
  const originalCelebration = window.CELEBRATION;
  const originalAssets = window.CELEBRATION_ASSETS;

  afterEach(() => {
    if (originalCelebration === undefined) delete window.CELEBRATION;
    else window.CELEBRATION = originalCelebration;
    if (originalAssets === undefined) delete window.CELEBRATION_ASSETS;
    else window.CELEBRATION_ASSETS = originalAssets;
  });

  it('keeps online artwork paths unchanged', () => {
    delete window.CELEBRATION;
    expect(artBackground('diary', 'setting.webp')).toBe('/scrapbook/diary/setting.webp');
  });

  it('resolves CSS artwork from the offline stylesheet directory', () => {
    window.CELEBRATION = { id: 'keepsake' };
    window.CELEBRATION_ASSETS = {};
    expect(artBackground('diary', 'setting.webp')).toBe('../scrapbook/diary/setting.webp');
    expect(albumVars('diary', { colors: {} })['--material']).toBe('url("../scrapbook/diary/material.webp")');
  });

  it('preserves packaged data URLs', () => {
    window.CELEBRATION = { id: 'keepsake' };
    window.CELEBRATION_ASSETS = { 'diary/setting.webp': 'data:image/webp;base64,AA==' };
    expect(artBackground('diary', 'setting.webp')).toBe('data:image/webp;base64,AA==');
  });
});
