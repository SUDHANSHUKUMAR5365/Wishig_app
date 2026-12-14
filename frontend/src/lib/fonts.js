// ─── Celebration QR — Font Catalogue ─────────────────────────────────────────
// 100+ Google Fonts, commercially permitted (OFL), organised by category.
// Each entry: { id, name, family, category, weights, variable, preview }
// `family` is the exact CSS font-family string.
// `weights` are the only weights we ever request — keeps payloads small.

export const FONT_CATEGORIES = [
  { id: 'romantic',   label: 'Romantic & Calligraphy', emoji: '💝' },
  { id: 'handwritten',label: 'Handwritten & Diary',    emoji: '✍️' },
  { id: 'cute',       label: 'Cute & Kawaii',          emoji: '🌸' },
  { id: 'cinematic',  label: 'Cinematic & Editorial',  emoji: '🎬' },
  { id: 'elegant',    label: 'Elegant & Luxury',       emoji: '👑' },
  { id: 'vintage',    label: 'Vintage & Retro',        emoji: '📻' },
  { id: 'modern',     label: 'Modern & Minimal',       emoji: '⬜' },
  { id: 'playful',    label: 'Playful & Decorative',   emoji: '🎨' },
  { id: 'hindi',      label: 'Hindi & Devanagari',     emoji: '🇮🇳' },
  { id: 'multilingual',label: 'Multilingual',          emoji: '🌍' },
];

