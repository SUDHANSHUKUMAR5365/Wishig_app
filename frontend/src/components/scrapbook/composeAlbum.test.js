import { composeAlbum } from './composeAlbum';

const themes = ['diary','cinematic','film','letters','polaroid','gift','movie','universe','museum'];

describe.each(themes)('%s album', theme => {
  test.each(Array.from({length:26}, (_,n)=>n))('preserves every photo across balanced scenes for count %i', count => {
    const photos = Array.from({length:count}, (_,i)=>({
      url:'photo-'+i, width:[480,720,600][i%3], height:600,
    }));
    const scenes = composeAlbum(theme,photos);
    const items = scenes.flatMap(scene=>scene.items);
    expect(items.map(item=>item.photo)).toEqual(photos);
    expect(items.map(item=>item.index)).toEqual(photos.map((_,i)=>i));
    expect(composeAlbum(theme,photos)).toEqual(scenes);
    if (count) {
      const sizes=scenes.map(scene=>scene.items.length);
      expect(Math.min(...sizes)).toBeGreaterThan(0);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(4);
      expect(Math.max(...sizes)-Math.min(...sizes)).toBeLessThanOrEqual(1);
    } else {
      expect(scenes).toEqual([]);
    }
  });
});
