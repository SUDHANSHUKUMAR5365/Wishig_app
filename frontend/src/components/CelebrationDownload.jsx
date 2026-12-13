import { useState, useCallback } from 'react';
import { Download, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import { buildGoogleFontsUrl } from '@/lib/fonts';
import { resolveTypography, TYPOGRAPHY_SLOTS } from '@/lib/typography';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// ─── Collect only the font families actually used in this event ─────────────────
function collectUsedFonts(event) {
  const typo = event?.typography || {};
  const themeId = event?.theme || 'royal_gold';
  const families = new Set();
  TYPOGRAPHY_SLOTS.forEach(slot => {
    const r = resolveTypography(slot.id, typo, themeId);
    if (r.fontFamily) families.add(r.fontFamily);
  });
  return [...families];
}

// ─── Build per-slot CSS from event typography ───────────────────────────────────
function buildSlotCss(event) {
  const typo = event?.typography || {};
  const themeId = event?.theme || 'royal_gold';
  return TYPOGRAPHY_SLOTS.map(slot => {
    const r = resolveTypography(slot.id, typo, themeId);
    const rules = [
      r.fontFamily && `font-family:'${r.fontFamily}',sans-serif`,
      r.fontSize   && `font-size:${r.fontSize}`,
      r.fontWeight && `font-weight:${r.fontWeight}`,
      r.color      && `color:${r.color}`,
      r.textAlign  && `text-align:${r.textAlign}`,
      r.letterSpacing && `letter-spacing:${r.letterSpacing}`,
      r.lineHeight    && `line-height:${r.lineHeight}`,
      r.italic     && 'font-style:italic',
      r.underline  && 'text-decoration:underline',
    ].filter(Boolean).join(';');
    return `.typo-${slot.id}{${rules}}`;
  }).join('\n  ');
}

// ─── Fetch a URL and return a base64 data-URI ─────────────────────────────────
async function toDataUri(url, onProgress) {
  if (!url || typeof url !== 'string') return null;
  // Only proxy Cloudinary URLs — skip external CDNs and data URIs
  if (url.startsWith('data:')) return url;
  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (!resp.ok) return url; // fall back to original URL if fetch fails
    const blob = await resp.blob();
    onProgress?.();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url; // fall back gracefully
  }
}

// ─── Collect all media URLs from an event object ─────────────────────────────
function collectMediaUrls(event) {
  const urls = new Set();
  const add = (u) => { if (u && typeof u === 'string' && !u.startsWith('data:')) urls.add(u); };
  add(event.song_url);
  add(event.voice_message_url);
  add(event.video_url);
  add(event.custom_background_url);
  (event.photos || []).forEach(p => { add(p.url); add(p.sticker_url); });
  (event.timeline || []).forEach(t => add(t.image_url));
  return [...urls];
}

