import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Music, VolumeX, Shield, Sparkles, Lock, ListChecks, Palette } from 'lucide-react';
import ChristmasScene from './components/ChristmasScene';
import CreateModal from './components/CreateModal';
import InspectModal from './components/InspectModal';
import AdminModal from './components/AdminModal';
import WishesDrawer from './components/WishesDrawer';
import { fetchPublicItems } from './utils/api';
import { musicEngine } from './utils/musicEngine';

const BG_THEMES = [
  { id: 'aurora', label: 'Northern Lights' },
  { id: 'village', label: 'Snowy Village' },
  { id: 'starlight', label: 'Starlight' },
  { id: 'classic', label: 'Classic' },
];

const REVEAL_TIMESTAMP = Date.parse('2026-12-25T00:00:00+05:30');

function formatCountdown(ms) {
  if (ms <= 0) return '0s';
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

export default function App() {
  const [items, setItems] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [countdown, setCountdown] = useState(() =>
    formatCountdown(REVEAL_TIMESTAMP - Date.now())
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [wishesOpen, setWishesOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(true);
  const [songKey, setSongKey] = useState('jingle');
  const [bgTheme, setBgTheme] = useState('aurora');

  const loadData = useCallback(async () => {
    try {
      const pub = await fetchPublicItems();
      setItems(pub.items || []);
      setRevealed(!!pub.revealed);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadData();
    try {
      musicEngine.start('jingle');
    } catch {
      // Browser may block AudioContext until first gesture
    }

    const unlockAudio = () => {
      musicEngine.resumeIfNeeded();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    // Live countdown + auto-open for everyone the moment Dec 25 (IST) arrives
    const tick = setInterval(() => {
      const remaining = REVEAL_TIMESTAMP - Date.now();
      if (remaining <= 0) {
        setCountdown('');
        loadData();
        clearInterval(tick);
      } else {
        setCountdown(formatCountdown(remaining));
      }
    }, 1000);

    return () => {
      clearInterval(tick);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      musicEngine.stop();
    };
  }, [loadData]);

  const handleToggleMusic = () => {
    const playing = musicEngine.toggle(songKey);
    setMusicPlaying(playing);
  };

  const handleSongChange = (e) => {
    const next = e.target.value;
    setSongKey(next);
    if (musicPlaying) {
      musicEngine.start(next);
    }
  };

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#061812] text-white">
      {/* 3D Interactive Scene */}
      <ChristmasScene items={items} bgTheme={bgTheme} onSelectItem={setSelectedItem} />

      {/* Responsive Evergreen Top Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-amber-200/20 bg-[#0d2d22]/85 px-3 py-1.5 shadow-xl backdrop-blur-md sm:px-4 sm:py-2">
            <span className="text-base sm:text-lg">🎄</span>
            <h1 className="font-display text-sm font-bold text-amber-100 sm:text-lg">
              Pedeni Akhil’s Tree
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-[11px] ${
                revealed
                  ? 'bg-emerald-500/25 text-emerald-200'
                  : 'bg-amber-400/20 text-amber-200'
              }`}
            >
              {revealed ? (
                <>
                  <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> Opened
                </>
              ) : (
                <>
                  <Lock className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> {countdown ? `Opens in ${countdown}` : 'Dec 25'}
                </>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            className="pointer-events-auto flex items-center gap-1 rounded-full border border-amber-300/35 bg-[#0d2d22]/85 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-md sm:hidden"
          >
            <Shield className="h-3.5 w-3.5" /> Admin
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-0">
          <div className="flex shrink-0 items-center gap-1 rounded-full border border-amber-200/20 bg-[#0d2d22]/85 px-2.5 py-1.5 text-[11px] backdrop-blur-md sm:px-3 sm:text-xs">
            <Palette className="h-3.5 w-3.5 text-amber-200" />
            <select
              value={bgTheme}
              onChange={(e) => setBgTheme(e.target.value)}
              aria-label="Select Background Theme"
              className="bg-transparent font-medium text-amber-100 focus:outline-none"
            >
              {BG_THEMES.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0d2d22] text-white">
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-full border border-amber-200/20 bg-[#0d2d22]/85 p-1 backdrop-blur-md">
            <button
              type="button"
              onClick={handleToggleMusic}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 sm:text-xs ${
                musicPlaying
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/10 text-amber-100 hover:bg-white/20'
              }`}
            >
              {musicPlaying ? <Music className="h-3.5 w-3.5 animate-pulse" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{musicPlaying ? 'ON' : 'Music'}</span>
            </button>
            <select
              value={songKey}
              onChange={handleSongChange}
              aria-label="Select Christmas Song"
              className="hidden max-w-[170px] truncate rounded-full bg-[#082017] px-2.5 py-1 text-xs text-emerald-100 focus:outline-none md:block"
            >
              {musicEngine.getSongs().map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setWishesOpen(true)}
            className="flex shrink-0 items-center gap-1 rounded-full border border-amber-200/25 bg-[#0d2d22]/85 px-3 py-1.5 text-[11px] font-semibold text-amber-100 backdrop-blur-md transition hover:bg-[#144031] sm:py-2 sm:text-xs"
          >
            <ListChecks className="h-3.5 w-3.5 text-amber-300" /> Wishes ({items.length})
          </button>

          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            className="hidden shrink-0 items-center gap-1.5 rounded-full border border-amber-300/35 bg-[#0d2d22]/85 px-3.5 py-2 text-xs font-semibold text-amber-200 backdrop-blur-md transition hover:bg-[#144031] sm:flex"
          >
            <Shield className="h-4 w-4" /> Admin
          </button>
        </div>
      </header>

      {/* Single Clean Cranberry-Red CTA at Bottom */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 sm:p-6">
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="pointer-events-auto flex items-center justify-center gap-2 rounded-full border border-amber-200/30 bg-[#b91c1c] px-6 py-3 text-sm font-bold text-white shadow-xl transition hover:scale-[1.02] hover:bg-[#dc2626]"
        >
          <Mail className="h-4 w-4" />
          <span>Decorate with Letter &amp; Audio →</span>
        </button>
      </div>

      {/* Modals */}
      <CreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadData}
      />

      <InspectModal item={selectedItem} onClose={() => setSelectedItem(null)} />

      <WishesDrawer
        isOpen={wishesOpen}
        items={items}
        revealed={revealed}
        onClose={() => setWishesOpen(false)}
        onSelectItem={setSelectedItem}
      />

      <AdminModal
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        onDataChanged={loadData}
      />
    </div>
  );
}
