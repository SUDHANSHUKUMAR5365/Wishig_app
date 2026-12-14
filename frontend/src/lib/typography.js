// ─── Typography presets — 25 curated font pairings ───────────────────────────
// Each preset: { id, name, heading, body, caption, description }
// heading/body/caption are Google Font family strings.

export const FONT_PAIRINGS = [
  { id:'cinematic_diary',   name:'Cinematic Diary',    heading:'Caveat',              body:'Cormorant Garamond', caption:'Kalam',           description:'Warm journal meets editorial serif' },
  { id:'cinema_classic',    name:'Cinema Classic',     heading:'Cinzel',              body:'Montserrat',         caption:'Lato',            description:'Dramatic titles with clean body' },
  { id:'secret_letter',     name:'Secret Letter',      heading:'Great Vibes',         body:'Playfair Display',   caption:'EB Garamond',     description:'Romantic calligraphy with classic serif' },
  { id:'cute_dreamland',    name:'Cute Dreamland',     heading:'Fredoka One',         body:'Pacifico',           caption:'Nunito',          description:'Playful and bubbly all the way' },
  { id:'royal_indian',      name:'Royal Indian',       heading:'Cinzel',              body:'Tiro Devanagari Hindi',caption:'Hind',          description:'Regal Latin meets Devanagari grace' },
  { id:'vintage_film',      name:'Vintage Film',       heading:'Special Elite',       body:'Courier Prime',      caption:'Old Standard TT', description:'Typewriter nostalgia' },
  { id:'modern_luxury',     name:'Modern Luxury',      heading:'Cormorant Upright',   body:'Josefin Sans',       caption:'Raleway',         description:'High-fashion editorial' },
  { id:'romantic_garden',   name:'Romantic Garden',    heading:'Dancing Script',      body:'Libre Baskerville',  caption:'Lato',            description:'Flowing script with readable body' },
  { id:'galaxy_dream',      name:'Galaxy Dream',       heading:'Orbitron',            body:'Space Grotesk',      caption:'DM Sans',         description:'Futuristic and cosmic' },
  { id:'golden_anniversary',name:'Golden Anniversary', heading:'Pinyon Script',       body:'Cormorant Garamond', caption:'Cardo',           description:'Timeless elegance for milestones' },
  { id:'birthday_pop',      name:'Birthday Pop',       heading:'Pacifico',            body:'Quicksand',          caption:'Nunito',          description:'Fun and festive' },
  { id:'minimal_editorial', name:'Minimal Editorial',  heading:'DM Serif Display',    body:'Inter',              caption:'DM Sans',         description:'Clean and sophisticated' },
  { id:'boho_diary',        name:'Boho Diary',         heading:'Caveat',              body:'Kalam',              caption:'Patrick Hand',    description:'Casual handwritten throughout' },
  { id:'princess_tale',     name:'Princess Tale',      heading:'Tangerine',           body:'Dancing Script',     caption:'Allura',          description:'Dreamy calligraphy layers' },
  { id:'dark_cinema',       name:'Dark Cinema',        heading:'Cinzel Decorative',   body:'Spectral',           caption:'Forum',           description:'Gothic drama and mystery' },
  { id:'retro_wave',        name:'Retro Wave',         heading:'Abril Fatface',       body:'Special Elite',      caption:'Courier Prime',   description:'Bold retro with typewriter body' },
  { id:'kawaii_world',      name:'Kawaii World',       heading:'Chewy',               body:'Bubblegum Sans',     caption:'Boogaloo',        description:'Maximum cuteness' },
  { id:'ink_and_paper',     name:'Ink & Paper',        heading:'IM Fell English',     body:'Old Standard TT',    caption:'Sorts Mill Goudy',description:'Antique manuscript feel' },
  { id:'neon_future',       name:'Neon Future',        heading:'Orbitron',            body:'Syne',               caption:'Space Grotesk',   description:'Cyberpunk and electric' },
  { id:'floral_romance',    name:'Floral Romance',     heading:'Parisienne',          body:'Raleway',            caption:'Josefin Sans',    description:'Delicate script with airy body' },
  { id:'hindi_celebration', name:'Hindi Celebration',  heading:'Hind',                body:'Mukta',              caption:'Tiro Devanagari Hindi',description:'Vibrant Devanagari celebration' },
  { id:'ocean_breeze',      name:'Ocean Breeze',       heading:'Quicksand',           body:'Nunito',             caption:'Lato',            description:'Light and breezy' },
  { id:'royal_gold',        name:'Royal Gold',         heading:'Playfair Display',    body:'Cormorant Garamond', caption:'EB Garamond',     description:'Opulent and timeless' },
  { id:'storybook',         name:'Storybook',          heading:'Lobster',             body:'Indie Flower',       caption:'Shadows Into Light',description:'Whimsical illustrated book' },
  { id:'midnight_glam',     name:'Midnight Glam',      heading:'Bodoni Moda',         body:'Manrope',            caption:'Figtree',         description:'High-contrast luxury' },
];

