import MemoryScene from '@/components/MemoryScene';
import {resolveCelebration} from '@/lib/celebrationStyle';
import CelebrationStudio from '@/components/cake/CelebrationStudio';
import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft, ChevronRight, User, Calendar, Image, Video,
  MessageSquare, Mic, Music, Palette, Check, Loader2, Upload,
  X, Sparkles, Copy, ExternalLink, Heart, Wand2,
  Play, Pause, Gamepad2, GripVertical, ToggleLeft, ToggleRight, Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { art } from '@/components/scrapbook/materials';
import { memoryThemes } from '@/lib/memoryThemes';
import { FREE_GAMES } from '@/lib/themes';
import { QRCodeSVG } from 'qrcode.react';
import axios from 'axios';
import { useAuth } from '@/lib/auth';
import TypographyPanel from '@/components/TypographyPanel';
import { Type } from 'lucide-react';
import useMediaUploadQueue from '@/hooks/useMediaUploadQueue';
import UploadQueuePanel from '@/components/UploadQueuePanel';
import { cloudinaryThumbnailURL, prepareStickerInput, validateMediaFile } from '@/lib/uploadMedia';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const APP_URL = process.env.REACT_APP_FRONTEND_URL || window.location.origin;

const FREE_PHOTO_LIMIT = 4;
const PREMIUM_PHOTO_LIMIT = 25;

// ─── Game registry — single source of truth for available games ───────────────
// To add a new game: add one entry here. Nothing else needs changing.
const GAME_REGISTRY = [
  {
    id: 'balloon_pop',
    label: 'Balloon Pop',
    emoji: '🎈',
    description: 'Pop all balloons to unlock rewards',
    hasDifficulty: true,
    defaultSettings: { balloon_count: 15, target_score: 15 },
    settingsFields: [
      { key: 'balloon_count', label: 'Balloon count', type: 'number', min: 5, max: 20, default: 15 },
      { key: 'target_score', label: 'Target score', type: 'number', min: 5, max: 20, default: 15 },
    ],
  },
  {
    id: 'lucky_gift',
    label: 'Lucky Gift Box',
    emoji: '🎁',
    description: 'Find the winning gift box',
    hasDifficulty: false,
    defaultSettings: { box_count: 9, winning_message: 'You found the gift! 🎉' },
    settingsFields: [
      { key: 'box_count', label: 'Number of boxes', type: 'number', min: 4, max: 16, default: 9 },
      { key: 'winning_message', label: 'Winning message', type: 'text', default: 'You found the gift! 🎉' },
    ],
  },
  {
    id: 'catch_cake',
    label: 'Catch The Cake',
    emoji: '🎂',
    description: 'Catch falling cakes with a basket',
    hasDifficulty: true,
    defaultSettings: { target_score: 10 },
    settingsFields: [
      { key: 'target_score', label: 'Target score', type: 'number', min: 5, max: 30, default: 10 },
    ],
  },
  {
    id: 'cake_decoration',
    label: 'Cake Decoration',
    emoji: '🍰',
    description: 'Drag & drop decorations onto the cake',
    hasDifficulty: false,
    defaultSettings: {},
  },
  {
    id: 'memory_match',
    label: 'Memory Match',
    emoji: '🃏',
    description: 'Match pairs of cards to win',
    hasDifficulty: true,
    defaultSettings: { completion_message: 'Amazing memory! 🌟', photos: [] },
    settingsFields: [
      { key: 'completion_message', label: 'Completion message', type: 'text', default: 'Amazing memory! 🌟' },
    ],
  },
  {
    id: 'birthday_quiz',
    label: 'Birthday Quiz',
    emoji: '❓',
    description: 'Answer fun questions about the birthday person',
    hasDifficulty: false,
    defaultSettings: { questions: [] },
  },
];

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: '🟢 Easy' },
  { value: 'medium', label: '🟡 Medium' },
  { value: 'hard', label: '🔴 Hard' },
];

// Build default games_config from registry
const defaultGamesConfig = () =>
  Object.fromEntries(
    GAME_REGISTRY.map((g, i) => [
      g.id,
      { enabled: false, order: i, difficulty: 'medium', settings: { ...g.defaultSettings } },
    ])
  );

// ─── SongPreview ──────────────────────────────────────────────────────────────
const SongPreview = ({ songUrl }) => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onMeta = () => setDuration(a.duration);
    const onTime = () => setProgress((a.currentTime / a.duration) * 100 || 0);
    const onEnd = () => { setIsPlaying(false); setProgress(0); };
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnd);
    a.load();
    return () => {
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnd);
    };
  }, [songUrl]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) { a.pause(); } else { a.play().catch(() => {}); }
    setIsPlaying(!isPlaying);
  };

  const seek = (e) => {
    const a = audioRef.current;
    if (!a || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  };

  return (
    <div className="flex items-center gap-3 bg-white/5 rounded-xl p-3 border border-white/10">
      <audio ref={audioRef} src={songUrl} preload="metadata" />
      <button onClick={toggle} className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: '#D4AF37', color: '#0A0F1F' }}>
        {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
      </button>
      <div className="flex-1">
        <div className="w-full h-2 bg-white/10 rounded-full cursor-pointer mb-1" onClick={seek}>
          <div className="h-2 rounded-full transition-all" style={{ width: `${progress}%`, backgroundColor: '#D4AF37' }} />
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8] text-xs">{fmt(audioRef.current?.currentTime || 0)}</span>
          <span className="text-[#94A3B8] text-xs">{duration ? fmt(duration) : '--:--'}</span>
        </div>
      </div>
    </div>
  );
};

// ─── BirthdayQuizEditor ──────────────────────────────────────────────────────
const emptyQuestion = () => ({ question: '', options: ['', ''], correctIndex: null, explanation: '' });