export const FONTS = [
  // ── Romantic & Calligraphy (15) ──────────────────────────────────────────
  { id:'great_vibes',        name:'Great Vibes',         family:'Great Vibes',         category:'romantic',    weights:[400] },
  { id:'dancing_script',     name:'Dancing Script',      family:'Dancing Script',      category:'romantic',    weights:[400,600,700] },
  { id:'parisienne',         name:'Parisienne',          family:'Parisienne',          category:'romantic',    weights:[400] },
  { id:'alex_brush',         name:'Alex Brush',          family:'Alex Brush',          category:'romantic',    weights:[400] },
  { id:'allura',             name:'Allura',              family:'Allura',              category:'romantic',    weights:[400] },
  { id:'pinyon_script',      name:'Pinyon Script',       family:'Pinyon Script',       category:'romantic',    weights:[400] },
  { id:'mrs_saint_delafield',name:'Mrs Saint Delafield', family:'Mrs Saint Delafield', category:'romantic',    weights:[400] },
  { id:'italianno',          name:'Italianno',           family:'Italianno',           category:'romantic',    weights:[400] },
  { id:'tangerine',          name:'Tangerine',           family:'Tangerine',           category:'romantic',    weights:[400,700] },
  { id:'rouge_script',       name:'Rouge Script',        family:'Rouge Script',        category:'romantic',    weights:[400] },
  { id:'lovers_quarrel',     name:'Lovers Quarrel',      family:'Lovers Quarrel',      category:'romantic',    weights:[400] },
  { id:'euphoria_script',    name:'Euphoria Script',     family:'Euphoria Script',     category:'romantic',    weights:[400] },
  { id:'meddon',             name:'Meddon',              family:'Meddon',              category:'romantic',    weights:[400] },
  { id:'qwitcher_grypen',    name:'Qwitcher Grypen',     family:'Qwitcher Grypen',     category:'romantic',    weights:[400,700] },
  { id:'imperial_script',    name:'Imperial Script',     family:'Imperial Script',     category:'romantic',    weights:[400] },

  // ── Handwritten & Diary (15) ─────────────────────────────────────────────
  { id:'caveat',             name:'Caveat',              family:'Caveat',              category:'handwritten', weights:[400,600,700] },
  { id:'kalam',              name:'Kalam',               family:'Kalam',               category:'handwritten', weights:[300,400,700] },
  { id:'patrick_hand',       name:'Patrick Hand',        family:'Patrick Hand',        category:'handwritten', weights:[400] },
  { id:'indie_flower',       name:'Indie Flower',        family:'Indie Flower',        category:'handwritten', weights:[400] },
  { id:'shadows_into_light', name:'Shadows Into Light',  family:'Shadows Into Light',  category:'handwritten', weights:[400] },
  { id:'amatic_sc',          name:'Amatic SC',           family:'Amatic SC',           category:'handwritten', weights:[400,700] },
  { id:'handlee',            name:'Handlee',             family:'Handlee',             category:'handwritten', weights:[400] },
  { id:'just_me_again',      name:'Just Me Again Down Here', family:'Just Me Again Down Here', category:'handwritten', weights:[400] },
  { id:'reenie_beanie',      name:'Reenie Beanie',       family:'Reenie Beanie',       category:'handwritten', weights:[400] },
  { id:'rock_salt',          name:'Rock Salt',           family:'Rock Salt',           category:'handwritten', weights:[400] },
  { id:'gloria_hallelujah',  name:'Gloria Hallelujah',   family:'Gloria Hallelujah',   category:'handwritten', weights:[400] },
  { id:'architects_daughter',name:"Architect's Daughter",family:"Architects Daughter", category:'handwritten', weights:[400] },
  { id:'coming_soon',        name:'Coming Soon',         family:'Coming Soon',         category:'handwritten', weights:[400] },
  { id:'gochi_hand',         name:'Gochi Hand',          family:'Gochi Hand',          category:'handwritten', weights:[400] },
  { id:'permanent_marker',   name:'Permanent Marker',    family:'Permanent Marker',    category:'handwritten', weights:[400] },

  // ── Cute & Kawaii (10) ───────────────────────────────────────────────────
  { id:'fredoka_one',        name:'Fredoka One',         family:'Fredoka One',         category:'cute',        weights:[400] },
  { id:'pacifico',           name:'Pacifico',            family:'Pacifico',            category:'cute',        weights:[400] },
  { id:'bubblegum_sans',     name:'Bubblegum Sans',      family:'Bubblegum Sans',      category:'cute',        weights:[400] },
  { id:'chewy',              name:'Chewy',               family:'Chewy',               category:'cute',        weights:[400] },
  { id:'boogaloo',           name:'Boogaloo',            family:'Boogaloo',            category:'cute',        weights:[400] },
  { id:'lilita_one',         name:'Lilita One',          family:'Lilita One',          category:'cute',        weights:[400] },
  { id:'baloo_2',            name:'Baloo 2',             family:'Baloo 2',             category:'cute',        weights:[400,600,800] },
  { id:'nunito',             name:'Nunito',              family:'Nunito',              category:'cute',        weights:[400,600,700] },
  { id:'quicksand',          name:'Quicksand',           family:'Quicksand',           category:'cute',        weights:[400,500,600,700] },
  { id:'sniglet',            name:'Sniglet',             family:'Sniglet',             category:'cute',        weights:[400,800] },

  // ── Cinematic & Editorial (10) ───────────────────────────────────────────
  { id:'cinzel',             name:'Cinzel',              family:'Cinzel',              category:'cinematic',   weights:[400,600,700] },
  { id:'cormorant_garamond', name:'Cormorant Garamond',  family:'Cormorant Garamond',  category:'cinematic',   weights:[300,400,500,600,700] },
  { id:'playfair_display',   name:'Playfair Display',    family:'Playfair Display',    category:'cinematic',   weights:[400,500,600,700] },
  { id:'eb_garamond',        name:'EB Garamond',         family:'EB Garamond',         category:'cinematic',   weights:[400,500,600,700] },
  { id:'libre_baskerville',  name:'Libre Baskerville',   family:'Libre Baskerville',   category:'cinematic',   weights:[400,700] },
  { id:'dm_serif_display',   name:'DM Serif Display',    family:'DM Serif Display',    category:'cinematic',   weights:[400] },
  { id:'spectral',           name:'Spectral',            family:'Spectral',            category:'cinematic',   weights:[300,400,500,600,700] },
  { id:'bodoni_moda',        name:'Bodoni Moda',         family:'Bodoni Moda',         category:'cinematic',   weights:[400,500,600,700] },
  { id:'gfs_didot',          name:'GFS Didot',           family:'GFS Didot',           category:'cinematic',   weights:[400] },
  { id:'forum',              name:'Forum',               family:'Forum',               category:'cinematic',   weights:[400] },

  // ── Elegant & Luxury (10) ────────────────────────────────────────────────
  { id:'cinzel_decorative',  name:'Cinzel Decorative',   family:'Cinzel Decorative',   category:'elegant',     weights:[400,700,900] },
  { id:'cormorant_upright',  name:'Cormorant Upright',   family:'Cormorant Upright',   category:'elegant',     weights:[300,400,500,600,700] },
  { id:'marcellus',          name:'Marcellus',           family:'Marcellus',           category:'elegant',     weights:[400] },
  { id:'josefin_sans',       name:'Josefin Sans',        family:'Josefin Sans',        category:'elegant',     weights:[300,400,600,700] },
  { id:'raleway',            name:'Raleway',             family:'Raleway',             category:'elegant',     weights:[300,400,500,600,700] },
  { id:'poiret_one',         name:'Poiret One',          family:'Poiret One',          category:'elegant',     weights:[400] },
  { id:'tenor_sans',         name:'Tenor Sans',          family:'Tenor Sans',          category:'elegant',     weights:[400] },
  { id:'alice',              name:'Alice',               family:'Alice',               category:'elegant',     weights:[400] },
  { id:'cardo',              name:'Cardo',               family:'Cardo',               category:'elegant',     weights:[400,700] },
  { id:'sorts_mill_goudy',   name:'Sorts Mill Goudy',    family:'Sorts Mill Goudy',    category:'elegant',     weights:[400] },

  // ── Vintage & Retro (10) ─────────────────────────────────────────────────
  { id:'special_elite',      name:'Special Elite',       family:'Special Elite',       category:'vintage',     weights:[400] },
  { id:'courier_prime',      name:'Courier Prime',       family:'Courier Prime',       category:'vintage',     weights:[400,700] },
  { id:'im_fell_english',    name:'IM Fell English',     family:'IM Fell English',     category:'vintage',     weights:[400] },
  { id:'old_standard_tt',    name:'Old Standard TT',     family:'Old Standard TT',     category:'vintage',     weights:[400,700] },
  { id:'unifraktur_maguntia',name:'UnifrakturMaguntia',  family:'UnifrakturMaguntia',  category:'vintage',     weights:[400] },
  { id:'rye',                name:'Rye',                 family:'Rye',                 category:'vintage',     weights:[400] },
  { id:'arbutus_slab',       name:'Arbutus Slab',        family:'Arbutus Slab',        category:'vintage',     weights:[400] },
  { id:'abril_fatface',      name:'Abril Fatface',       family:'Abril Fatface',       category:'vintage',     weights:[400] },
  { id:'alfa_slab_one',      name:'Alfa Slab One',       family:'Alfa Slab One',       category:'vintage',     weights:[400] },
  { id:'press_start_2p',     name:'Press Start 2P',      family:'Press Start 2P',      category:'vintage',     weights:[400] },

  // ── Modern & Minimal (10) ────────────────────────────────────────────────
  { id:'inter',              name:'Inter',               family:'Inter',               category:'modern',      weights:[300,400,500,600,700] },
  { id:'dm_sans',            name:'DM Sans',             family:'DM Sans',             category:'modern',      weights:[300,400,500,600,700] },
  { id:'outfit',             name:'Outfit',              family:'Outfit',              category:'modern',      weights:[300,400,500,600,700] },
  { id:'plus_jakarta_sans',  name:'Plus Jakarta Sans',   family:'Plus Jakarta Sans',   category:'modern',      weights:[300,400,500,600,700] },
  { id:'space_grotesk',      name:'Space Grotesk',       family:'Space Grotesk',       category:'modern',      weights:[300,400,500,600,700] },
  { id:'syne',               name:'Syne',                family:'Syne',                category:'modern',      weights:[400,500,600,700,800] },
  { id:'manrope',            name:'Manrope',             family:'Manrope',             category:'modern',      weights:[300,400,500,600,700] },
  { id:'urbanist',           name:'Urbanist',            family:'Urbanist',            category:'modern',      weights:[300,400,500,600,700] },
  { id:'figtree',            name:'Figtree',             family:'Figtree',             category:'modern',      weights:[300,400,500,600,700] },
  { id:'geist',              name:'Geist',               family:'Geist',               category:'modern',      weights:[300,400,500,600,700] },
  { id:'poppins',             name:'Poppins',              family:'Poppins',              category:'modern',      weights:[300,400,500,600,700] },

  // ── Playful & Decorative (11) ────────────────────────────────────────────
  { id:'lobster',            name:'Lobster',             family:'Lobster',             category:'playful',     weights:[400] },
  { id:'righteous',          name:'Righteous',           family:'Righteous',           category:'playful',     weights:[400] },
  { id:'bangers',            name:'Bangers',             family:'Bangers',             category:'playful',     weights:[400] },
  { id:'titan_one',          name:'Titan One',           family:'Titan One',           category:'playful',     weights:[400] },
  { id:'luckiest_guy',       name:'Luckiest Guy',        family:'Luckiest Guy',        category:'playful',     weights:[400] },
  { id:'fredoka',            name:'Fredoka',             family:'Fredoka',             category:'playful',     weights:[300,400,500,600,700] },
  { id:'cherry_bomb_one',    name:'Cherry Bomb One',     family:'Cherry Bomb One',     category:'playful',     weights:[400] },
  { id:'shrikhand',          name:'Shrikhand',           family:'Shrikhand',           category:'playful',     weights:[400] },
  { id:'black_ops_one',      name:'Black Ops One',       family:'Black Ops One',       category:'playful',     weights:[400] },
  { id:'boogaloo',           name:'Boogaloo',            family:'Boogaloo',            category:'playful',     weights:[400] },
  { id:'creepster',          name:'Creepster',           family:'Creepster',           category:'playful',     weights:[400] },

  // ── Hindi & Devanagari (4) ───────────────────────────────────────────────
  { id:'tiro_devanagari',    name:'Tiro Devanagari Hindi',family:'Tiro Devanagari Hindi',category:'hindi',    weights:[400] },
  { id:'baloo_bhai_2',       name:'Baloo Bhai 2',        family:'Baloo Bhai 2',        category:'cute',        weights:[400,500,600,700,800] },
  { id:'hind',               name:'Hind',                family:'Hind',                category:'hindi',       weights:[300,400,500,600,700] },
  { id:'mukta',              name:'Mukta',               family:'Mukta',               category:'hindi',       weights:[200,300,400,500,600,700,800] },

  // ── Multilingual (5) ─────────────────────────────────────────────────────
  { id:'noto_sans',          name:'Noto Sans',           family:'Noto Sans',           category:'hindi',       weights:[400,500,600,700] },
  { id:'noto_serif',         name:'Noto Serif',          family:'Noto Serif',          category:'multilingual',weights:[400,500,600,700] },
  { id:'lato',               name:'Lato',                family:'Lato',                category:'multilingual',weights:[300,400,700] },
  { id:'source_sans_3',      name:'Source Sans 3',       family:'Source Sans 3',       category:'multilingual',weights:[300,400,500,600,700] },
  { id:'open_sans',          name:'Open Sans',           family:'Open Sans',           category:'multilingual',weights:[300,400,500,600,700] },

  // ── Extended — fonts used in themes / pairings but not in above 100 ──────
  { id:'orbitron',           name:'Orbitron',            family:'Orbitron',            category:'cinematic',   weights:[400,500,600,700,800,900] },
  { id:'montserrat',         name:'Montserrat',          family:'Montserrat',          category:'modern',      weights:[300,400,500,600,700] },
];

