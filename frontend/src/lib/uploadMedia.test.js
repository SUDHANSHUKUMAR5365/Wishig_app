jest.mock('axios',()=>({__esModule:true,default:{}}));
import {MEDIA_LIMITS,cloudinaryThumbnailURL,validateMediaFile} from './uploadMedia';
import {loadingMessages} from './loadingMessages';
import {loadingStickerRegistry,selectLoadingSticker} from './loadingStickerRegistry';

describe('media upload safeguards',()=>{
  test('enforces per-kind size and browser file-type limits',()=>{
    expect(()=>validateMediaFile(new File(['x'],'a.png',{type:'image/png'}),'photos')).not.toThrow();
    expect(()=>validateMediaFile(new File(['x'],'a.txt',{type:'text/plain'}),'photos')).toThrow(/format is not supported/i);
    const oversized=new File([new Uint8Array(MEDIA_LIMITS.photos+1)],'large.jpg',{type:'image/jpeg'});
    expect(()=>validateMediaFile(oversized,'photos')).toThrow(/10 MB limit/i);
  });
  test('keeps the original source intact and derives bounded Cloudinary thumbnails',()=>{
    const source='https://res.cloudinary.com/demo/image/upload/v123/celebration-qr/photos/a.webp';
    expect(cloudinaryThumbnailURL(source)).toBe('https://res.cloudinary.com/demo/image/upload/c_limit,w_480,h_480,f_auto,q_auto/v123/celebration-qr/photos/a.webp');
    expect(cloudinaryThumbnailURL('/local.jpg')).toBe('/local.jpg');
  });
});

describe('loading sticker pack',()=>{
  test('has twenty distinct real SVG assets with theme matches',()=>{
    expect(loadingStickerRegistry).toHaveLength(20);
    expect(new Set(loadingStickerRegistry.map(item=>item.id)).size).toBe(20);
    loadingStickerRegistry.forEach(item=>{expect(item.src).toMatch(/^\/loading\/stickers\/.+\.svg$/);expect(item.themes.length).toBeGreaterThan(0);});
  });
  test('provides thirty messages in English, Hindi, and Hinglish',()=>{
    for(const locale of ['en','hi','hinglish'])expect(loadingMessages[locale]).toHaveLength(30);
  });
  test('chooses a theme-compatible sticker and avoids repeating the previous one',()=>{
    sessionStorage.clear();
    const first=selectLoadingSticker('universe');
    expect(first.themes).toContain('universe');
    const second=selectLoadingSticker('universe');
    expect(second.id).not.toBe(first.id);
  });
});