// ─── Default pairing per theme id ────────────────────────────────────────────
export const THEME_FONT_DEFAULTS = {
  neon_cyber:        'neon_future',
  royal_gold:        'royal_gold',
  gaming_rgb:        'neon_future',
  kaacha_mango:      'birthday_pop',
  minimal_dark:      'minimal_editorial',
  pink_pastel:       'birthday_pop',
  floral_elegant:    'floral_romance',
  glitter_party:     'kawaii_world',
  cute_cartoon:      'cute_dreamland',
  kaacha_mango_girls:'birthday_pop',
  romantic_red:      'romantic_garden',
  golden_love:       'golden_anniversary',
  memory_lane:       'cinematic_diary',
  sunset_love:       'romantic_garden',
  princess_pink:     'princess_tale',
  galaxy:            'galaxy_dream',
  neon:              'neon_future',
  celebration:       'birthday_pop',
  minimal:           'minimal_editorial',
  ocean_breeze:      'ocean_breeze',
  dark_knight:       'dark_cinema',
  fire_dragon:       'retro_wave',
  arctic_frost:      'galaxy_dream',
  jungle_wild:       'boho_diary',
  retro_wave:        'retro_wave',
  space_commander:   'galaxy_dream',
  thunder_storm:     'dark_cinema',
  samurai:           'cinema_classic',
  crypto_punk:       'neon_future',
  mountain_peak:     'minimal_editorial',
  rose_gold:         'golden_anniversary',
  lavender_dream:    'floral_romance',
  mermaid_teal:      'ocean_breeze',
  candy_pop:         'kawaii_world',
  golden_girl:       'royal_gold',
  cherry_blossom:    'floral_romance',
  unicorn_magic:     'cute_dreamland',
  midnight_diva:     'midnight_glam',
  sunshine_yellow:   'birthday_pop',
  coral_reef:        'birthday_pop',
  emerald_fairy:     'boho_diary',
  blush_marble:      'floral_romance',
  violet_vibes:      'midnight_glam',
  bubblegum:         'kawaii_world',
  silver_jubilee:    'cinema_classic',
  ruby_love:         'secret_letter',
  midnight_romance:  'secret_letter',
  champagne_toast:   'golden_anniversary',
  eternal_bond:      'romantic_garden',
  platinum_years:    'modern_luxury',
  // memory themes
  cinematic:         'cinema_classic',
  film:              'vintage_film',
  letters:           'secret_letter',
  polaroid:          'boho_diary',
  gift:              'birthday_pop',
  movie:             'cinema_classic',
  universe:          'galaxy_dream',
  museum:            'modern_luxury',
  diary:             'cinematic_diary',
};

// ─── Default typography settings for a text slot ─────────────────────────────
export const DEFAULT_TYPOGRAPHY = {
  fontFamily: '',       // '' = use theme default
  fontSize: '',         // '' = use theme default (e.g. '2rem')
  fontWeight: '',       // '' = use theme default
  color: '',            // '' = use theme default
  textAlign: 'center',
  letterSpacing: '0em',
  lineHeight: '1.4',
  italic: false,
  underline: false,
  textShadow: false,
  textOutline: false,
};

// ─── Text slots that can be independently styled ──────────────────────────────
export const TYPOGRAPHY_SLOTS = [
  { id:'heading',      label:'Main Heading',         placeholder:'Happy Birthday' },
  { id:'name',         label:'Recipient Name',        placeholder:'Priya' },
  { id:'message',      label:'Personal Message',      placeholder:'Your heartfelt note...' },
  { id:'caption',      label:'Photo Captions',        placeholder:'A beautiful memory' },
  { id:'opening',      label:'Opening Screen Text',   placeholder:'Tap to open' },
  { id:'password',     label:'Password Screen Text',  placeholder:'Enter PIN' },
  { id:'final',        label:'Final Message',         placeholder:'With love...' },
];

// ─── Get pairing by id ────────────────────────────────────────────────────────
export function getPairing(id) {
  return FONT_PAIRINGS.find(p => p.id === id) || FONT_PAIRINGS[0];
}

// ─── Get default pairing for a theme ─────────────────────────────────────────
export function getThemeDefaultPairing(themeId) {
  const pairingId = THEME_FONT_DEFAULTS[themeId] || 'royal_gold';
  return getPairing(pairingId);
}

// ─── Resolve typography for a slot (merges custom over pairing defaults) ──────
export function resolveTypography(slot, customTypography, themeId) {
  const pairing = getThemeDefaultPairing(themeId);
  const slotCustom = customTypography?.[slot] || {};
  const defaultFamily = slot === 'heading' || slot === 'name' || slot === 'opening'
    ? pairing.heading
    : slot === 'caption'
    ? pairing.caption
    : pairing.body;
  return {
    ...DEFAULT_TYPOGRAPHY,
    fontFamily: defaultFamily,
    ...Object.fromEntries(Object.entries(slotCustom).filter(([,value])=>value!=='')),
  };
}

// ─── Build CSS style object from a typography config ─────────────────────────
export function typographyToStyle(typo) {
  const style = {};
  if (typo.fontFamily) style.fontFamily = JSON.stringify(typo.fontFamily)+', sans-serif';
  if (typo.fontSize)   style.fontSize   = typo.fontSize;
  if (typo.fontWeight) style.fontWeight = typo.fontWeight;
  if (typo.color)      style.color      = typo.color;
  if (typo.textAlign)  style.textAlign  = typo.textAlign;
  if (typo.letterSpacing) style.letterSpacing = typo.letterSpacing;
  if (typo.lineHeight)    style.lineHeight    = typo.lineHeight;
  if (typo.italic)     style.fontStyle  = 'italic';
  if (typo.underline)  style.textDecoration = 'underline';
  if (typo.textShadow) style.textShadow = '0 2px 8px rgba(0,0,0,0.4)';
  if (typo.textOutline) style.WebkitTextStroke = '1px currentColor';
  return style;
}
