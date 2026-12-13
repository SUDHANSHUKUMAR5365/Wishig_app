// ─── TypographyPanel — independent per-slot typography controls ───────────────
// Provides font family, size, weight, color, alignment, spacing,
// italic, underline, shadow, outline, and reset-to-default.

import { useEffect, useState } from 'react';
import { RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import FontPicker from '@/components/FontPicker';
import { TYPOGRAPHY_SLOTS, DEFAULT_TYPOGRAPHY, resolveTypography, typographyToStyle } from '@/lib/typography';
import { loadFont } from '@/lib/fonts';

// ─── Colour swatches ──────────────────────────────────────────────────────────
const SWATCHES = [
  '#FFFFFF','#F8F8F8','#D4AF37','#FFD700','#FF6B6B','#FF69B4',
  '#A78BFA','#60A5FA','#34D399','#FB923C','#0A0F1F','#1E293B',
];

const FONT_SIZES = ['0.75rem','0.875rem','1rem','1.125rem','1.25rem','1.5rem','1.75rem','2rem','2.5rem','3rem','3.5rem','4rem'];
const FONT_WEIGHTS = [
  { label: 'Thin',       value: '100' },
  { label: 'Light',      value: '300' },
  { label: 'Regular',    value: '400' },
  { label: 'Medium',     value: '500' },
  { label: 'SemiBold',   value: '600' },
  { label: 'Bold',       value: '700' },
  { label: 'ExtraBold',  value: '800' },
];
const ALIGNMENTS = [
  { value: 'left',   icon: '⬅' },
  { value: 'center', icon: '↔' },
  { value: 'right',  icon: '➡' },
];

// ─── SlotEditor — controls for one text slot ─────────────────────────────────
const SlotEditor = ({ slot, typo, themeId, previewText, onChange }) => {
  const [showPicker, setShowPicker] = useState(false);
  const resolved = resolveTypography(slot.id, { [slot.id]: typo }, themeId);

  const update = (key, val) => onChange({ ...typo, [key]: val });
  const reset  = () => onChange({});

  const previewStyle = {
    ...typographyToStyle(resolved),
    fontSize: resolved.fontSize || '1.1rem',
    padding: '10px 14px',
    borderRadius: '10px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    wordBreak: 'break-word',
    minHeight: 44,
  };

  // Load font for live preview
  useEffect(()=>{loadFont(resolved.fontFamily);},[resolved.fontFamily]);

  return (
    <div className="space-y-3">
      {/* Live preview */}
      <div style={previewStyle}>
        {previewText || slot.placeholder}
      </div>

      {/* Font family */}
      <div>
        <label className="text-[#94A3B8] text-xs block mb-1">Font Family</label>
        <button
          onClick={() => setShowPicker(p => !p)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm hover:bg-white/8 transition-colors"
          style={{ fontFamily: resolved.fontFamily ? `'${resolved.fontFamily}', sans-serif` : 'inherit' }}
        >
          <span>{resolved.fontFamily || 'Theme Default'}</span>
          {showPicker ? <ChevronUp className="w-4 h-4 text-[#94A3B8]" /> : <ChevronDown className="w-4 h-4 text-[#94A3B8]" />}
        </button>
        {showPicker && (
          <FontPicker
            value={resolved.fontFamily}
            onChange={family => { update('fontFamily', family); setShowPicker(false); }}
            previewText={previewText || slot.placeholder}
            className="mt-2"
          />
        )}
      </div>

      {/* Size + Weight row */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[#94A3B8] text-xs block mb-1">Size</label>
          <select
            value={typo?.fontSize || ''}
            onChange={e => update('fontSize', e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm outline-none"
          >
            <option value="">Theme Default</option>
            {FONT_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[#94A3B8] text-xs block mb-1">Weight</label>
          <select
            value={typo?.fontWeight || ''}
            onChange={e => update('fontWeight', e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm outline-none"
          >
            <option value="">Theme Default</option>
            {FONT_WEIGHTS.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
          </select>
        </div>
      </div>

      {/* Color */}
      <div>
        <label className="text-[#94A3B8] text-xs block mb-1">Color</label>
        <div className="flex items-center gap-2 flex-wrap">
          {SWATCHES.map(c => (
            <button
              key={c}
              onClick={() => update('color', c)}
              className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
              style={{
                background: c,
                borderColor: typo?.color === c ? '#D4AF37' : 'transparent',
                boxShadow: c === '#FFFFFF' ? 'inset 0 0 0 1px rgba(0,0,0,0.2)' : 'none',
              }}
              title={c}
            />
          ))}
          <input
            type="color"
            value={typo?.color || '#FFFFFF'}
            onChange={e => update('color', e.target.value)}
            className="w-6 h-6 rounded-full cursor-pointer border-0 bg-transparent"
            title="Custom color"
          />
        </div>
      </div>

      {/* Alignment */}
      <div>
        <label className="text-[#94A3B8] text-xs block mb-1">Alignment</label>
        <div className="flex gap-2">
          {ALIGNMENTS.map(a => (
            <button
              key={a.value}
              onClick={() => update('textAlign', a.value)}
              className={`flex-1 py-1.5 rounded-lg text-sm transition-colors ${
                (typo?.textAlign || 'center') === a.value
                  ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40'
                  : 'bg-white/5 text-[#94A3B8] hover:bg-white/10'
              }`}
            >
              {a.icon}
            </button>
          ))}
        </div>
      </div>

      {/* Letter spacing + Line height */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[#94A3B8] text-xs block mb-1">Letter Spacing</label>
          <select
            value={typo?.letterSpacing || '0em'}
            onChange={e => update('letterSpacing', e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm outline-none"
          >
            {['-0.05em','-0.02em','0em','0.02em','0.05em','0.1em','0.15em','0.2em'].map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[#94A3B8] text-xs block mb-1">Line Height</label>
          <select
            value={typo?.lineHeight || '1.4'}
            onChange={e => update('lineHeight', e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm outline-none"
          >
            {['1','1.2','1.4','1.6','1.8','2','2.4'].map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Style toggles */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'italic',      label: 'Italic',   style: { fontStyle: 'italic' } },
          { key: 'underline',   label: 'Underline', style: { textDecoration: 'underline' } },
          { key: 'textShadow',  label: 'Shadow',   style: {} },
          { key: 'textOutline', label: 'Outline',  style: {} },
        ].map(({ key, label, style }) => (
          <button
            key={key}
            onClick={() => update(key, !typo?.[key])}
            className={`px-3 py-1 rounded-lg text-xs transition-colors ${
              typo?.[key]
                ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40'
                : 'bg-white/5 text-[#94A3B8] hover:bg-white/10'
            }`}
            style={style}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Reset */}
      <button
        onClick={reset}
        className="flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white transition-colors"
      >
        <RotateCcw className="w-3 h-3" /> Reset to theme default
      </button>
    </div>
  );
};

// ─── TypographyPanel ──────────────────────────────────────────────────────────
export default function TypographyPanel({ typography = {}, themeId, previewText, onChange }) {
  const [activeSlot, setActiveSlot] = useState(TYPOGRAPHY_SLOTS[0].id);

  const slot = TYPOGRAPHY_SLOTS.find(s => s.id === activeSlot);
  const slotTypo = typography[activeSlot] || {};

  const handleSlotChange = (newTypo) => {
    onChange({ ...typography, [activeSlot]: newTypo });
  };

  return (
    <div className="space-y-4">
      {/* Slot selector */}
      <div className="flex gap-1.5 flex-wrap">
        {TYPOGRAPHY_SLOTS.map(s => (
          <button
            key={s.id}
            onClick={() => setActiveSlot(s.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
              activeSlot === s.id
                ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40'
                : 'bg-white/5 text-[#94A3B8] hover:bg-white/10 border border-transparent'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Active slot editor */}
      {slot && (
        <SlotEditor
          key={activeSlot}
          slot={slot}
          typo={slotTypo}
          themeId={themeId}
          previewText={previewText}
          onChange={handleSlotChange}
        />
      )}
    </div>
  );
}
