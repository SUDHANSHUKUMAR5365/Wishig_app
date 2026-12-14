import {loadingMessages,loadingLocales} from './loadingMessages';

const descriptions = [
  ['teddy-gift','animals',['gift','polaroid','diary'],0],['bunny-cloud','animals',['universe','diary','letters'],1],
  ['panda-wrap','animals',['gift','polaroid','museum'],2],['penguin-photos','animals',['polaroid','film','museum'],3],
  ['cat-cake','animals',['gift','diary','polaroid'],4],['puppy-flowers','animals',['letters','diary','museum'],5],
  ['hamster-wheel','animals',['gift','cinematic','movie'],6],['elephant-bubbles','animals',['letters','universe','polaroid'],7],
  ['birthday-cake','celebration',['gift','polaroid','movie'],8],['walking-gift','celebration',['gift','museum','diary'],9],
  ['balloons','celebration',['gift','polaroid','cinematic'],10],['sealed-envelope','celebration',['letters','diary','cinematic'],11],
  ['polaroid-camera','celebration',['polaroid','film','movie'],12],['opening-diary','celebration',['diary','museum','film'],13],
  ['moon-stars','magical',['universe','cinematic','movie'],14],['cloud-heart-rain','magical',['universe','letters','diary'],15],
  ['astronaut-stars','magical',['universe','cinematic','film'],16],['blooming-flower','magical',['museum','diary','letters'],17],
  ['butterfly-message','magical',['museum','letters','polaroid'],18],['magic-wand','magical',['universe','cinematic','gift'],19],
];

export const loadingStickerRegistry = descriptions.map(([id,category,themes,index])=>({
  id,category,themes,
  src:`/loading/stickers/${id}.svg`,
  fallback:`/loading/stickers/${id}.svg`,
  reactions:['wave','wake','sparkle','tumble'],
  messages:Object.fromEntries(loadingLocales.map(locale=>[locale,loadingMessages[locale][index]])),
  progressStyle:['gift','sleep','ribbon','collect','bake','bloom','spin','bubble','candle','ribbon','inflate','seal','print','page','glow','rain','collect','bloom','deliver','sparkle'][index],
}));

const recentKey='cqr_recent_loading_stickers_v1';
export function selectLoadingSticker(theme='') {
  let recent='';try{recent=sessionStorage.getItem(recentKey)||'';}catch{}
  const matches=loadingStickerRegistry.filter(sticker=>sticker.themes.includes(theme));
  const options=(matches.length?matches:loadingStickerRegistry).filter(sticker=>sticker.id!==recent);
  const sticker=options[Math.floor(Math.random()*options.length)]||loadingStickerRegistry[0];
  try{sessionStorage.setItem(recentKey,sticker.id);}catch{}
  return sticker;
}