const BirthdayQuizEditor = ({ questions, onChange }) => {
  const add = () => onChange([...questions, emptyQuestion()]);
  const remove = (i) => onChange(questions.filter((_, idx) => idx !== i));
  const move = (i, dir) => {
    const q = [...questions];
    const j = i + dir;
    if (j < 0 || j >= q.length) return;
    [q[i], q[j]] = [q[j], q[i]];
    onChange(q);
  };
  const update = (i, field, value) => {
    const q = [...questions];
    q[i] = { ...q[i], [field]: value };
    onChange(q);
  };
  const updateOption = (qi, oi, value) => {
    const q = [...questions];
    const opts = [...q[qi].options];
    opts[oi] = value;
    q[qi] = { ...q[qi], options: opts };
    onChange(q);
  };
  const addOption = (qi) => {
    const q = [...questions];
    if (q[qi].options.length >= 4) return;
    q[qi] = { ...q[qi], options: [...q[qi].options, ''] };
    onChange(q);
  };
  const removeOption = (qi, oi) => {
    const q = [...questions];
    const opts = q[qi].options.filter((_, idx) => idx !== oi);
    const correct = q[qi].correctIndex === oi ? null : q[qi].correctIndex > oi ? q[qi].correctIndex - 1 : q[qi].correctIndex;
    q[qi] = { ...q[qi], options: opts, correctIndex: correct };
    onChange(q);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-[#94A3B8] text-xs">Questions ({questions.length}/10)</Label>
        {questions.length < 10 && (
          <button onClick={add} className="text-xs px-3 py-1 rounded-lg bg-[#D4AF37]/20 text-[#D4AF37] hover:bg-[#D4AF37]/30 transition-colors">
            + Add Question
          </button>
        )}
      </div>

      {questions.length === 0 && (
        <p className="text-[#94A3B8] text-xs text-center py-3">No questions yet. Add one above!</p>
      )}

      {questions.map((q, qi) => (
        <div key={qi} className="rounded-xl border border-white/10 bg-white/3 p-3 space-y-3">
          {/* Question header */}
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-0.5 shrink-0">
              <button onClick={() => move(qi, -1)} disabled={qi === 0} className="text-[#94A3B8] hover:text-white disabled:opacity-20 text-xs leading-none">▲</button>
              <button onClick={() => move(qi, 1)} disabled={qi === questions.length - 1} className="text-[#94A3B8] hover:text-white disabled:opacity-20 text-xs leading-none">▼</button>
            </div>
            <span className="text-[#D4AF37] text-xs font-bold shrink-0">Q{qi + 1}</span>
            <Input
              value={q.question}
              onChange={(e) => update(qi, 'question', e.target.value)}
              placeholder="Enter question..."
              className="bg-white/5 border-white/10 text-white h-8 text-xs flex-1"
            />
            <button onClick={() => remove(qi)} className="shrink-0 text-red-400 hover:text-red-300">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Options */}
          <div className="space-y-2 pl-6">
            {q.options.map((opt, oi) => (
              <div key={oi} className="flex items-center gap-2">
                <button
                  onClick={() => update(qi, 'correctIndex', q.correctIndex === oi ? null : oi)}
                  title="Mark as correct answer"
                  className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                    q.correctIndex === oi ? 'border-[#D4AF37] bg-[#D4AF37]' : 'border-white/30'
                  }`}
                >
                  {q.correctIndex === oi && <div className="w-2 h-2 rounded-full bg-[#0A0F1F]" />}
                </button>
                <Input
                  value={opt}
                  onChange={(e) => updateOption(qi, oi, e.target.value)}
                  placeholder={`Option ${oi + 1}`}
                  className="bg-white/5 border-white/10 text-white h-8 text-xs flex-1"
                />
                {q.options.length > 2 && (
                  <button onClick={() => removeOption(qi, oi)} className="shrink-0 text-[#94A3B8] hover:text-red-400">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
            {q.options.length < 4 && (
              <button onClick={() => addOption(qi)} className="text-xs text-[#94A3B8] hover:text-white ml-7">
                + Add option
              </button>
            )}
          </div>

          {/* Explanation */}
          <div className="pl-6">
            <Input
              value={q.explanation}
              onChange={(e) => update(qi, 'explanation', e.target.value)}
              placeholder="Explanation (optional)"
              className="bg-white/5 border-white/10 text-white h-8 text-xs"
            />
          </div>
        </div>
      ))}
    </div>
  );
};

// ─── GamesConfigStep ──────────────────────────────────────────────────────────
// Renders the Games configuration step (step 9 in wizard).
const GamesConfigStep = ({ gamesConfig, onChange, uploadFile, uploadProgress, setUploadProgress, isPremium }) => {
  const memoryInputRef = useRef(null);

  const toggleGame = (id) => {
    if (!isPremium && !FREE_GAMES.has(id)) {
      toast.error('This game is available for Premium members.');
      return;
    }
    onChange(prev => ({
      ...prev,
      [id]: { ...prev[id], enabled: !prev[id].enabled },
    }));
  };

  const updateSetting = (id, key, value) => {
    onChange(prev => ({
      ...prev,
      [id]: { ...prev[id], settings: { ...prev[id].settings, [key]: value } },
    }));
  };

  const updateDifficulty = (id, value) => {
    onChange(prev => ({ ...prev, [id]: { ...prev[id], difficulty: value } }));
  };

  const moveGame = (id, direction) => {
    const sorted = [...GAME_REGISTRY].sort((a, b) => gamesConfig[a.id].order - gamesConfig[b.id].order);
    const idx = sorted.findIndex(g => g.id === id);
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const orderA = gamesConfig[sorted[idx].id].order;
    const orderB = gamesConfig[sorted[swapIdx].id].order;
    onChange(prev => ({
      ...prev,
      [sorted[idx].id]: { ...prev[sorted[idx].id], order: orderB },
      [sorted[swapIdx].id]: { ...prev[sorted[swapIdx].id], order: orderA },
    }));
  };

  const handleMemoryPhotos = async (e) => {
    const files = Array.from(e.target.files).slice(0, 8);
    if (!files.length) return;
    setUploadProgress(prev => ({ ...prev, memory_photos: 'uploading' }));
    try {
      const urls = await Promise.all(files.map(f => uploadFile(f, 'game_assets')));
      const existing = gamesConfig.memory_match?.settings?.photos || [];
      updateSetting('memory_match', 'photos', [...existing, ...urls].slice(0, 8));
      toast.success(`${files.length} photo(s) added`);
    } catch {
      toast.error('Failed to upload photos');
    } finally {
      setUploadProgress(prev => ({ ...prev, memory_photos: null }));
    }
  };

  const removeMemoryPhoto = (idx) => {
    const photos = [...(gamesConfig.memory_match?.settings?.photos || [])];
    photos.splice(idx, 1);
    updateSetting('memory_match', 'photos', photos);
  };

  const sorted = [...GAME_REGISTRY].sort((a, b) => gamesConfig[a.id].order - gamesConfig[b.id].order);
  const enabledCount = GAME_REGISTRY.filter(g => gamesConfig[g.id]?.enabled).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[#94A3B8] text-sm">Toggle games on/off and set their order 🎮</p>
        {enabledCount > 0 && (
          <span className="text-xs px-2 py-1 rounded-full bg-[#D4AF37]/20 text-[#D4AF37]">
            {enabledCount} active
          </span>
        )}
      </div>

      {sorted.map((game, idx) => {
        const cfg = gamesConfig[game.id] || { enabled: false, order: idx, difficulty: 'medium', settings: {} };
        const locked = !isPremium && !FREE_GAMES.has(game.id);
        return (
          <div
            key={game.id}
            className={`rounded-xl border transition-all ${cfg.enabled ? 'border-[#D4AF37]/40 bg-[#D4AF37]/5' : locked ? 'border-white/5 opacity-60' : 'border-white/10 bg-white/3'}`}
          >
            {/* Header row */}
            <div className="flex items-center gap-3 p-4">
              {/* Order controls */}
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  onClick={() => moveGame(game.id, -1)}
                  disabled={idx === 0}
                  className="text-[#94A3B8] hover:text-white disabled:opacity-20 leading-none"
                  aria-label="Move up"
                >▲</button>
                <button
                  onClick={() => moveGame(game.id, 1)}
                  disabled={idx === sorted.length - 1}
                  className="text-[#94A3B8] hover:text-white disabled:opacity-20 leading-none"
                  aria-label="Move down"
                >▼</button>
              </div>

              <span className="text-2xl select-none">{game.emoji}</span>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-white font-medium text-sm">{game.label}</p>
                  {locked && <Lock className="w-3 h-3 text-[#D4AF37]" />}
                </div>
                <p className="text-[#94A3B8] text-xs truncate">{locked ? 'Premium only' : game.description}</p>
              </div>

              {/* Toggle */}
              <button
                onClick={() => toggleGame(game.id)}
                className="shrink-0 transition-colors"
                aria-label={cfg.enabled ? 'Disable game' : 'Enable game'}
              >
                {cfg.enabled
                  ? <ToggleRight className="w-8 h-8 text-[#D4AF37]" />
                  : <ToggleLeft className="w-8 h-8 text-[#94A3B8]" />}
              </button>
            </div>

            {/* Expanded settings when enabled */}
            {cfg.enabled && (
              <div className="px-4 pb-4 space-y-3 border-t border-white/10 pt-3">
                {/* Difficulty */}
                {game.hasDifficulty && (
                  <div className="flex items-center gap-3">
                    <Label className="text-[#94A3B8] text-xs w-20 shrink-0">Difficulty</Label>
                    <div className="flex gap-2 flex-wrap">
                      {DIFFICULTY_OPTIONS.map(d => (
                        <button
                          key={d.value}
                          onClick={() => updateDifficulty(game.id, d.value)}
                          className={`px-3 py-1 rounded-lg text-xs transition-all ${cfg.difficulty === d.value ? 'bg-[#D4AF37] text-[#0A0F1F] font-bold' : 'bg-white/10 text-[#94A3B8]'}`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Generic settings fields */}
                {game.settingsFields?.map(field => (
                  <div key={field.key} className="flex items-center gap-3">
                    <Label className="text-[#94A3B8] text-xs w-28 shrink-0">{field.label}</Label>
                    {field.type === 'number' ? (
                      <Input
                        type="number"
                        min={field.min}
                        max={field.max}
                        value={cfg.settings?.[field.key] ?? field.default}
                        onChange={e => updateSetting(game.id, field.key, Number(e.target.value))}
                        className="bg-white/5 border-white/10 text-white h-9 w-24 text-sm"
                      />
                    ) : (
                      <Input
                        type="text"
                        value={cfg.settings?.[field.key] ?? field.default}
                        onChange={e => updateSetting(game.id, field.key, e.target.value)}
                        className="bg-white/5 border-white/10 text-white h-9 flex-1 text-sm"
                      />
                    )}
                  </div>
                ))}

                {/* Birthday Quiz: questions editor */}
                {game.id === 'birthday_quiz' && (
                  <BirthdayQuizEditor
                    questions={cfg.settings?.questions || []}
                    onChange={(questions) => updateSetting('birthday_quiz', 'questions', questions)}
                  />
                )}

                {/* Memory Match: photo upload */}
                {game.id === 'memory_match' && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label className="text-[#94A3B8] text-xs">Photos for cards (max 8)</Label>
                      <span className="text-xs text-[#94A3B8]">{(cfg.settings?.photos?.length || 0)}/8</span>
                    </div>
                    <div
                      onClick={() => (cfg.settings?.photos?.length || 0) < 8 && memoryInputRef.current?.click()}
                      className="border border-dashed border-white/20 rounded-lg p-3 text-center cursor-pointer hover:border-[#D4AF37]/50 transition-colors"
                    >
                      {uploadProgress.memory_photos === 'uploading' ? (
                        <Loader2 className="w-6 h-6 text-[#D4AF37] mx-auto animate-spin" />
                      ) : (
                        <p className="text-[#94A3B8] text-xs">
                          {(cfg.settings?.photos?.length || 0) >= 8 ? 'Max reached' : '+ Add photos'}
                        </p>
                      )}
                    </div>
                    <input
                      ref={memoryInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleMemoryPhotos}
                      className="hidden"
                    />
                    {cfg.settings?.photos?.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 mt-2">
                        {cfg.settings.photos.map((url, i) => (
                          <div key={i} className="relative aspect-square rounded-lg overflow-hidden">
                            <img src={url} alt="" className="w-full h-full object-cover" />
                            <button
                              onClick={() => removeMemoryPhoto(i)}
                              className="absolute top-0.5 right-0.5 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center"
                            >
                              <X className="w-3 h-3 text-white" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ─── Step definitions ─────────────────────────────────────────────────────────
const steps = [
  { id: 1, title: 'Basic Info', icon: User },
  { id: 2, title: 'Date & Time', icon: Calendar },
  { id: 3, title: 'Photos', icon: Image },
  { id: 4, title: 'Video', icon: Video },
  { id: 5, title: 'Message', icon: MessageSquare },
  { id: 6, title: 'Scratch Cards', icon: Heart },
  { id: 7, title: 'Music', icon: Music },
  { id: 8, title: 'Memory Theme', icon: Image },
  { id: 9, title: 'Colors', icon: Palette },
  { id: 10, title: 'Games', icon: Gamepad2 },
  { id: 11, title: 'Typography', icon: Type },
];

const occasionTypes = [
  { id: 'birthday', label: 'Birthday', emoji: '🎂' },
  { id: 'anniversary', label: 'Anniversary', emoji: '💑' },
  { id: 'custom', label: 'Custom', emoji: '✨' },
];

// ─── CreateEvent ──────────────────────────────────────────────────────────────
const CreateEvent = () => {
  const navigate = useNavigate();
  const { token, user, isPremium, isVip, updateUser } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [publication,setPublication]=useState(null);
  const [refreshDate,setRefreshDate]=useState(0);
  const [scope]=useState(()=>crypto.randomUUID());
  const uploadQueue=useMediaUploadQueue({scope,token});
  const objectUrls=useRef(new Set());
  const mediaUploadIds=useRef({});
  const stickerQueue=useRef([]),stickerActive=useRef(0),stickerPump=useRef(null);
  useEffect(()=>()=>objectUrls.current.forEach(url=>URL.revokeObjectURL(url)),[]);
  useEffect(()=>{
    if(currentStep!==steps.length)return;
    let mounted=true;
    const load=()=>axios.get(API+'/publication-window',{headers:{Authorization:'Bearer '+token}})
      .then(({data})=>{if(mounted)setPublication(data);}).catch(()=>{if(mounted)setPublication(null);});
    load();const interval=setInterval(load,5*60*1000);
    return ()=>{mounted=false;clearInterval(interval);};
  },[currentStep,token,refreshDate]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});
  const [createdEventId, setCreatedEventId] = useState(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [isGeneratingFlipAI, setIsGeneratingFlipAI] = useState(false);
  const [aiTone, setAiTone] = useState('heartfelt');

  // Refresh premium status on mount so locks/limits are accurate
  useEffect(() => {
    axios.get(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.data && updateUser(r.data))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const voiceInputRef = useRef(null);
  const songInputRef = useRef(null);

  const [formData, setFormData] = useState({
    person_name: '',
    occasion_type: 'birthday',
    custom_occasion: '',
    event_date: new Date(),
    theme: 'auto',
    color_overrides: {}, cake: {},
    memory_theme: 'polaroid',
    photos: [],
    video_url: '',
    special_note: '',
    voice_message_url: '',
    song_url: '',
    easter_egg_message: '',
    timeline: [],
    scratch_cards: Array.from({ length: 6 }, () => ({ front: '', back: '' })),
    lock_pin: '',
    lock_hint: '',
    games_config: defaultGamesConfig(),
    download_policy: { recipients: false, media_rights: false, include_audio: false },
    typography: {},
  });

  const generatePin = () => {
    const pin = Math.floor(1000 + Math.random() * 9000).toString();
    setFormData(prev => ({ ...prev, lock_pin: pin }));
    toast.success(`PIN generated: ${pin} — Save this!`);
  };

  const generateAIMessage = async () => {
    if (!formData.person_name) { toast.error("Enter the person's name first"); return; }
    setIsGeneratingAI(true);
    try {
      const res = await axios.post(`${API}/ai/generate-message`, {
        person_name: formData.person_name,
        occasion_type: formData.occasion_type,
        custom_occasion: formData.custom_occasion,
        tone: aiTone,
      }, { headers: { Authorization: `Bearer ${token}` } });
      setFormData(prev => ({ ...prev, special_note: res.data.message }));
      toast.success('Message generated!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'AI generation failed');
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const generateAIFlipCards = async () => {
    if (!formData.person_name) { toast.error("Enter the person's name first"); return; }
    setIsGeneratingFlipAI(true);
    try {
      const res = await axios.post(`${API}/ai/generate-message`, {
        person_name: formData.person_name,
        occasion_type: formData.occasion_type,
        custom_occasion: formData.custom_occasion,
        tone: 'flipcards',
      }, { headers: { Authorization: `Bearer ${token}` } });
      const lines = res.data.message.split('\n').map(l => l.replace(/^\d+[.\)\-]\s*/, '').trim()).filter(Boolean).slice(0, 6);
      while (lines.length < 6) lines.push('');
      setFormData(prev => ({ ...prev, scratch_cards: prev.scratch_cards.map((card, i) => ({ ...card, back: lines[i] })) }));
      toast.success('Flip cards generated!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'AI generation failed');
    } finally {
      setIsGeneratingFlipAI(false);
    }
  };

  const ALLOWED_FOLDERS = ['photos', 'videos', 'voice', 'songs', 'game_assets'];

  const uploadFile = useCallback(async (file, folder, includeDimensions = false) => {
    if (!ALLOWED_FOLDERS.includes(folder)) throw new Error('Invalid upload folder');
    const { data: sig } = await axios.get(`${API}/upload/signature`, {
      params: { folder,scope },
      headers: { Authorization: `Bearer ${token}` },
    });
    const fd = new FormData();
    fd.append('file', file);
    fd.append('api_key', sig.api_key);
    fd.append('timestamp', sig.timestamp);
    fd.append('signature', sig.signature);
    fd.append('folder', sig.folder);
    if(sig.allowed_formats)fd.append('allowed_formats',sig.allowed_formats);
    const resourceType = ['videos', 'songs', 'voice'].includes(folder) ? 'video' : 'image';
    const { data } = await axios.post(
      `https://api.cloudinary.com/v1_1/${sig.cloud_name}/${resourceType}/upload`,
      fd,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return includeDimensions ? {url:data.secure_url, width:data.width, height:data.height} : data.secure_url;
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const photoLimit = isPremium ? PREMIUM_PHOTO_LIMIT : FREE_PHOTO_LIMIT;
  const canChooseTheme = id => isPremium || id === 'diary' || id === 'polaroid';
  const stickerPumpRef=useRef(null);
  stickerPumpRef.current=()=>{
    while(stickerActive.current<2&&stickerQueue.current.length){
      const task=stickerQueue.current.shift();stickerActive.current+=1;
      setFormData(prev=>({...prev,photos:prev.photos.map(photo=>photo.mediaId===task.mediaId?{...photo,sticker_status:'processing'}:photo)}));
      prepareStickerInput(task.file).then(prepared=>{const data=new FormData();data.append('file',prepared,prepared.name);return axios.post(`${API}/photos/sticker?scope=${scope}`,data,{headers:{Authorization:`Bearer ${token}`},timeout:120000});})
        .then(({data:metadata})=>setFormData(prev=>({...prev,photos:prev.photos.map(photo=>photo.mediaId===task.mediaId?{...photo,...metadata,sticker_status:metadata.sticker_url?'ready':'fallback'}:photo)})))
        .catch(()=>setFormData(prev=>({...prev,photos:prev.photos.map(photo=>photo.mediaId===task.mediaId?{...photo,sticker_status:'fallback'}:photo)})))
        .finally(()=>{stickerActive.current=Math.max(0,stickerActive.current-1);stickerPumpRef.current?.();});
    }
  };
  const queueSticker=(file,mediaId)=>{stickerQueue.current.push({file,mediaId});stickerPumpRef.current?.();};
  const localPreview=file=>{const url=URL.createObjectURL(file);objectUrls.current.add(url);return url;};
  const revokePreview=url=>{if(url&&objectUrls.current.has(url)){URL.revokeObjectURL(url);objectUrls.current.delete(url);}};
  const handlePhotoUpload = async e => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (!files.length) return;
    const remaining = photoLimit - formData.photos.length;
    if (files.length > remaining) {
      toast.error(`Choose up to ${remaining} more photos. This selection has ${files.length}.`);
      return;
    }
    const accepted=[];
    for(const file of files){try{validateMediaFile(file,'photos');accepted.push(file);}catch(error){toast.error(error.message);}}
    if(!accepted.length)return;
    const entries=accepted.map(file=>({mediaId:`photo-${crypto.randomUUID()}`,file,previewUrl:localPreview(file)}));
    const queuedEntries=entries.filter(({mediaId,file,previewUrl})=>{
      const id=uploadQueue.enqueue({file,folder:'photos',kind:'photos',previewUrl,mediaId,
      onComplete:result=>{
        setFormData(prev=>({...prev,photos:prev.photos.map(photo=>photo.mediaId===mediaId?{...photo,...result,upload_status:'complete',localPreview:null,sticker_status:'queued'}:photo)}));
        revokePreview(previewUrl);
        queueSticker(file,mediaId);
      },
      onRemove:()=>{revokePreview(previewUrl);setFormData(prev=>({...prev,photos:prev.photos.filter(photo=>photo.mediaId!==mediaId)}));},
      });
      if(!id){revokePreview(previewUrl);toast.info(`${file.name} is already in the upload list.`);return false;}
      return true;
    });
    setFormData(prev=>({...prev,photos:[...prev.photos,...queuedEntries.map(({mediaId,file,previewUrl})=>({mediaId,name:file.name,url:previewUrl,localPreview:previewUrl,caption:'',upload_status:'queued',sticker_status:'waiting'}))]}));
  };

  const handleVideoUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value='';if (!file) return;
    try{validateMediaFile(file,'videos');}catch(error){toast.error(error.message);return;}
    if(mediaUploadIds.current.video)uploadQueue.remove(mediaUploadIds.current.video);
    const previewUrl=localPreview(file),mediaId=`video-${crypto.randomUUID()}`;
    mediaUploadIds.current.video=mediaId;
    if(!uploadQueue.enqueue({file,folder:'videos',kind:'videos',previewUrl,mediaId,onComplete:result=>{if(mediaUploadIds.current.video===mediaId)setFormData(prev=>({...prev,video_url:result.url,video_upload_id:mediaId}));},onRemove:()=>{revokePreview(previewUrl);if(mediaUploadIds.current.video===mediaId){mediaUploadIds.current.video=null;setFormData(prev=>({...prev,video_url:'',video_upload_id:null}));}}})){revokePreview(previewUrl);mediaUploadIds.current.video=null;toast.info('This video is already in the upload list.');}
  };

  const handleVoiceUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value='';if (!file) return;
    try{validateMediaFile(file,'voice');}catch(error){toast.error(error.message);return;}
    if(mediaUploadIds.current.voice)uploadQueue.remove(mediaUploadIds.current.voice);
    const previewUrl=localPreview(file),mediaId=`voice-${crypto.randomUUID()}`;
    mediaUploadIds.current.voice=mediaId;
    if(!uploadQueue.enqueue({file,folder:'voice',kind:'voice',previewUrl,mediaId,onComplete:result=>{if(mediaUploadIds.current.voice===mediaId)setFormData(prev=>({...prev,voice_message_url:result.url,voice_upload_id:mediaId}));},onRemove:()=>{revokePreview(previewUrl);if(mediaUploadIds.current.voice===mediaId){mediaUploadIds.current.voice=null;setFormData(prev=>({...prev,voice_message_url:'',voice_upload_id:null}));}}})){revokePreview(previewUrl);mediaUploadIds.current.voice=null;toast.info('This voice recording is already in the upload list.');}
  };

  const handleSongUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value='';if (!file) return;
    try{validateMediaFile(file,'songs');}catch(error){toast.error(error.message);return;}
    if(mediaUploadIds.current.song)uploadQueue.remove(mediaUploadIds.current.song);
    const previewUrl=localPreview(file),mediaId=`song-${crypto.randomUUID()}`;
    mediaUploadIds.current.song=mediaId;
    if(!uploadQueue.enqueue({file,folder:'songs',kind:'songs',previewUrl,mediaId,onComplete:result=>{if(mediaUploadIds.current.song===mediaId)setFormData(prev=>({...prev,song_url:result.url,song_upload_id:mediaId}));},onRemove:()=>{revokePreview(previewUrl);if(mediaUploadIds.current.song===mediaId){mediaUploadIds.current.song=null;setFormData(prev=>({...prev,song_url:'',song_upload_id:null}));}}})){revokePreview(previewUrl);mediaUploadIds.current.song=null;toast.info('This song is already in the upload list.');}
  };

  const removePhoto = (index) => {
    const photo=formData.photos[index];if(!photo)return;
    const queued=uploadQueue.items.find(item=>item.mediaId===photo.mediaId);
    if(queued){uploadQueue.remove(queued.id);return;}
    revokePreview(photo.localPreview);setFormData(prev=>({...prev,photos:prev.photos.filter((_,i)=>i!==index)}));
  };

  const uploadsIncomplete=uploadQueue.items.some(item=>['queued','uploading','failed'].includes(item.status));
  useEffect(()=>{
    if(!createdEventId||!formData.photos.some(photo=>photo.sticker_status==='ready'))return;
    const photos=formData.photos.filter(photo=>photo.url&&!photo.url.startsWith('blob:')).map(({url,width,height,sticker_url,sticker_width,sticker_height,keep_original,caption})=>({url,width,height,sticker_url,sticker_width,sticker_height,keep_original:!!keep_original,caption:caption||''}));
    const timer=setTimeout(()=>axios.put(`${API}/events/${createdEventId}`,{photos},{headers:{Authorization:`Bearer ${token}`}}).catch(()=>{}),350);
    return()=>clearTimeout(timer);
  },[createdEventId,formData.photos,token]);

  const handleSubmit = async () => {
    if(!publication){toast.error("Check the expiration date before publishing.");return;}
    if (uploadsIncomplete) { toast.info('Finish, retry, or remove the files in the upload manager before creating your celebration.'); return; }
    if (formData.photos.some(photo=>!photo.url||photo.url.startsWith('blob:'))) { toast.error('One or more photographs have not finished uploading.'); return; }
    if (formData.photos.length > photoLimit || !canChooseTheme(formData.memory_theme)) {
      toast.error('Check the photo count and memory theme for your plan.'); return;
    }
    if (!formData.person_name) { toast.error("Please enter the person's name"); setCurrentStep(1); return; }
    const cards = formData.scratch_cards.map((c, i) => ({ front: c.front.trim() || 'Memory ' + (i+1), back: c.back.trim() }));
    if (formData.scratch_cards.some(c => c.front.trim() && !c.back.trim())) {
      toast.error('Add a back message to each named scratch card.'); setCurrentStep(6); return;
    }
    const filled = cards.filter(c => c.back);
    setIsSubmitting(true);
    try {
      const eventData = {
        ...formData,photos:formData.photos.map(({url,width,height,sticker_url,sticker_width,sticker_height,keep_original,caption})=>({url,width,height,sticker_url,sticker_width,sticker_height,keep_original:!!keep_original,caption:caption||''})),upload_scope:scope,publication_quote:publication?.quote,
        event_date: formData.event_date.toISOString(),
        lock_pin: formData.lock_pin || null,
        lock_hint: formData.lock_hint || null,
        scratch_cards: filled,
        flip_cards: filled.map(c => c.back),
        games_config: formData.games_config,
      };
      const response = await axios.post(`${API}/events`, eventData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Celebration created!');
      setCreatedEventId(response.data.id);
    } catch (error) {
      if (error.response?.status === 503 && error.response?.data?.detail === 'maintenance') {
        setMaintenanceMode(true);
      } else {
        toast.error('Failed to create celebration');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = () => { if (currentStep < steps.length) setCurrentStep(s => s + 1); };
  const prevStep = () => { if (currentStep > 1) setCurrentStep(s => s - 1); };
  const isLastStep = currentStep === steps.length;

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-white mb-2 block">Person's Name</Label>
              <Input
                data-testid="person-name-input"
                value={formData.person_name}
                onChange={(e) => setFormData(prev => ({ ...prev, person_name: e.target.value }))}
                placeholder="Enter name..."
                className="bg-white/5 border-white/10 text-white h-12"
              />
            </div>
            <div>
              <Label className="text-white mb-3 block">Occasion Type</Label>
              <div className="grid grid-cols-3 gap-3">
                {occasionTypes.map((type) => (
                  <button
                    key={type.id}
                    data-testid={`occasion-${type.id}`}
                    onClick={() => setFormData(prev => ({ ...prev, occasion_type: type.id }))}
                    className={`p-4 rounded-xl text-center transition-all duration-300 ${formData.occasion_type === type.id ? 'bg-[#D4AF37] text-[#0A0F1F]' : 'bg-white/5 text-white hover:bg-white/10'}`}
                  >
                    <span className="text-2xl block mb-1">{type.emoji}</span>
                    <span className="text-sm font-medium">{type.label}</span>
                  </button>
                ))}
              </div>
            </div>
            {formData.occasion_type === 'custom' && (
              <div>
                <Label className="text-white mb-2 block">Custom Occasion Name</Label>
                <Input
                  data-testid="custom-occasion-input"
                  value={formData.custom_occasion}
                  onChange={(e) => setFormData(prev => ({ ...prev, custom_occasion: e.target.value }))}
                  placeholder="e.g., Graduation, Promotion..."
                  className="bg-white/5 border-white/10 text-white h-12"
                />
              </div>
            )}
          </div>
        );

      case 2: {
        const d = formData.event_date || new Date();
        const selYear = d.getFullYear(), selMonth = d.getMonth(), selDay = d.getDate();
        const currentYear = new Date().getFullYear();
        const years = Array.from({ length: currentYear - 1900 + 2 }, (_, i) => currentYear + 1 - i);
        const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
        const daysInMonth = new Date(selYear, selMonth + 1, 0).getDate();
        const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
        const updateDate = (year, month, day) => {
          const safeDay = Math.min(day, new Date(year, month + 1, 0).getDate());
          setFormData(prev => ({ ...prev, event_date: new Date(year, month, safeDay) }));
        };
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-white mb-3 block">Event Date</Label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Day', value: String(selDay), items: days.map(d => ({ v: String(d), l: d })), onChange: v => updateDate(selYear, selMonth, Number(v)) },
                  { label: 'Month', value: String(selMonth), items: months.map((m, i) => ({ v: String(i), l: m })), onChange: v => updateDate(selYear, Number(v), selDay) },
                  { label: 'Year', value: String(selYear), items: years.map(y => ({ v: String(y), l: y })), onChange: v => updateDate(Number(v), selMonth, selDay) },
                ].map(s => (
                  <div key={s.label}>
                    <Label className="text-[#94A3B8] text-xs mb-1 block">{s.label}</Label>
                    <Select value={s.value} onValueChange={s.onChange}>
                      <SelectTrigger className="bg-white/5 border-white/10 text-white h-12"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-[#131B2F] border-white/10 text-white max-h-60">
                        {s.items.map(i => <SelectItem key={i.v} value={i.v}>{i.l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
              <p className="text-[#94A3B8] text-sm mt-3">Selected: <span className="text-white">{format(formData.event_date, 'PPP')}</span></p>
            </div>
          </div>
        );
      }

      case 3: {
        const photoLimit = isPremium ? PREMIUM_PHOTO_LIMIT : FREE_PHOTO_LIMIT;
        return (
          <div className="space-y-6">
            {!isPremium && (
              <div className="bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-lg px-4 py-2 text-xs text-[#D4AF37]">
                Free plan: up to {FREE_PHOTO_LIMIT} photos. <span className="text-white/60">Upgrade to Premium for {PREMIUM_PHOTO_LIMIT} photos.</span>
              </div>
            )}
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-white">Upload Photos</Label>
                <span className={`text-sm font-medium ${formData.photos.length >= photoLimit ? 'text-red-400' : 'text-[#94A3B8]'}`}>{formData.photos.length}/{photoLimit}</span>
              </div>
              <div
                onClick={() => formData.photos.length < photoLimit && photoInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${formData.photos.length >= photoLimit ? 'border-red-500/30 cursor-not-allowed opacity-50' : 'border-white/20 cursor-pointer hover:border-[#D4AF37]/50'}`}
              >
                <Upload className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
                <p className="text-white mb-1">{formData.photos.length >= photoLimit ? 'Maximum photos reached' : 'Add photographs'}</p>
                <p className="text-[#94A3B8] text-sm">JPEG, PNG or WebP up to 10MB each ? Max {photoLimit} photos</p>
              </div>
              <input ref={photoInputRef} type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" data-testid="photo-upload-input" />
            </div>
            {formData.photos.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                {formData.photos.map((photo, index) => (
                  <div key={index} className="min-w-0">
                    <div className="relative aspect-square bg-white/5"><img src={cloudinaryThumbnailURL(photo.keep_original ? photo.url : photo.sticker_url || photo.url)} alt={'Photo ' + (index+1)} loading="lazy" decoding="async" className="w-full h-full object-contain" />
                    <button aria-label={'Remove photo '+(index+1)} onClick={() => removePhoto(index)} className="absolute top-2 right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
                      <X className="w-4 h-4 text-white" />
                    </button></div>
                    {photo.sticker_url && <label className="flex gap-1 items-center text-xs text-white mt-1">
                      <input type="checkbox" checked={!!photo.keep_original} onChange={e=>{
                        const keep_original=e.target.checked;
                        setFormData(prev=>({...prev,photos:prev.photos.map((p,i)=>i===index?{...p,keep_original}:p)}));
                      }}/> Use full photo</label>}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 4:
        return (
          <div className="space-y-6">
            <Label className="text-white mb-3 block">Upload Video (Optional)</Label>
            {!isPremium ? (
              <div className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center opacity-60">
                <Lock className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
                <p className="text-white mb-1">Video uploads are available for Premium members.</p>
                <p className="text-[#D4AF37] text-sm">Upgrade to Premium to unlock videos.</p>
              </div>
            ) : (
              <div onClick={() => videoInputRef.current?.click()} className="border-2 border-dashed border-white/20 rounded-xl p-8 text-center cursor-pointer hover:border-[#D4AF37]/50 transition-colors">
                {formData.video_url ? (
                  <div className="text-[#D4AF37]"><Check className="w-12 h-12 mx-auto mb-2" /><p>Video uploaded!</p></div>
                ) : (
                  <><Video className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" /><p className="text-white mb-1">Click to upload video</p><p className="text-[#94A3B8] text-sm">MP4, MOV or WebM up to 100MB</p></>
                )}
              </div>
            )}
            <input ref={videoInputRef} type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" data-testid="video-upload-input" />
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-white mb-3 block">Special Note</Label>
              <div className="flex gap-2 mb-3">
                <Select value={aiTone} onValueChange={setAiTone}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white h-10 flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#131B2F] border-white/10 text-white">
                    <SelectItem value="heartfelt">💝 Heartfelt</SelectItem>
                    <SelectItem value="funny">😄 Funny</SelectItem>
                    <SelectItem value="poetic">🌸 Poetic</SelectItem>
                    <SelectItem value="short">⚡ Short & Sweet</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={generateAIMessage} disabled={isGeneratingAI} className="bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#D4AF37] border border-[#D4AF37]/30 shrink-0">
                  {isGeneratingAI ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Wand2 className="w-4 h-4 mr-1" /> AI Write</>}
                </Button>
              </div>
              <Textarea
                data-testid="special-note-input"
                value={formData.special_note}
                onChange={(e) => setFormData(prev => ({ ...prev, special_note: e.target.value }))}
                placeholder="Write your heartfelt message here, or use AI to generate one..."
                className="bg-white/5 border-white/10 text-white min-h-[150px] resize-none"
              />
            </div>
            <div>
              <Label className="text-white mb-3 block">Easter Egg Message (Secret surprise!)</Label>
              <Input
                data-testid="easter-egg-input"
                value={formData.easter_egg_message}
                onChange={(e) => setFormData(prev => ({ ...prev, easter_egg_message: e.target.value }))}
                placeholder="Hidden message revealed on 3 taps..."
                className="bg-white/5 border-white/10 text-white h-12"
              />
            </div>
            <div className="border border-white/10 rounded-xl p-4 space-y-4">
              <Label className="text-white block">📥 Download Permissions</Label>
              <p className="text-[#94A3B8] text-xs">Control who can download an offline copy of this celebration.</p>
              <label className="flex items-center gap-3 cursor-pointer">
                <div
                  onClick={() => setFormData(prev => ({ ...prev, download_policy: { ...prev.download_policy, recipients: !prev.download_policy.recipients } }))}
                  className={`w-10 h-6 rounded-full transition-colors relative ${formData.download_policy.recipients ? 'bg-[#D4AF37]' : 'bg-white/20'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${formData.download_policy.recipients ? 'translate-x-5' : 'translate-x-1'}`} />
                </div>
                <span className="text-white text-sm">Allow recipients to download</span>
              </label>
              {[['media_rights','I can redistribute the uploaded images and video.'],['include_audio','Include my uploaded audio. I have permission to redistribute it.']].map(([key,label])=><label key={key} className="flex gap-2">
                <input type="checkbox" checked={formData.download_policy[key]} onChange={e=>{const checked=e.target.checked;setFormData(p=>({...p,download_policy:{...p.download_policy,[key]:checked}}));}}/>{label}</label>)}
              {formData.download_policy.recipients && (
                <p className="text-[#94A3B8] text-xs">
                  Recipients will see a "Download Celebration" button at the end. Anyone with the offline ZIP can open it.
                </p>
              )}
            </div>
            <div className="border border-white/10 rounded-xl p-4 space-y-4">
              <Label className="text-white block">🔒 Lock Screen (Optional)</Label>
              <p className="text-[#94A3B8] text-xs">Protect the celebration with a 4-digit PIN.</p>
              <div className="flex gap-2">
                <Input
                  value={formData.lock_pin}
                  onChange={(e) => setFormData(prev => ({ ...prev, lock_pin: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                  placeholder="4-digit PIN" maxLength={4}
                  className="bg-white/5 border-white/10 text-white h-12 text-center text-xl tracking-widest"
                />
                <Button onClick={generatePin} variant="outline" className="border-white/10 text-white hover:bg-white/5 shrink-0">Generate</Button>
              </div>
              {formData.lock_pin && (
                <div className="bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-lg p-3">
                  <p className="text-[#D4AF37] text-sm font-bold">Your PIN: {formData.lock_pin}</p>
                  <p className="text-[#94A3B8] text-xs mt-1">Save this — share it verbally with the person.</p>
                </div>
              )}
              <div>
                <Label className="text-white mb-2 block text-sm">Hint shown on lock screen</Label>
                <Input
                  value={formData.lock_hint}
                  onChange={(e) => setFormData(prev => ({ ...prev, lock_hint: e.target.value }))}
                  placeholder="e.g., Ask your brother..."
                  className="bg-white/5 border-white/10 text-white h-12"
                />
              </div>
            </div>
          </div>
        );

      case 6:
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[#94A3B8] text-sm">Write a clue on the front and a message underneath.</p>
              <Button onClick={generateAIFlipCards} disabled={isGeneratingFlipAI} size="sm" className="bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#D4AF37] border border-[#D4AF37]/30">
                {isGeneratingFlipAI ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Wand2 className="w-3 h-3 mr-1" /> AI Fill Backs</>}
              </Button>
            </div>
            {formData.scratch_cards.map((card,i) => (
              <fieldset key={i} className="space-y-2 p-3 border border-white/10 rounded-xl">
                <legend className="text-white px-1">Card {i+1}</legend>
                {['front','back'].map(side => <label key={side} className="block text-sm text-slate-300">{side === 'front' ? 'Front clue' : 'Hidden message'}
                  <Input value={card[side]} maxLength={side === 'front' ? 160 : 1000} placeholder={side === 'front' ? 'A moment I remember...' : 'What made it special?'}
                    className="mt-1 bg-white/5 border-white/10 text-white" onChange={e => {
                      const value = e.target.value;
                      setFormData(prev => ({ ...prev, scratch_cards: prev.scratch_cards.map((c,j) => j === i ? { ...c, [side]: value } : c) }));
                    }}/>
                </label>)}
              </fieldset>))}
          </div>
        );

      case 7:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-white mb-3 block">Upload Song</Label>
              <div onClick={() => songInputRef.current?.click()} className="border-2 border-dashed border-white/20 rounded-xl p-6 text-center cursor-pointer hover:border-[#D4AF37]/50 transition-colors">
                {formData.song_url ? (
                  <div className="flex items-center justify-center gap-3 text-[#D4AF37]"><Check className="w-6 h-6"/><span className="text-sm">Song uploaded ? <span className="text-[#94A3B8]">tap to replace</span></span></div>
                ) : (
                  <><Music className="w-10 h-10 text-[#94A3B8] mx-auto mb-2"/><p className="text-white text-sm mb-1">Tap to upload a song</p><p className="text-[#94A3B8] text-xs">MP3, WAV, AAC or M4A up to 50MB</p></>
                )}
              </div>
              <input ref={songInputRef} type="file" accept="audio/*" onChange={handleSongUpload} className="hidden" data-testid="song-upload-input" />
            </div>
            {formData.song_url && (
              <div className="border border-white/10 rounded-xl p-4">
                <Label className="text-white block mb-3">🎵 Preview</Label>
                <SongPreview songUrl={formData.song_url} />
              </div>
            )}
          </div>
        );

      case 8:
        return <><div className="grid sm:grid-cols-2 gap-3">
          {Object.entries(memoryThemes).map(([id, design]) => <button type="button" key={id} disabled={!canChooseTheme(id)} aria-pressed={formData.memory_theme === id}
            onClick={() => setFormData(prev => ({ ...prev, memory_theme: id }))}
            className="text-left rounded-xl p-4 border bg-white/5 aria-pressed:border-yellow-400 border-white/15">
            <img loading="lazy" className="h-24 w-full object-cover mb-2" src={art(id,'preview.webp')} alt=""/><strong className="block text-white mt-2">{design.name}{!canChooseTheme(id) && " · Premium"}</strong>
            <span className="text-sm text-slate-300">{design.description}</span>
          </button>)}
        </div>{formData.photos.length>0 && <details className="album-preview mt-5"><summary className="text-white cursor-pointer">Preview your photo album</summary><MemoryScene key={formData.memory_theme} styleId={formData.memory_theme} theme={resolveCelebration(formData)} photos={formData.photos} name={formData.person_name} onComplete={()=>{}}/></details>}</>;
      case 9: {
        return <CelebrationStudio event={formData} update={setFormData}/>;
      }
      case 10:
        return (
          <GamesConfigStep
            gamesConfig={formData.games_config}
            onChange={(updater) => setFormData(prev => ({ ...prev, games_config: typeof updater === 'function' ? updater(prev.games_config) : updater }))}
            uploadFile={uploadFile}
            uploadProgress={uploadProgress}
            setUploadProgress={setUploadProgress}
            isPremium={isPremium}
          />
        );

      case 11:
        return (
          <div className="space-y-4">
            <p className="text-[#94A3B8] text-sm">Customise fonts and text styles for every part of your celebration. Changes apply instantly.</p>
            <TypographyPanel
              typography={formData.typography}
              themeId={formData.theme === 'auto' ? memoryThemes[formData.memory_theme].colors[0] : formData.theme}
              previewText={formData.person_name || formData.special_note || undefined}
              onChange={typo => setFormData(prev => ({ ...prev, typography: typo }))}
            />
          </div>
        );

      default:
        return null;
    }
  };

  const celebrationUrl = createdEventId ? `${APP_URL}/celebrate/${createdEventId}` : '';
  const copyLink = () => { navigator.clipboard.writeText(celebrationUrl); toast.success('Link copied!'); };

  if (maintenanceMode) return (
    <div className="min-h-screen bg-[#0A0F1F] flex items-center justify-center px-4">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl p-10 max-w-sm w-full text-center">
        <div className="text-6xl mb-6">🔧</div>
        <h2 className="font-heading text-2xl text-white mb-3">We'll be back soon</h2>
        <p className="text-[#94A3B8] text-sm mb-6">The app is currently under maintenance.</p>
        <Button onClick={() => { setMaintenanceMode(false); setCurrentStep(steps.length); }} variant="outline" className="border-white/10 text-white hover:bg-white/5 w-full">Go Back</Button>
      </motion.div>
    </div>
  );

  if (createdEventId) return (
    <div className="min-h-screen bg-[#0A0F1F] flex items-center justify-center px-4">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl p-8 max-w-sm w-full text-center">
        <Sparkles className="w-12 h-12 text-[#D4AF37] mx-auto mb-4" />
        <h2 className="font-heading text-2xl text-white mb-2">Celebration Ready! 🎉</h2>
        <p className="text-[#94A3B8] mb-6 text-sm">Share this QR code or link</p>
        <p className="text-xs text-orange-400 mb-4">⏳ This celebration expires in 30 days. Download it before then to keep it permanently.</p>
        <div className="bg-white p-4 rounded-xl inline-block mb-6">
          <QRCodeSVG value={celebrationUrl} size={200} level="H" includeMargin />
        </div>
        <div className="flex gap-2 mb-4">
          <Button onClick={copyLink} className="flex-1 bg-white/10 hover:bg-white/20 text-white"><Copy className="w-4 h-4 mr-2" /> Copy Link</Button>
          <Button onClick={() => navigate(`/celebrate/${createdEventId}`)} className="flex-1 btn-gold"><ExternalLink className="w-4 h-4 mr-2" /> Open</Button>
        </div>
        <button onClick={() => navigate('/dashboard')} className="text-[#94A3B8] text-sm hover:text-white">Go to Dashboard</button>
      </motion.div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0A0F1F] px-4 pb-8" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 32px)' }}>
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <button onClick={() => navigate('/')} className="text-[#94A3B8] hover:text-white transition-colors flex items-center gap-2">
            <ChevronLeft className="w-5 h-5" /> Back
          </button>
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#D4AF37]" />
            <span className="font-heading text-white text-lg">Create Celebration</span>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="flex justify-between mb-8 overflow-x-auto pb-2">
          {steps.map((step) => (
            <button
              key={step.id}
              onClick={() => setCurrentStep(step.id)}
              className={`flex flex-col items-center min-w-[52px] ${step.id === currentStep ? 'text-[#D4AF37]' : step.id < currentStep ? 'text-green-500' : 'text-[#94A3B8]'}`}
            >
              <div className={`w-9 h-9 rounded-full flex items-center justify-center mb-1 transition-all ${step.id === currentStep ? 'bg-[#D4AF37] text-[#0A0F1F]' : step.id < currentStep ? 'bg-green-500/20 text-green-500' : 'bg-white/5'}`}>
                {step.id < currentStep ? <Check className="w-4 h-4" /> : <step.icon className="w-4 h-4" />}
              </div>
              <span className="text-xs hidden sm:block">{step.title}</span>
            </button>
          ))}
        </div>

        <UploadQueuePanel items={uploadQueue.items} aggregateProgress={uploadQueue.aggregateProgress} pendingCount={uploadQueue.pendingCount} uploadingCount={uploadQueue.uploadingCount} completedCount={uploadQueue.completedCount} onRetry={uploadQueue.retry} onCancel={uploadQueue.cancel} onRemove={uploadQueue.remove} stickerStates={Object.fromEntries(formData.photos.filter(photo=>photo.mediaId).map(photo=>[photo.mediaId,photo.sticker_status]))}/>

        <div className="glass rounded-2xl p-6 mb-6">
          <AnimatePresence mode="wait">
            <motion.div key={currentStep} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}>
              <h2 className="font-heading text-2xl text-white mb-6">{steps[currentStep - 1].title}</h2>
              {renderStepContent()}
            </motion.div>
          </AnimatePresence>
        </div>

        {isLastStep && <p className="mb-4 text-sm" role="status">{publication ? 'Online storage ends '+new Date(publication.expires_at).toLocaleString()+'. Download before this date to keep a permanent copy.' : <button onClick={()=>setRefreshDate(n=>n+1)}>Check expiration date</button>}</p>}
        <div className="flex justify-between">
          <Button onClick={prevStep} disabled={currentStep === 1} variant="outline" className="border-white/10 text-white hover:bg-white/5 disabled:opacity-50" data-testid="prev-step-btn">
            <ChevronLeft className="w-5 h-5 mr-2" /> Previous
          </Button>
          {isLastStep ? (
            <Button onClick={handleSubmit} disabled={isSubmitting || uploadsIncomplete || !publication} className="btn-gold px-8" data-testid="create-event-btn">
              {isSubmitting ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Creating...</> : <>Create Celebration <Sparkles className="w-5 h-5 ml-2" /></>}
            </Button>
          ) : (
            <Button onClick={nextStep} className="btn-gold px-8" data-testid="next-step-btn">
              Next <ChevronRight className="w-5 h-5 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CreateEvent;
