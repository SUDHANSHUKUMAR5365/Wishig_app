import {memoryThemes} from '@/lib/memoryThemes';
import {art} from '@/components/scrapbook/materials';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, Camera, QrCode, Cake, Music, PartyPopper,
  LogIn, UserPlus, LayoutDashboard, Lock, Wand2,
  FlipHorizontal, Heart, Gamepad2, Mic, Scissors, Trophy, Gift, CircleHelp,
  Image, Archive, Film,
  Download, X, Smartphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { Capacitor } from '@capacitor/core';

const APK_URL = 'https://github.com/SUDHANSHUKUMAR5365/Wishig_app/releases/latest/download/app-debug.apk';

const LandingPage = () => {
  const navigate = useNavigate();
  const { user, token, isAdmin } = useAuth();
  const [showAppBanner, setShowAppBanner] = useState(false);

  // On native app: skip landing page entirely, go straight to dashboard or login
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      navigate(token ? (isAdmin ? '/admin' : '/dashboard') : '/login', { replace: true });
    }
  }, [token, isAdmin, navigate]);

  // On web mobile: show app download banner after 2s (once per session)
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    const dismissed = sessionStorage.getItem('app_banner_dismissed');
    if (dismissed) return;
    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    if (!isMobile) return;
    const t = setTimeout(() => setShowAppBanner(true), 2000);
    return () => clearTimeout(t);
  }, []);

  const dismissBanner = () => {
    setShowAppBanner(false);
    sessionStorage.setItem('app_banner_dismissed', '1');
  };

  if (Capacitor.isNativePlatform()) return null;

  const features = [
    {icon:Cake,title:'A cake made for them',desc:'Choose the frosting, stand, inscription and candles. Tap each flame or blow into the microphone, then cut and serve the first slice.',image:'/landing/cake-preview.jpg',imageAlt:'A decorated celebration cake ready to serve'},
    {icon:Lock,title:'An entrance that opens',desc:'Tap the diary, envelope, curtains or another themed object. Add an optional four-digit PIN before private memories appear.',image:'/landing/entrance-preview.webp',imageAlt:'A cinematic themed celebration entrance'},
    {icon:Camera,title:'A memory album made personal',desc:'Choose from nine themed albums, arrange photos and captions, and keep the original photographs alongside stickers.',image:'/landing/album-preview.jpg',imageAlt:'A themed celebration photo album'},
    {icon:Wand2,title:'Colors and handwriting',desc:'Start with a suggested palette, customize individual colors, and choose from 101 fonts for the words that matter.'},
    {icon:FlipHorizontal,title:'Scratch-to-reveal notes',desc:'Write a clue on the front and a personal message underneath.'},
    {icon:Music,title:'Their voice and soundtrack',desc:'Record a voice letter, choose background music, and give a personal video its own moment.'},
    {icon:Gamepad2,title:'Games and guest responses',desc:'Choose birthday challenges. Creators can revisit submitted wishes and quiz answers in the dashboard.'},
    {icon:Heart,title:'Your shared history',desc:'Tell your story with a relationship timeline, a themed letter and a final surprise.'},
    {icon:QrCode,title:'One designer QR code',desc:'Share the QR or celebration link. Update the cake and colors later from Dashboard › Appearance.'},
    {icon:Download,title:'An offline keepsake',desc:'Online celebrations last 30 days. Download a portable ZIP before expiry and decide whether guests can download a copy.'},
  ];

  const games = [
    { icon: PartyPopper, title: 'Balloon Pop',    desc: 'Pop all balloons to unlock rewards' },
    { icon: Gift,        title: 'Lucky Gift Box', desc: 'Find the winning gift box surprise' },
    { icon: Cake,        title: 'Catch The Cake', desc: 'Catch falling cakes with your basket' },
    { icon: Wand2,       title: 'Cake Decoration',desc: 'Drag & drop decorations on the cake' },
    { icon: Heart,       title: 'Memory Match',   desc: 'Match pairs of birthday cards' },
    { icon: CircleHelp,  title: 'Birthday Quiz',  desc: 'Answer fun questions about the birthday person' },
  ];

  const journey = [
    {icon:Lock,label:'Open the themed entrance and enter the optional PIN'},
    {icon:Mic,label:'Listen to a personal voice letter'},
    {icon:Cake,label:'Make a wish, blow out the candles and serve the cake'},
    {icon:Scissors,label:'Reveal handwritten clues and play the games'},
    {icon:Trophy,label:'Leave a wish and unwrap the surprise'},
    {icon:Image,label:'Turn through photos, notes and video'},
    {icon:Archive,label:'Save an offline copy when downloads are enabled'},
  ];

  return (
    <div className="min-h-screen bg-[#0A0F1F] overflow-hidden relative">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 backdrop-blur-md safe-top" style={{ backgroundColor: 'rgba(10,15,31,0.85)', paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)', paddingBottom: '12px' }}>
        <div className="flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-[#D4AF37]" />
          <span className="font-heading text-white text-lg">Celebration QR</span>
        </div>
        <div className="flex items-center gap-2">
          {token ? (
            <>
              <span className="text-[#94A3B8] text-sm hidden sm:block">Hi, {user?.name?.split(' ')[0]}</span>
              <Button size="sm" onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')} className="bg-white/10 hover:bg-white/20 text-white">
                <LayoutDashboard className="w-4 h-4 mr-1" /> Dashboard
              </Button>
            </>
          ) : (
            <>
              <a href={APK_URL} className="hidden sm:flex items-center gap-1 text-[#D4AF37] text-sm hover:underline">
                <Download className="w-4 h-4" /> App
              </a>
              <Button size="sm" onClick={() => navigate('/login')} variant="outline" className="border-white/10 text-white hover:bg-white/5">
                <LogIn className="w-4 h-4 mr-1" /> Sign In
              </Button>
              <Button size="sm" onClick={() => navigate('/login?mode=register')} className="btn-gold">
                <UserPlus className="w-4 h-4 mr-1" /> Sign Up
              </Button>
            </>
          )}
        </div>
      </nav>

      {/* ── App Download Banner (web mobile only) ── */}
      <AnimatePresence>
        {showAppBanner && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', damping: 20 }}
            className="fixed bottom-0 left-0 right-0 z-50 p-4"
          >
            <div className="max-w-lg mx-auto glass border border-[#D4AF37]/30 rounded-2xl p-4 flex items-center gap-4 shadow-2xl">
              <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/20 flex items-center justify-center shrink-0">
                <Smartphone className="w-6 h-6 text-[#D4AF37]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-heading text-sm">Get the App</p>
                <p className="text-[#94A3B8] text-xs">Better experience on Android</p>
              </div>
              <a
                href={APK_URL}
                onClick={dismissBanner}
                className="shrink-0 flex items-center gap-1.5 bg-[#D4AF37] text-black text-sm font-semibold px-4 py-2 rounded-full hover:bg-[#E5C548] transition-colors"
              >
                <Download className="w-4 h-4" /> Install
              </a>
              <button onClick={dismissBanner} className="shrink-0 text-[#94A3B8] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated background particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(30)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-[#D4AF37] rounded-full"
            initial={{ x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 800), y: Math.random() * (typeof window !== 'undefined' ? window.innerHeight : 600), opacity: 0.3 }}
            animate={{ y: [null, Math.random() * -200], opacity: [0.3, 0.8, 0.3] }}
            transition={{ duration: 3 + Math.random() * 2, repeat: Infinity, repeatType: 'reverse' }}
          />
        ))}
      </div>

      {/* ── Hero Section ── */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12 pt-24">
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="flex items-center gap-3 mb-8"
        >
          <Sparkles className="w-10 h-10 text-[#D4AF37]" />
          <span className="font-heading text-2xl sm:text-3xl text-white tracking-wide">Celebration QR</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="font-heading text-4xl sm:text-5xl lg:text-7xl text-center text-white mb-6 leading-tight"
        >
          Make a celebration<br />
          <span className="text-[#D4AF37]">only they could open</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="text-[#94A3B8] text-base sm:text-lg text-center max-w-2xl mb-10 px-4"
        >
          A personal celebration with a made-to-order cake, nine memory themes, voice letters, games and a keepsake QR code.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="flex flex-col sm:flex-row gap-4"
        >
          <Button
            data-testid="create-celebration-btn"
            onClick={() => navigate('/create')}
            className="btn-gold px-8 py-6 text-lg rounded-full flex items-center gap-2 gold-glow-hover"
          >
            <PartyPopper className="w-5 h-5" />
            Create Celebration
          </Button>
          <Button
            data-testid="view-dashboard-btn"
            onClick={() => navigate('/dashboard')}
            variant="outline"
            className="px-8 py-6 text-lg rounded-full border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37]/10"
          >
            View My Events
          </Button>
        </motion.div>

        {/* Floating badge strip */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1 }}
          className="mt-12 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 max-w-xl"
        >
          {[
            { icon: Cake, label: 'Candles' },
            { icon: Gamepad2, label: 'Games' },
            { icon: Camera, label: 'Photos' },
            { icon: Music, label: 'Music' },
            { icon: Film, label: 'Video' },
            { icon: Lock, label: 'PIN Lock' },
          ].map(({ icon: Icon, label }) => (
            <span key={label} className="inline-flex items-center gap-2 text-sm text-[#D4AF37]">
              <Icon className="w-4 h-4" aria-hidden="true" />
              {label}
            </span>
          ))}
        </motion.div>
      </div>

      {/* ── Features Section ── */}
      <div className="relative z-10 py-20 px-4">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className="font-heading text-3xl sm:text-4xl text-white mb-4">Everything In One Experience</h2>
          <p className="text-[#94A3B8] text-sm max-w-lg mx-auto">Every celebration comes packed with interactive moments designed to delight.</p>
        </motion.div>

        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.07 }}
              className={`glass rounded-2xl overflow-hidden hover:border-[#D4AF37]/40 transition-all duration-300 hover:-translate-y-1 ${feature.image ? 'text-left' : 'p-5 text-center'}`}
            >
              {feature.image && <img src={feature.image} alt={feature.imageAlt} loading="lazy" className="w-full h-28 object-cover" />}
              <div className={feature.image ? 'p-4' : ''}>
                {!feature.image && <feature.icon className="w-8 h-8 text-[#D4AF37] mx-auto mb-3" />}
                {feature.image && <feature.icon className="w-5 h-5 text-[#D4AF37] mb-2" />}
                <h3 className="font-heading text-sm text-white mb-1">{feature.title}</h3>
                <p className="text-[#94A3B8] text-xs">{feature.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <section className="relative z-10 px-4 py-14 max-w-5xl mx-auto">
        <h2 className="font-heading text-3xl text-white mb-2">Choose how the memories unfold</h2>
        <p className="text-slate-300 mb-6">Explore nine ways to tell the story. Cinematic Diary and Polaroid Memories are included on Standard; Premium unlocks every theme and supports up to 25 photos.</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">{Object.entries(memoryThemes).map(([id,design])=>
          <figure key={id} className="overflow-hidden rounded-xl bg-[#192237] border border-white/10"><img src={art(id,'preview.webp')} alt={`${design.name} theme preview`} loading="lazy" width="400" height="220" className="w-full aspect-video object-cover"/>
          <figcaption className="flex items-center justify-between gap-2 px-3 py-3 text-white"><span>{design.name}</span>{id === 'diary' || id === 'polaroid' ? <span className="shrink-0 rounded border border-white/15 px-2 py-1 text-[10px] uppercase tracking-wide text-[#CBD5E1]">Included</span> : <span className="shrink-0 rounded border border-[#D4AF37]/30 px-2 py-1 text-[10px] uppercase tracking-wide text-[#D4AF37]">Premium</span>}</figcaption></figure>)}</div>
      </section>

      {/* ── Games Showcase Section ── */}
      <div className="relative z-10 py-20 px-4 bg-[#131B2F]/50">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className="font-heading text-3xl sm:text-4xl text-white mb-4">Interactive Birthday Games</h2>
          <p className="text-[#94A3B8] text-sm max-w-lg mx-auto">Six unique games guests can play inside your celebration.</p>
        </motion.div>

        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-3 gap-5">
          {games.map((game, index) => (
            <motion.div
              key={game.title}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ scale: 1.04, y: -4 }}
              className="glass rounded-2xl p-6 text-center cursor-default border border-white/5 hover:border-[#D4AF37]/30 transition-all duration-300"
            >
              <motion.div
                className="w-12 h-12 mb-3 mx-auto rounded-xl bg-[#D4AF37]/10 flex items-center justify-center"
                animate={{ rotate: [0, 3, -3, 0] }}
                transition={{ duration: 3 + index * 0.5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <game.icon className="w-6 h-6 text-[#D4AF37]" aria-hidden="true" />
              </motion.div>
              <h3 className="font-heading text-base text-white mb-2">{game.title}</h3>
              <p className="text-[#94A3B8] text-xs">{game.desc}</p>
              <p className="mt-4 border-t border-white/10 pt-3 text-[10px] uppercase tracking-wider text-[#D4AF37]">Playable in your celebration</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── Journey Preview Section ── */}
      <div className="relative z-10 py-20 px-4">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className="font-heading text-3xl sm:text-4xl text-white mb-4">From scan to keepsake</h2>
          <p className="text-[#94A3B8] text-sm max-w-lg mx-auto">A guided celebration with personal moments at every turn.</p>
        </motion.div>

        <div className="max-w-sm mx-auto">
          {journey.map((step, index) => (
            <motion.div
              key={step.label}
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.08 }}
              className="flex items-center gap-4"
            >
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center glass border border-[#D4AF37]/30 text-xl gold-glow shrink-0">
                  <step.icon className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
                </div>
                {index < journey.length - 1 && (
                  <div className="w-px h-8 bg-gradient-to-b from-[#D4AF37]/40 to-transparent mt-1" />
                )}
              </div>
              <p className="font-heading text-white text-base pb-8">{step.label}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── Product Highlights Section ── */}
      <div className="relative z-10 py-20 px-4 bg-[#131B2F]/50">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className="font-heading text-3xl sm:text-4xl text-white mb-4">Everything You Get</h2>
          <p className="text-[#94A3B8] text-sm max-w-lg mx-auto">One link, endless surprises.</p>
        </motion.div>

        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-3 gap-5">
          {[
            { emoji: '⭐', value: '6', label: 'Interactive Games' },
            { emoji: '📸', value: '4 / 25', label: 'Standard / Premium photos' },
            { emoji: '🎵', value: '9', label: 'Memory themes' },
            { emoji: '✍️', value: '101', label: 'Font families' },
            { emoji: '⏳', value: '30 days', label: 'Online availability' },
            { emoji: '🎨', value: '50', label: 'Color Palettes' },
          ].map((item, index) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="glass rounded-2xl p-6 text-center hover:border-[#D4AF37]/30 transition-all"
            >
              <div className="text-3xl mb-2">{item.emoji}</div>
              <div className="font-heading text-3xl text-[#D4AF37] mb-1">{item.value}</div>
              <p className="text-[#94A3B8] text-xs">{item.label}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── How It Works ── */}
      <div className="relative z-10 py-14 px-4">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <h2 className="font-heading text-4xl sm:text-5xl text-white mb-3">How It Works</h2>
        </motion.div>

        <div className="max-w-4xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          {[
            { num: '01', title: 'Create Your Celebration',  desc: 'Upload photos, music, messages, themes and games.' },
            { num: '02', title: 'Generate QR Code',         desc: 'Instantly create your personalized celebration page.' },
            { num: '03', title: 'Share & Surprise',         desc: 'Send the QR code and let them experience the journey.' },
          ].map((step, index) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.2 }}
              className="text-center flex-1"
            >
              <div className="w-16 h-16 rounded-full bg-[#D4AF37]/20 flex items-center justify-center mx-auto mb-4 gold-glow">
                <span className="font-heading text-2xl text-[#D4AF37]">{step.num}</span>
              </div>
              <h3 className="font-heading text-xl text-white mb-2">{step.title}</h3>
              <p className="text-[#94A3B8] text-sm">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── Final CTA ── */}
      <div className="relative z-10 py-20 px-4 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-2xl mx-auto glass rounded-3xl p-10"
        >
          <Sparkles className="w-12 h-12 text-[#D4AF37] mx-auto mb-6" />
          <h2 className="font-heading text-2xl sm:text-3xl text-white mb-4">
            Ready To Create An Unforgettable Birthday Experience?
          </h2>
          <p className="text-[#94A3B8] mb-8">
            Create interactive celebrations with games, memories, music, videos and surprises.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              data-testid="footer-create-btn"
              onClick={() => navigate('/create')}
              className="btn-gold h-12 px-10 py-0 text-base rounded-full gold-glow-hover"
            >
              Start Creating Now
            </Button>
            <a
              href={APK_URL}
              className="inline-flex h-12 items-center justify-center gap-2 px-10 py-0 text-base rounded-full border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors"
            >
              <Download className="w-5 h-5" /> Download App
            </a>
          </div>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 py-8 px-4 border-t border-white/10">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#D4AF37]" />
            <span className="text-white font-heading">Celebration QR</span>
          </div>
          <p className="text-[#94A3B8] text-sm">
            Created by <span className="text-[#D4AF37]">Sudhanshu Kumar</span>
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