// ─── Deduplicate by family (boogaloo2/3 are aliases — keep unique families) ──
const _seen = new Set();
export const UNIQUE_FONTS = FONTS.filter(f => {
  if (_seen.has(f.family)) return false;
  _seen.add(f.family);
  return true;
});

const scriptFonts = new Set(['Tiro Devanagari Hindi','Hind','Mukta','Noto Sans']);
const monospaceFonts = new Set(['Press Start 2P','Courier Prime','Special Elite']);
const scriptFallbacks = new Set(['Great Vibes','Dancing Script','Parisienne','Alex Brush','Allura','Pinyon Script','Mrs Saint Delafield','Italianno','Tangerine','Rouge Script','Lovers Quarrel','Euphoria Script','Meddon','Qwitcher Grypen','Imperial Script','Caveat','Kalam','Patrick Hand','Indie Flower','Shadows Into Light','Amatic SC','Handlee','Just Me Again Down Here','Reenie Beanie','Rock Salt','Gloria Hallelujah','Architects Daughter','Coming Soon','Gochi Hand','Permanent Marker']);
const serifFallbacks = new Set(['Cinzel','Cormorant Garamond','Playfair Display','EB Garamond','Libre Baskerville','DM Serif Display','Spectral','Bodoni Moda','GFS Didot','Forum','Cinzel Decorative','Cormorant Upright','Marcellus','Tenor Sans','Alice','Cardo','Sorts Mill Goudy','IM Fell English','Old Standard TT','UnifrakturMaguntia','Rye']);

