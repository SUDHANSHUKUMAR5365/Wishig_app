export const materials = {
  diary: ['#d6bcc3', '#422d38', '#6f405b'],
  cinematic: ['#281e1b', '#fff3da', '#eac48a'],
  film: ['#412724', '#fff0df', '#efc8ab'],
  letters: ['#e6c7b6', '#482c2c', '#823c47'],
  polaroid: ['#c9cebc', '#293c34', '#3c594c'],
  gift: ['#ebc6b4', '#452a36', '#7b3448'],
  movie: ['#30191d', '#fff4df', '#eac384'],
  universe: ['#171f32', '#fff4dd', '#efce8a'],
  museum: ['#bbbea2', '#29362b', '#4b5236'],
};

export function art(id, file) {
  if(window.CELEBRATION) return window.CELEBRATION_ASSETS?.[id+'/'+file] || './scrapbook/'+id+'/'+file;
  return (process.env.PUBLIC_URL || '') + '/scrapbook/' + id + '/' + file;
}

export function albumVars(id, theme) {
  const [page, type, ink] = materials[id];
  return { '--base':page, '--type':type, '--ink':ink, '--accent':theme.colors.primary,
    '--flower':'url(' + art('diary','pressed-flower.png') + ')', '--paper':'url(' + art('diary','paper.webp') + ')', '--tape':'url(' + art('diary','tape.svg') + ')',
    '--material':'url("' + art(id,'material.webp') + '")',
    '--setting':'url("' + art(id,'setting.webp') + '")' };
}