// ─── Build the offline HTML document ─────────────────────────────────────────
function buildOfflineHtml(event, mediaMap, wish) {
  const theme = event.theme || 'royal_gold';
  const memoryTheme = event.memory_theme || 'polaroid';
  const personName = event.person_name || '';
  const occasion = event.occasion_type === 'birthday' ? 'Happy Birthday'
    : event.occasion_type === 'anniversary' ? 'Happy Anniversary'
    : event.custom_occasion || 'Congratulations';

  // Inline the event data with media replaced by data URIs
  const offlineEvent = JSON.parse(JSON.stringify(event));
  const replace = (obj, key) => { if (obj[key] && mediaMap[obj[key]]) obj[key] = mediaMap[obj[key]]; };
  replace(offlineEvent, 'song_url');
  replace(offlineEvent, 'voice_message_url');
  replace(offlineEvent, 'video_url');
  replace(offlineEvent, 'custom_background_url');
  (offlineEvent.photos || []).forEach(p => { replace(p, 'url'); replace(p, 'sticker_url'); });
  (offlineEvent.timeline || []).forEach(t => replace(t, 'image_url'));

  const photos = (offlineEvent.photos || []).filter(p => p.url);
  const note = offlineEvent.special_note || '';
  const cards = (offlineEvent.scratch_cards || []).filter(c => c.back);

  // Photo gallery HTML
  const photoHtml = photos.length ? `
    <section class="section">
      <h2 class="section-title">📸 Memories</h2>
      <div class="photo-grid">
        ${photos.map((p, i) => `
          <figure class="photo-card">
            <img src="${p.sticker_url || p.url}" alt="Memory ${i + 1}" loading="lazy"/>
            ${p.caption ? `<figcaption>${p.caption}</figcaption>` : ''}
          </figure>`).join('')}
      </div>
    </section>` : '';

  // Scratch cards HTML (already revealed offline)
  const cardsHtml = cards.length ? `
    <section class="section">
      <h2 class="section-title">✨ Scratch Cards</h2>
      <div class="cards-grid">
        ${cards.map(c => `
          <div class="scratch-card">
            <p class="card-front">${c.front || 'Memory'}</p>
            <p class="card-back">${c.back}</p>
          </div>`).join('')}
      </div>
    </section>` : '';

  // Note HTML
  const noteHtml = note ? `
    <section class="section">
      <h2 class="section-title">💝 A Message For You</h2>
      <div class="love-letter typo-message">${note.replace(/\n/g, '<br/>')}</div>
    </section>` : '';

  // Wish HTML
  const wishHtml = wish ? `
    <section class="section">
      <h2 class="section-title">🌟 Your Wish</h2>
      <div class="wish-box">"${wish}"</div>
    </section>` : '';

  // Video HTML
  const videoHtml = offlineEvent.video_url ? `
    <section class="section">
      <h2 class="section-title">🎬 Video</h2>
      <video controls class="video-player" src="${offlineEvent.video_url}"></video>
    </section>` : '';

  // Song HTML
  const songHtml = offlineEvent.song_url ? `
    <div class="music-bar">
      🎵 Background Music
      <audio controls src="${offlineEvent.song_url}" style="margin-left:12px;vertical-align:middle;"></audio>
    </div>` : '';

  const exportDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  // Font link — only the fonts actually used in this event
  const fontUrl = buildGoogleFontsUrl(collectUsedFonts(event));
  const fontLink = fontUrl ? `<link rel="stylesheet" href="${fontUrl}"/>` : '';
  const slotCss = buildSlotCss(event);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${occasion}, ${personName}! — Celebration QR</title>
${fontLink}
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',system-ui,sans-serif;background:#0A0F1F;color:#fff;min-height:100vh;padding:0 0 60px}
  .hero{text-align:center;padding:60px 20px 40px;background:linear-gradient(135deg,#0A0F1F,#131B2F)}
  .hero h1{font-size:clamp(2rem,6vw,3.5rem);color:#D4AF37;margin-bottom:8px;}
  .hero h2{font-size:clamp(1.4rem,4vw,2.2rem);color:#fff;opacity:.9}
  .hero .meta{margin-top:16px;color:#94A3B8;font-size:.85rem}
  .offline-badge{display:inline-block;margin-top:12px;padding:4px 14px;border-radius:20px;background:#D4AF37;color:#0A0F1F;font-size:.75rem;font-weight:700;letter-spacing:.05em}
  .music-bar{position:sticky;top:0;z-index:100;background:#131B2F;border-bottom:1px solid #D4AF37;padding:10px 20px;font-size:.85rem;color:#D4AF37;display:flex;align-items:center;flex-wrap:wrap;gap:8px}
  .section{max-width:900px;margin:40px auto;padding:0 20px}
  .section-title{font-size:1.3rem;color:#D4AF37;margin-bottom:20px;}
  .photo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}
  .photo-card{background:#131B2F;border-radius:12px;overflow:hidden;border:1px solid rgba(212,175,55,.2)}
  .photo-card img{width:100%;aspect-ratio:1;object-fit:cover;display:block}
  .photo-card figcaption{padding:8px 12px;font-size:.8rem;color:#94A3B8;text-align:center}
  .cards-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px}
  .scratch-card{background:linear-gradient(135deg,#D4AF37,#B8860B);border-radius:12px;padding:20px;text-align:center}
  .card-front{font-size:.8rem;color:rgba(0,0,0,.6);margin-bottom:8px;font-style:italic}
  .card-back{font-size:1rem;color:#0A0F1F;font-weight:600;line-height:1.4}
  .love-letter{background:#131B2F;border:1px solid rgba(212,175,55,.3);border-radius:12px;padding:28px;font-size:1.05rem;line-height:1.8;color:#e2e8f0;transform:rotate(-.5deg)}
  .wish-box{background:linear-gradient(135deg,rgba(212,175,55,.15),rgba(212,175,55,.05));border:1px solid rgba(212,175,55,.4);border-radius:12px;padding:24px;font-size:1.2rem;color:#D4AF37;text-align:center;font-style:italic}
  .video-player{width:100%;border-radius:12px;max-height:480px;background:#000}
  .footer{text-align:center;padding:40px 20px 20px;color:#475569;font-size:.8rem}
  .footer a{color:#D4AF37;text-decoration:none}
  @media(max-width:480px){.photo-grid{grid-template-columns:repeat(2,1fr)}.cards-grid{grid-template-columns:1fr}}
  /* Per-slot typography from creator's settings */
  ${slotCss}
</style>
</head>
<body>
<div class="hero">
  <h1 class="typo-heading">${occasion}</h1>
  <h2 class="typo-name">${personName}!</h2>
  <p class="meta">Memory Theme: ${memoryTheme} · Theme: ${theme}</p>
  <span class="offline-badge">📥 Offline Copy — Downloaded ${exportDate}</span>
</div>
${songHtml}
${cardsHtml}
${photoHtml}
${noteHtml}
${wishHtml}
${videoHtml}
<footer class="footer">
  <p>This celebration was created with <a href="https://celebration-qr-frontend.onrender.com">Celebration QR</a>.</p>
  <p style="margin-top:6px">This offline copy works without internet access, even after the original link expires.</p>
</footer>
</body>
</html>`;
}

// ─── CelebrationDownload ──────────────────────────────────────────────────────
export default function CelebrationDownload({ event, token, wish }) {
  const [phase, setPhase] = useState('idle'); // idle | fetching | embedding | done | error
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);

  const download = useCallback(async () => {
    if (phase !== 'idle' && phase !== 'error') return;
    setPhase('fetching');
    setProgress(0);

    try {
      // 1. Get a signed download token from the backend
      let downloadToken;
      try {
        const { data } = await axios.post(
          `${API}/events/${event.id}/download-token`,
          { event_id: event.id, grant: token || null },
          token ? { headers: { Authorization: `Bearer ${token}` } } : {}
        );
        downloadToken = data.token;
      } catch (err) {
        if (err.response?.status === 403) {
          toast.error('Download not permitted for this celebration.');
          setPhase('error');
          return;
        }
        throw err;
      }

      // 2. Fetch the verified event data
      const { data: verifiedEvent } = await axios.get(
        `${API}/events/${event.id}/download?token=${downloadToken}`
      );

      // 3. Collect all media URLs and embed as base64
      setPhase('embedding');
      const urls = collectMediaUrls(verifiedEvent);
      setTotal(urls.length);
      let done = 0;

      const mediaMap = {};
      // Process in small batches to avoid memory spikes with 25 photos
      const BATCH = 4;
      for (let i = 0; i < urls.length; i += BATCH) {
        const batch = urls.slice(i, i + BATCH);
        const results = await Promise.all(
          batch.map(url => toDataUri(url, () => { done++; setProgress(done); }))
        );
        batch.forEach((url, j) => { if (results[j]) mediaMap[url] = results[j]; });
      }

      // 4. Build the HTML
      const html = buildOfflineHtml(verifiedEvent, mediaMap, wish);

      // 5. Trigger download
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `celebration-${(verifiedEvent.person_name || 'memory').replace(/\s+/g, '-').toLowerCase()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);

      setPhase('done');
      toast.success('Celebration downloaded! Open the HTML file to view it offline.');
    } catch (err) {
      console.error('Download failed:', err);
      setPhase('error');
      toast.error('Download failed. Please try again.');
    }
  }, [event, token, wish, phase]);

  const label = {
    idle: 'Download Celebration',
    fetching: 'Preparing…',
    embedding: total > 0 ? `Embedding media ${progress}/${total}…` : 'Embedding…',
    done: 'Downloaded!',
    error: 'Retry Download',
  }[phase];

  const Icon = phase === 'done' ? CheckCircle
    : phase === 'error' ? AlertCircle
    : (phase === 'fetching' || phase === 'embedding') ? Loader2
    : Download;

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        onClick={download}
        disabled={phase === 'fetching' || phase === 'embedding' || phase === 'done'}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all disabled:opacity-60"
        style={{
          background: phase === 'done' ? '#16a34a' : phase === 'error' ? '#dc2626' : 'linear-gradient(135deg,#D4AF37,#B8860B)',
          color: '#0A0F1F',
        }}
      >
        <Icon className={`w-4 h-4 ${(phase === 'fetching' || phase === 'embedding') ? 'animate-spin' : ''}`} />
        {label}
      </button>
      {(phase === 'fetching' || phase === 'embedding') && total > 0 && (
        <div className="w-48 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#D4AF37] transition-all duration-300"
            style={{ width: `${Math.round((progress / total) * 100)}%` }}
          />
        </div>
      )}
      {phase === 'idle' && (
        <p className="text-xs text-center max-w-xs" style={{ color: '#94A3B8' }}>
          Save this celebration as an offline HTML file. Works without internet, even after the link expires.
          Note: offline exports are not password-protected.
        </p>
      )}
    </div>
  );
}