// One source of truth for picker assets and supported text scripts.
export const FONT_REGISTRY = UNIQUE_FONTS.map(font => ({
  ...font,
  assetPath:`fonts/${fontSlug(font.family)}/font.css`,
  availableWeights:[...font.weights],
  availableStyles:['normal'],
  supportedScripts:scriptFonts.has(font.family)?['Latin','Devanagari']:['Latin'],
  category:font.category,
  fallbackFamily:monospaceFonts.has(font.family)?'monospace':scriptFallbacks.has(font.family)?'cursive':serifFallbacks.has(font.family)?'serif':'sans-serif',
  previewAsset:`font-previews/${font.id}.webp`,
}));

// ─── Build Google Fonts URL for a set of font families ───────────────────────
export function buildGoogleFontsUrl(families) {
  if (!families || families.length === 0) return null;
  const unique = [...new Set(families)];
  const params = unique.map(family => {
    const font = UNIQUE_FONTS.find(f => f.family === family);
    if (!font) return null;
    const weights = font.weights.join(';');
    return `family=${encodeURIComponent(family)}:wght@${weights}`;
  }).filter(Boolean);
  if (params.length === 0) return null;
  return `https://fonts.googleapis.com/css2?${params.join('&')}&display=swap`;
}

// ─── Load a local font family and resolve once its face is ready ──────────────
const _loaded = new Set();
const _loading = new Map();
const _stylesheets = new Map();
export function fontSlug(family) {
  return family.toLowerCase().replace(/'/g,'').replace(/ /g,'-');
}
function loadStylesheet(font) {
  if (_stylesheets.has(font.family)) return _stylesheets.get(font.family);
  const promise=new Promise(resolve=>{
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href=(window.CELEBRATION?'./':(process.env.PUBLIC_URL || '')+'/')+font.assetPath;
    link.dataset.fontFamily=font.family;
    link.onload=()=>resolve(true);
    link.onerror=()=>{link.remove();_stylesheets.delete(font.family);resolve(false);};
    document.head.appendChild(link);
  });
  _stylesheets.set(font.family,promise);
  return promise;
}
export function getFontLoadState(family,weight=400,style='normal') {
  const key=`${family}|${weight}|${style}`;
  return _loaded.has(key)?'loaded':_loading.has(key)?'loading':'idle';
}
export function loadFont(family,weight=400,style='normal',sample='Happy Birthday') {
  const font=getFontByFamily(family);
  if (!font) return Promise.resolve(false);
  const requestedWeight=font.availableWeights.includes(Number(weight))?Number(weight):font.availableWeights.reduce((a,b)=>Math.abs(b-weight)<Math.abs(a-weight)?b:a,font.availableWeights[0]);
  const key=`${family}|${requestedWeight}|${style}`;
  if (_loaded.has(key)) return Promise.resolve(true);
  if (_loading.has(key)) return _loading.get(key);
  const promise=(async()=>{
    try {
      if (!await loadStylesheet(font)) return false;
      const faces=await document.fonts.load(`${style} ${requestedWeight} 16px "${family}"`,sample || 'Happy Birthday');
      const ready=faces.some(face=>face.family.toLowerCase()===family.toLowerCase()&&face.status==='loaded');
      if (ready) _loaded.add(key);
      return ready;
    } catch { return false; }
    finally { _loading.delete(key); }
  })();
  _loading.set(key,promise);
  return promise;
}
export function loadFonts(families){return Promise.all(families.map(family=>typeof family==='string'?loadFont(family):loadFont(family.family,family.weight||400,family.style||'normal',family.sample||'Happy Birthday')));}

// ─── Get font object by family name ──────────────────────────────────────────
export function getFontByFamily(family) {
  return FONT_REGISTRY.find(f => f.family === family) || null;
}

// ─── Get fonts by category ────────────────────────────────────────────────────
export function getFontsByCategory(categoryId) {
  return FONT_REGISTRY.filter(f => f.category === categoryId);
}

// ─── localStorage keys for recents / favourites ───────────────────────────────
const LS_RECENTS = 'cqr_font_recents';
const LS_FAVS    = 'cqr_font_favs';
const MAX_RECENTS = 8;

export function getRecentFonts() {
  try { return JSON.parse(localStorage.getItem(LS_RECENTS) || '[]'); } catch { return []; }
}
export function addRecentFont(family) {
  const prev = getRecentFonts().filter(f => f !== family);
  const next = [family, ...prev].slice(0, MAX_RECENTS);
  try { localStorage.setItem(LS_RECENTS, JSON.stringify(next)); } catch {}
}
export function getFavouriteFonts() {
  try { return JSON.parse(localStorage.getItem(LS_FAVS) || '[]'); } catch { return []; }
}
export function toggleFavouriteFont(family) {
  const favs = getFavouriteFonts();
  const next = favs.includes(family) ? favs.filter(f => f !== family) : [...favs, family];
  try { localStorage.setItem(LS_FAVS, JSON.stringify(next)); } catch {}
  return next;
}
