import {useVoiceDraft} from '@/lib/useVoiceDraft';
import {photoQueue, thumbnail} from '@/lib/photoQueue';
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
  Play, Pause, Gamepad2, ToggleLeft, ToggleRight, Lock,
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
  const { token, isPremium, updateUser } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [publication,setPublication]=useState(null);
  const [refreshDate,setRefreshDate]=useState(0);
  const [scope]=useState(()=>crypto.randomUUID());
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
  const [aiTone, setAiTone] = useState('heartfelt');
  const [aiOutputType, setAiOutputType] = useState('special_note');
  const [aiPersonalDetails, setAiPersonalDetails] = useState('');

  // Refresh premium status on mount so locks/limits are accurate
  useEffect(() => {
    axios.get(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.data && updateUser(r.data))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const voice = useVoiceDraft();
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
    timeline: [], sender_name:'', pacing:'cinematic', welcome_message:'',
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

  const generateAIContent = async (outputType = aiOutputType) => {
    if (!formData.person_name.trim()) { toast.error("Enter the person's name first"); return; }
    setIsGeneratingAI(true);
    try {
      const res = await axios.post(`${API}/ai/generate-message`, {
        person_name: formData.person_name,
        occasion_type: formData.occasion_type,
        custom_occasion: formData.custom_occasion,
        event_date: formData.event_date?.toLocaleDateString(),
        personal_details: aiPersonalDetails,
        output_type: outputType,
        tone: aiTone,
      }, { headers: { Authorization: `Bearer ${token}` } });
      if (outputType === 'flip_cards') {
        const lines = res.data.message.split('\n').map(line => line.replace(/^\s*\d+[.)-]\s*/, '').trim()).filter(Boolean).slice(0, 6);
        if (!lines.length) throw new Error('AI did not return any card messages');
        while (lines.length < 6) lines.push('');
        setFormData(prev => ({ ...prev, scratch_cards: prev.scratch_cards.map((card, index) => ({ ...card, back: lines[index] })) }));
        setCurrentStep(6);
        toast.success('Six card messages generated!');
      } else if (outputType === 'easter_egg') {
        setFormData(prev => ({ ...prev, easter_egg_message: res.data.message }));
        toast.success('Secret surprise generated!');
      } else {
        setFormData(prev => ({ ...prev, special_note: res.data.message }));
        toast.success('Personal message generated!');
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'AI generation failed');
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const ALLOWED_FOLDERS = ['photos', 'videos', 'voice', 'songs', 'game_assets'];

  const uploadFile = useCallback(async (file, folder, includeDimensions = false) => {
    if (!ALLOWED_FOLDERS.includes(folder)) throw new Error('Invalid upload folder');
    const { data: sig } = await axios.get(`${API}/upload/signature`, {
      timeout: 30000,
      params: { folder,scope },
      headers: { Authorization: `Bearer ${token}` },
    });
    const fd = new FormData();
    fd.append('file', file);
    fd.append('api_key', sig.api_key);
    fd.append('timestamp', sig.timestamp);
    fd.append('signature', sig.signature);
    fd.append('folder', sig.folder);
    const resourceType = ['videos', 'songs', 'voice'].includes(folder) ? 'video' : 'image';
    const { data } = await axios.post(
      `https://api.cloudinary.com/v1_1/${sig.cloud_name}/${resourceType}/upload`,
      fd,
      { timeout: 300000 }
    );
    return includeDimensions ? {url:data.secure_url, width:data.width, height:data.height} : data.secure_url;
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const previews = useRef(new Set());
  const [queue] = useState(() => photoQueue(API, token, scope, (url, patch) => {
    setFormData(prev => ({ ...prev, photos: prev.photos.map(p => p.url === url ? {...p, ...patch} : p) }));
  }));
  useEffect(() => {
    const urls = previews.current;
    return () => { queue.dispose(); urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [queue]);
  useEffect(() => {
    for (const url of previews.current) {
      if (!formData.photos.some(p => p.url === url)) {
        URL.revokeObjectURL(url);
        previews.current.delete(url);
      }
    }
  }, [formData.photos]);
  const pending = formData.photos.filter(p => p.pending);
  const uploading = pending.some(p => p.pending !== 'Failed');
  const mediaBusy = Boolean(voice.state || voice.file) || pending.length > 0 || Object.values(uploadProgress).includes('uploading');
  useEffect(() => {
    if (createdEventId || (!mediaBusy && !formData.person_name && !formData.photos.length)) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [createdEventId, mediaBusy, formData.person_name, formData.photos.length]);
  const photoLimit = isPremium ? PREMIUM_PHOTO_LIMIT : FREE_PHOTO_LIMIT;
  const canChooseTheme = id => isPremium || id === 'diary' || id === 'polaroid';
  const handlePhotoUpload = async e => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (!files.length) return;
    const remaining = photoLimit - formData.photos.length;
    if (files.length > remaining) {
      toast.error(`Choose up to ${remaining} more photos. This selection has ${files.length}.`);
      return;
    }
    if (files.some(file => !file.type.startsWith('image/') || !file.size || file.size > 10 * 1024 * 1024)) {
      toast.error('Choose image files up to 10 MB each.');
      return;
    }
    const slots = files.map(file => ({ url: URL.createObjectURL(file), caption: '', pending: 'Queued' }));
    setFormData(prev => ({ ...prev, photos: [...prev.photos, ...slots] }));
    slots.forEach(({url}, i) => {
      previews.current.add(url);
      queue.add(url, files[i]);
    });
  };

  const movePhoto = (index, offset) => setFormData(prev => {
    const photos = [...prev.photos];
    const [photo] = photos.splice(index, 1);
    photos.splice(index + offset, 0, photo);
    return {...prev, photos};
  });

  const handleVideoUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !isPremium) return;
    if (!file.type.startsWith('video/') || file.size > 100*1024*1024) return toast.error('Choose video up to 100 MB.');
    setUploadProgress(prev => ({ ...prev, video: 'uploading' }));
    try {
      const url = await uploadFile(file, 'videos');
      setFormData(prev => ({ ...prev, video_url: url }));
      toast.success('Video uploaded!');
    } catch { toast.error('Failed to upload video'); }
    finally { setUploadProgress(prev => ({ ...prev, video: null })); }
  };

  const handleVoiceUpload = async () => {
    const file = voice.file;
    if (!file) return;
    setUploadProgress(prev => ({ ...prev, voice: 'uploading' }));
    try {
      const url = await uploadFile(file, 'voice');
      setFormData(prev => ({ ...prev, voice_message_url: url }));
      voice.discard();
      toast.success('Voice message uploaded!');
    } catch { toast.error('Failed to upload voice message'); }
    finally { setUploadProgress(prev => ({ ...prev, voice: null })); }
  };

  const handleSongUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/') || file.size > 50*1024*1024) return toast.error('Choose audio up to 50 MB.');
    setUploadProgress(prev => ({ ...prev, song: 'uploading' }));
    try {
      const url = await uploadFile(file, 'songs');
      setFormData(prev => ({ ...prev, song_url: url }));
      toast.success('Song uploaded!');
    } catch { toast.error('Failed to upload song'); }
    finally { setUploadProgress(prev => ({ ...prev, song: null })); }
  };

  const removePhoto = (index) => setFormData(prev => ({ ...prev, photos: prev.photos.filter((_, i) => i !== index) }));

  const handleSubmit = async () => {
    if(!publication){toast.error("Check the expiration date before publishing.");return;}
    if (mediaBusy || isSubmitting) { toast.info('Finish or remove pending uploads first.'); return; }
    if (formData.photos.length > photoLimit || !canChooseTheme(formData.memory_theme)) {
      toast.error('Check the photo count and memory theme for your plan.'); return;
    }
    if (!formData.person_name.trim()) { toast.error("Please enter the person's name"); setCurrentStep(1); return; }
    const cards = formData.scratch_cards.map((c, i) => ({ front: c.front.trim() || 'Memory ' + (i+1), back: c.back.trim() }));
    if (formData.scratch_cards.some(c => c.front.trim() && !c.back.trim())) {
      toast.error('Add a back message to each named scratch card.'); setCurrentStep(6); return;
    }
    const filled = cards.filter(c => c.back);
    setIsSubmitting(true);
    try {
      const eventData = {
        ...formData,person_name:formData.person_name.trim(),upload_scope:scope,publication_quote:publication?.quote,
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
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
              <button type="button" disabled={formData.photos.length >= photoLimit}
                onClick={() => formData.photos.length < photoLimit && photoInputRef.current?.click()}
                className={`w-full border-2 border-dashed rounded-xl p-5 text-center transition-colors ${formData.photos.length >= photoLimit ? 'border-red-500/30 cursor-not-allowed opacity-50' : 'border-white/20 cursor-pointer hover:border-[#D4AF37]/50'}`}
              >
                {uploading ? (
                  <div aria-live="polite" className="text-center">
                    <Loader2 className="w-10 h-10 text-[#D4AF37] mx-auto mb-2 animate-spin" />
                    <p className="text-white">Uploading photos</p>
                    <p className="text-[#94A3B8] text-sm">{formData.photos.length - pending.length} of {formData.photos.length} complete</p>
                  </div>
                ) : (
                  <>
                    <Upload className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
                    <p className="text-white mb-1">{formData.photos.length >= photoLimit ? 'Maximum photos reached' : 'Choose photos'}</p>
                    <p className="text-[#94A3B8] text-sm">PNG, JPG up to 10MB each · Max {photoLimit} photos</p>
                  </>
                )}
              </button>
              <input ref={photoInputRef} type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" data-testid="photo-upload-input" />
            </div>
            {formData.photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {formData.photos.map((photo, index) => (
                  <div key={photo.url} className="min-w-0">
                    <div className="relative aspect-square bg-white/5"><img loading="lazy" decoding="async" src={thumbnail(photo.keep_original ? photo.url : photo.sticker_url || photo.url)} alt={'Photo ' + (index+1)} className="w-full h-full object-contain" />
                    <button aria-label={'Remove photo '+(index+1)} onClick={() => {queue.cancel(photo.url);removePhoto(index);}} className="absolute top-0 right-0 w-11 h-11 bg-black/60 grid place-items-center rounded-full flex items-center justify-center">
                      <X className="w-4 h-4 text-white" />
                    </button></div>
                    <input className="photo-caption" aria-label={'Caption for photo '+(index+1)} placeholder="Add caption" value={photo.caption||''} onChange={e=>{
                      const caption=e.target.value;
                      setFormData(p=>({...p,photos:p.photos.map((row,i)=>i===index?{...row,caption}:row)}));
                    }}/>
                    {photo.pending === 'Failed' ? <button className="min-h-11 text-rose-200" onClick={()=>queue.retry(photo.url)}>Retry photo {index+1}</button> :
                      photo.pending && <small>{photo.pending}</small>}
                    <div className="flex justify-between">
                      <button className="w-11 h-11 disabled:opacity-30" aria-label={'Move photo '+(index+1)+' earlier'} disabled={!index} onClick={()=>movePhoto(index,-1)}>←</button>
                      <button className="w-11 h-11 disabled:opacity-30" aria-label={'Move photo '+(index+1)+' later'} disabled={index===formData.photos.length-1} onClick={()=>movePhoto(index,1)}>→</button>
                    </div>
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
              <button type="button" disabled={!!uploadProgress.video} onClick={() => videoInputRef.current?.click()} className="w-full border-2 border-dashed border-white/20 rounded-xl p-8 text-center cursor-pointer hover:border-[#D4AF37]/50 transition-colors">
                {uploadProgress.video === 'uploading' ? (
                  <Loader2 className="w-12 h-12 text-[#D4AF37] mx-auto animate-spin" />
                ) : formData.video_url ? (
                  <div className="text-[#D4AF37]"><Check className="w-12 h-12 mx-auto mb-2" /><p>Video uploaded!</p></div>
                ) : (
                  <><Video className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" /><p className="text-white mb-1">Click to upload video</p><p className="text-[#94A3B8] text-sm">MP4, MOV up to 100MB</p></>
                )}
              </button>
            )}
            <input ref={videoInputRef} type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" data-testid="video-upload-input" />
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div>
              <label className="story-field">Signed by (optional)
                <Input maxLength={80} placeholder="A name or nickname" value={formData.sender_name} onChange={e=>{const sender_name=e.target.value;setFormData(prev=>({...prev,sender_name}));}}/>
                <small>Shown on the invitation and letter. With a PIN, names appear after unlock.</small>
              </label>
              <label className="story-field">Welcome message
                <textarea rows={3} maxLength={1600} placeholder="A few words before the candles…" value={formData.welcome_message} onChange={e=>setFormData(prev=>({...prev,welcome_message:e.target.value}))}/>
              </label>
              <details className="story-history"><summary>Shared history · {formData.timeline.length} moments</summary>
                {formData.timeline.map((row,i)=><fieldset key={i}>
                  {['year','title','description'].map(key=><label key={key} className="story-field">{key}
                    <input value={row[key]} onChange={e=>setFormData(prev=>({...prev,timeline:prev.timeline.map((r,j)=>j===i?{...r,[key]:e.target.value}:r)}))}/>
                  </label>)}
                  <button onClick={()=>setFormData(prev=>({...prev,timeline:prev.timeline.filter((_,j)=>j!==i)}))}>Remove moment</button>
                </fieldset>)}
                <button onClick={()=>setFormData(prev=>({...prev,timeline:[...prev.timeline,{year:'',title:'',description:''}]}))}>+ Add moment</button>
              </details>
              <fieldset className="mb-6 space-y-3" disabled={uploadProgress.voice==='uploading'}>
                <legend className="font-medium">Voice letter</legend>
                <p className="text-sm text-slate-300">Record up to three minutes or choose audio. Listen before attaching it.</p>
                <input ref={voiceInputRef} type="file" accept="audio/*" hidden onChange={e=>{
                  const file=e.target.files[0];
                  e.target.value='';
                  if(!file)return;
                  if(!file.type.startsWith('audio/')||file.size>50*1024*1024)return toast.error('Choose audio up to 50 MB.');
                  voice.setFile(file);
                }}/>
                {voice.state && <p role="status">{voice.state}</p>}
                {(voice.preview || formData.voice_message_url) && <audio aria-label="Voice letter preview" className="w-full" controls preload="metadata" src={voice.preview || formData.voice_message_url}/>}
                <div className="flex flex-wrap gap-2">
                  {!voice.state && !voice.file && <>
                    {window.MediaRecorder && navigator.mediaDevices?.getUserMedia && <Button className="min-h-11" onClick={voice.start}><Mic size={16}/> Record</Button>}
                    <Button className="min-h-11" onClick={()=>voiceInputRef.current.click()}>Choose audio</Button>
                    {formData.voice_message_url && <button onClick={()=>setFormData(p=>({...p,voice_message_url:''}))}>Remove voice letter</button>}
                  </>}
                  {voice.state==='Recording' && <Button onClick={voice.stop}>Stop recording</Button>}
                  {voice.file && <Button className="btn-gold" onClick={handleVoiceUpload}>{uploadProgress.voice?'Uploading…':'Attach voice letter'}</Button>}
                  {(voice.state || voice.file) && <button className="min-h-11" onClick={voice.discard}>Discard</button>}
                </div>
              </fieldset>
              <Label className="text-white mb-3 block">Special Note</Label>
              <div className="rounded-xl border border-[#D4AF37]/20 bg-[#D4AF37]/5 p-3 mb-3 space-y-3">
                <div className="grid sm:grid-cols-2 gap-2">
                  <label className="text-xs text-[#CBD5E1]">What should AI write?
                    <Select value={aiOutputType} onValueChange={setAiOutputType}>
                      <SelectTrigger className="mt-1 bg-white/5 border-white/10 text-white h-10 w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-[#131B2F] border-white/10 text-white">
                        <SelectItem value="special_note">Personal celebration note</SelectItem>
                        <SelectItem value="flip_cards">Six hidden card messages</SelectItem>
                        <SelectItem value="easter_egg">Secret surprise message</SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                  <label className="text-xs text-[#CBD5E1]">Writing style
                    <Select value={aiTone} onValueChange={setAiTone}>
                      <SelectTrigger className="mt-1 bg-white/5 border-white/10 text-white h-10 w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-[#131B2F] border-white/10 text-white">
                        <SelectItem value="heartfelt">Heartfelt</SelectItem>
                        <SelectItem value="funny">Funny</SelectItem>
                        <SelectItem value="poetic">Poetic</SelectItem>
                        <SelectItem value="short">Short and sweet</SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                </div>
                <label className="block text-xs text-[#CBD5E1]">Add a personal detail (optional)
                  <Textarea value={aiPersonalDetails} maxLength={500} onChange={e => setAiPersonalDetails(e.target.value)}
                    placeholder="A shared memory, their favorite thing, or what you appreciate about them..."
                    className="mt-1 bg-white/5 border-white/10 text-white min-h-[76px] resize-y" />
                </label>
                <p className="text-[11px] text-[#94A3B8]">These details are sent to Google Gemini to draft the text. Skip anything private.</p>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-[#94A3B8]">Uses their name, occasion, date, and the detail above.</p>
                  <Button onClick={() => generateAIContent()} disabled={isGeneratingAI} className="bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#D4AF37] border border-[#D4AF37]/30 shrink-0">
                    {isGeneratingAI ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Wand2 className="w-4 h-4 mr-1" /> Generate</>}
                  </Button>
                </div>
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
                placeholder="A surprise after your letter..."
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
              <Button onClick={() => generateAIContent('flip_cards')} disabled={isGeneratingAI} size="sm" className="bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 text-[#D4AF37] border border-[#D4AF37]/30">
                {isGeneratingAI ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Wand2 className="w-3 h-3 mr-1" /> AI Fill Backs</>}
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
              <button type="button" disabled={!!uploadProgress.song} onClick={() => songInputRef.current?.click()} className="w-full border-2 border-dashed border-white/20 rounded-xl p-6 text-center cursor-pointer hover:border-[#D4AF37]/50 transition-colors">
                {uploadProgress.song === 'uploading' ? (
                  <Loader2 className="w-10 h-10 text-[#D4AF37] mx-auto animate-spin" />
                ) : formData.song_url ? (
                  <div className="flex items-center justify-center gap-3 text-[#D4AF37]">
                    <Check className="w-6 h-6" />
                    <span className="text-sm">Song uploaded — <span className="text-[#94A3B8]">tap to replace</span></span>
                  </div>
                ) : (
                  <><Music className="w-10 h-10 text-[#94A3B8] mx-auto mb-2" /><p className="text-white text-sm mb-1">Tap to upload a song</p><p className="text-[#94A3B8] text-xs">MP3, WAV up to 50MB</p></>
                )}
              </button>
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
        return <><label className="story-field">Slideshow pace
          <select value={formData.pacing} onChange={e=>setFormData(prev=>({...prev,pacing:e.target.value}))}>
            <option value="quick">Quick · 4 seconds</option><option value="cinematic">Cinematic · 7 seconds</option><option value="relaxed">Relaxed · 10 seconds</option>
          </select></label><div className="grid sm:grid-cols-2 gap-3">
          {Object.entries(memoryThemes).map(([id, design]) => <button type="button" key={id} disabled={!canChooseTheme(id)} aria-pressed={formData.memory_theme === id}
            onClick={() => setFormData(prev => ({ ...prev, memory_theme: id }))}
            className="text-left rounded-xl p-4 border bg-white/5 aria-pressed:border-yellow-400 border-white/15">
            <img loading="lazy" className="h-24 w-full object-cover mb-2" src={art(id,'preview.webp')} alt=""/><strong className="block text-white mt-2">{design.name}{!canChooseTheme(id) && " · Premium"}</strong>
            <span className="text-sm text-slate-300">{design.description}</span>
          </button>)}
        </div>{formData.photos.length>0 && <details className="album-preview mt-5"><summary className="text-white cursor-pointer">Preview your photo album</summary><MemoryScene cover pacing={formData.pacing} key={formData.memory_theme} styleId={formData.memory_theme} theme={resolveCelebration(formData)} photos={formData.photos} name={formData.person_name} onComplete={()=>{}}/></details>}</>;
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
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(celebrationUrl); toast.success('Link copied!'); }
    catch { window.prompt('Copy the celebration link', celebrationUrl); }
  };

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
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl p-4 sm:p-8 max-w-sm w-full text-center">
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
          <button onClick={() => navigate('/')} className="text-[#94A3B8] hover:text-white transition-colors flex min-h-11 items-center gap-2">
            <ChevronLeft className="w-5 h-5" /> Back
          </button>
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#D4AF37]" />
            <span className="font-heading text-white text-lg">Create Celebration</span>
          </div>
        </div>

        <p className="mb-3 text-sm text-slate-300" aria-live="polite">Step {currentStep} of {steps.length} · {steps[currentStep-1].title}</p>
        {currentStep!==5 && (voice.state || voice.file) && <button className="block min-h-11 text-amber-200" onClick={()=>setCurrentStep(5)}>Return to voice letter · {voice.state || 'Review draft'}</button>}
        {pending.length>0 && <button className="mb-3 min-h-11 text-amber-200" onClick={()=>setCurrentStep(3)}>{pending.length} photos pending · {uploading?'View uploads':'Retry or remove failed photos'}</button>}
        <div className="flex justify-between mb-8 overflow-x-auto pb-2">
          {steps.map((step) => (
            <button
              aria-label={step.title} aria-current={step.id===currentStep?'step':undefined}
              ref={node=>{if(node && step.id===currentStep)node.parentElement.scrollLeft=node.offsetLeft-node.parentElement.offsetLeft-node.parentElement.clientWidth/2+26;}}
              key={step.id}
              onClick={() => setCurrentStep(step.id)}
              className={`flex flex-col items-center justify-center min-h-11 min-w-[52px] ${step.id === currentStep ? 'text-[#D4AF37]' : step.id < currentStep ? 'text-green-500' : 'text-[#94A3B8]'}`}
            >
              <div className={`w-9 h-9 rounded-full flex items-center justify-center mb-1 transition-all ${step.id === currentStep ? 'bg-[#D4AF37] text-[#0A0F1F]' : step.id < currentStep ? 'bg-green-500/20 text-green-500' : 'bg-white/5'}`}>
                {step.id < currentStep ? <Check className="w-4 h-4" /> : <step.icon className="w-4 h-4" />}
              </div>
              <span className="text-xs hidden sm:block">{step.title}</span>
            </button>
          ))}
        </div>

        <div className="glass rounded-2xl p-6 mb-6">
          <AnimatePresence mode="wait">
            <motion.div key={currentStep} initial={{ opacity: .75, x: 6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .16 }}>
              <h2 className="font-heading text-2xl text-white mb-6">{steps[currentStep - 1].title}</h2>
              {renderStepContent()}
            </motion.div>
          </AnimatePresence>
        </div>

        {isLastStep && <p className="mb-4 text-sm" role="status">{publication ? 'Online storage ends '+new Date(publication.expires_at).toLocaleString()+'. Download before this date to keep a permanent copy.' : <button onClick={()=>setRefreshDate(n=>n+1)}>Check expiration date</button>}</p>}
        <div className="wizard-actions flex justify-between">
          <Button onClick={prevStep} disabled={currentStep === 1} variant="outline" className="border-white/10 text-white hover:bg-white/5 disabled:opacity-50" data-testid="prev-step-btn">
            <ChevronLeft className="w-5 h-5 mr-2" /> Previous
          </Button>
          {isLastStep ? (
            <Button onClick={handleSubmit} disabled={isSubmitting || mediaBusy || !publication} className="btn-gold px-8" data-testid="create-event-btn">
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
