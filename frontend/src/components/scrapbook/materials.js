export function art(id, file) {
  if(window.CELEBRATION) return window.CELEBRATION_ASSETS?.[id+'/'+file] || './scrapbook/'+id+'/'+file;
  return (process.env.PUBLIC_URL || '') + '/scrapbook/' + id + '/' + file;
}

export function albumVars(id, theme) {
  const c=theme.colors;
  return { '--base':c.background, '--type':c.text, '--ink':c.heading, '--caption':c.caption||c.text, '--accent':c.accent, '--button':c.button, '--border':c.border, '--decoration':c.decoration, '--atmosphere':c.atmosphere||c.background,
    '--flower':'url(' + art('diary','pressed-flower.png') + ')', '--paper':'url(' + art('diary','paper.webp') + ')', '--tape':'url(' + art('diary','tape.svg') + ')',
    '--material':'url("' + art(id,'material.webp') + '")',
    '--setting':'url("' + art(id,'setting.webp') + '")' };
}
