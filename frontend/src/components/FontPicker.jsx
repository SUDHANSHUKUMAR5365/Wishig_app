// ─── FontPicker — Canva-style visual font selector ───────────────────────────
// Features: search, category filter, recents, favourites, recommended,
// live preview of the complete, eagerly loaded catalogue.

import { useState, useCallback, useMemo } from 'react';
import { Search, Heart, Clock, Star, X, Check } from 'lucide-react';
import {
  FONT_CATEGORIES, FONT_REGISTRY,
  loadFont, getRecentFonts, addRecentFont,
  getFavouriteFonts, toggleFavouriteFont,
} from '@/lib/fonts';

// ─── Recommended font ids (curated subset) ───────────────────────────────────
const RECOMMENDED_IDS = new Set([
  'great_vibes','dancing_script','pacifico','caveat','cinzel',
  'playfair_display','cormorant_garamond','fredoka_one','nunito',
  'inter','raleway','special_elite','tiro_devanagari','baloo_bhai_2',
  'bodoni_moda','tangerine','indie_flower','lobster','eb_garamond',
]);

// ─── FontRow — renders one font name in its own typeface ─────────────────────
const FontRow = ({ font, selected, favourite, loading, onSelect, onToggleFav }) => {
  const previewSrc=(window.CELEBRATION?'./':(process.env.PUBLIC_URL||'')+'/')+font.previewAsset;

  return (
    <div
      onClick={() => onSelect(font)}
      role="button"
      tabIndex={loading?-1:0}
      aria-pressed={selected}
      aria-busy={loading}
      onKeyDown={event=>{if(!loading&&(event.key==='Enter'||event.key===' ')){event.preventDefault();onSelect(font);}}}
      className={`group flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all select-none ${
        selected
          ? 'bg-[#D4AF37]/20 border border-[#D4AF37]/60'
          : 'hover:bg-white/5 border border-transparent'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Selected indicator */}
        <div className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
          selected ? 'border-[#D4AF37] bg-[#D4AF37]' : 'border-white/20'
        }`}>
          {selected && <Check className="w-2.5 h-2.5 text-[#0A0F1F]" />}
        </div>

        <span className="min-w-0 flex-1">
          <span className="block text-xs text-[#94A3B8] truncate">{font.name}{loading?' · Loading…':''}</span>
          <img src={previewSrc} alt={`${font.name} type sample: ${font.supportedScripts.includes('Devanagari')?'जन्मदिन मुबारक हो':'Happy Birthday'}`} width="360" height="68" loading="eager" decoding="async" className="block w-full max-w-[360px] h-[58px] object-contain object-left" />
        </span>
      </div>

      {/* Favourite toggle */}
      <button
        onClick={e => { e.stopPropagation(); onToggleFav(font.family); }}
        className={`shrink-0 ml-2 p-1 rounded-lg transition-colors ${
          favourite ? 'text-[#D4AF37]' : 'text-white/20 group-hover:text-white/50'
        }`}
        aria-label={favourite ? 'Remove from favourites' : 'Add to favourites'}
      >
        <Heart className="w-3.5 h-3.5" fill={favourite ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
};

// ─── FontPicker ───────────────────────────────────────────────────────────────
export default function FontPicker({ value, onChange, className = '' }) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeTab, setActiveTab] = useState('all'); // all | recent | favourites | recommended
  const [favourites, setFavourites] = useState(() => getFavouriteFonts());
  const [recents, setRecents] = useState(() => getRecentFonts());
  const [loadingFamily,setLoadingFamily]=useState(null);
  const [loadError,setLoadError]=useState('');

  const handleSelect = useCallback(async(font) => {
    if(loadingFamily)return;
    setLoadError('');
    setLoadingFamily(font.family);
    const sample=font.supportedScripts.includes('Devanagari')?'जन्मदिन मुबारक हो':'Happy Birthday';
    const loaded=await loadFont(font.family,400,'normal',sample);
    setLoadingFamily(null);
    if(!loaded){setLoadError(`${font.name} did not load, so it was not applied.`);return;}
    addRecentFont(font.family);
    setRecents(getRecentFonts());
    onChange(font.family);
  }, [onChange,loadingFamily]);

  const handleToggleFav = useCallback((family) => {
    const next = toggleFavouriteFont(family);
    setFavourites(next);
  }, []);

  // Build the displayed list based on tab + category + search
  const displayedFonts = useMemo(() => {
    let pool = FONT_REGISTRY;

    if (activeTab === 'recent') {
      pool = recents.map(f => FONT_REGISTRY.find(u => u.family === f)).filter(Boolean);
    } else if (activeTab === 'favourites') {
      pool = favourites.map(f => FONT_REGISTRY.find(u => u.family === f)).filter(Boolean);
    } else if (activeTab === 'recommended') {
      pool = FONT_REGISTRY.filter(f => RECOMMENDED_IDS.has(f.id));
    } else if (activeCategory !== 'all') {
      pool = FONT_REGISTRY.filter(f => f.category === activeCategory);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      pool = pool.filter(f => f.name.toLowerCase().includes(q));
    }

    return pool;
  }, [activeTab, activeCategory, search, recents, favourites]);

  const tabs = [
    { id: 'all',         label: 'All',         icon: null },
    { id: 'recommended', label: 'Top Picks',   icon: <Star className="w-3 h-3" /> },
    { id: 'recent',      label: 'Recent',      icon: <Clock className="w-3 h-3" /> },
    { id: 'favourites',  label: 'Saved',       icon: <Heart className="w-3 h-3" /> },
  ];

  return (
    <div className={`flex flex-col bg-[#0D1526] border border-white/10 rounded-2xl overflow-hidden ${className}`}>
      {/* Search bar */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search fonts…"
            className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-8 py-2 text-sm text-white placeholder-[#94A3B8] outline-none focus:border-[#D4AF37]/50"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 px-3 pb-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); if (tab.id !== 'all') setActiveCategory('all'); }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
            }`}
          >
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* Category chips — only when on "all" tab */}
      {activeTab === 'all' && (
        <div className="flex gap-1.5 px-3 pb-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveCategory('all')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-xs transition-colors ${
              activeCategory === 'all'
                ? 'bg-[#D4AF37] text-[#0A0F1F] font-bold'
                : 'bg-white/5 text-[#94A3B8] hover:bg-white/10'
            }`}
          >
            All
          </button>
          {FONT_CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors ${
                activeCategory === cat.id
                  ? 'bg-[#D4AF37] text-[#0A0F1F] font-bold'
                  : 'bg-white/5 text-[#94A3B8] hover:bg-white/10'
              }`}
            >
              <span>{cat.emoji}</span>{cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Font list */}
      <div className="px-2 pb-2">
        {loadError && <p className="text-sm text-red-300 px-3 py-2" role="alert">{loadError}</p>}
        {displayedFonts.length === 0 ? (
          <p className="text-center text-[#94A3B8] text-sm py-8">
            {activeTab === 'recent' ? 'No recently used fonts yet.' :
             activeTab === 'favourites' ? 'No saved fonts yet. Tap ♥ to save.' :
             'No fonts match your search.'}
          </p>
        ) : (
          displayedFonts.map(font => (
            <FontRow
              key={font.id}
              font={font}
              selected={value === font.family}
              favourite={favourites.includes(font.family)}
              loading={loadingFamily===font.family}
              onSelect={handleSelect}
              onToggleFav={handleToggleFav}
            />
          ))
        )}
      </div>

      {/* Footer count */}
      <div className="px-3 py-2 border-t border-white/5 text-xs text-[#94A3B8] text-right">
        {displayedFonts.length} font{displayedFonts.length !== 1 ? 's' : ''}
      </div>
    </div>
  );
}
