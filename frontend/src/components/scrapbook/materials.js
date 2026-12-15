export function art(id, file) {
  if(window.CELEBRATION) return window.CELEBRATION_ASSETS?.[id+'/'+file] || './scrapbook/'+id+'/'+file;
  return (process.env.PUBLIC_URL || '') + '/scrapbook/' + id + '/' + file;
}

export function artBackground(id, file) {
  const path = art(id, file);
  return window.CELEBRATION && path.startsWith('./scrapbook/')
    ? '../scrapbook/' + path.slice('./scrapbook/'.length)
    : path;
}

export function albumVars(id, theme) {
  const c=theme.colors;
  return { '--base':c.background, '--type':c.text, '--ink':c.heading, '--caption':c.caption||c.text, '--accent':c.accent, '--button':c.button, '--border':c.border, '--decoration':c.decoration, '--atmosphere':c.atmosphere||c.background,
    '--flower':'url(' + artBackground('diary','pressed-flower.png') + ')', '--paper':'url(' + artBackground('diary','paper.webp') + ')', '--tape':'url(' + artBackground('diary','tape.svg') + ')',
    '--material':'url("' + artBackground(id,'material.webp') + '")',
    '--setting':'url("' + artBackground(id,'setting.webp') + '")' };
}
