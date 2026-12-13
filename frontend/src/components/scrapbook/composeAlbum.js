// Each theme's scene capacity and reading rhythm are independent of the palette.
const capacity = { diary: 2, cinematic: 2, film: 3, letters: 2, polaroid: 3, gift: 3, movie: 2, universe: 3, museum: 4 };

export function composeAlbum(id, photos) {
  if (!photos.length) return [];
  // A three-print opening spread avoids a lone final leaf for odd-sized duets.
  const total = capacity[id] === 2 ? Math.max(1, Math.floor(photos.length / 2)) : Math.ceil(photos.length / capacity[id]);
  const base = Math.floor(photos.length / total);
  let start = 0;
  return Array.from({length: total}, (_, page) => {
    const size = base + Number(page < photos.length % total);
    const items = photos.slice(start, start + size).map((photo, offset) => ({photo, index: start + offset}));
    start += size;
    return {items, caption: size === 1 ? items[0].photo.caption : ''};
  });
}
