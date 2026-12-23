import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Gift, Music, VolumeX, Shield, Sparkles, Lock, ListChecks, Palette } from 'lucide-react';
import ChristmasScene from './components/ChristmasScene';
import CreateModal from './components/CreateModal';
import InspectModal from './components/InspectModal';
import AdminModal from './components/AdminModal';
import WishesDrawer from './components/WishesDrawer';
import { fetchConfig, fetchPublicItems } from './utils/api';
import { musicEngine } from './utils/musicEngine';

const BG_THEMES = [
  { id: 'aurora', label: 'Northern Lights' },
  { id: 'village', label: 'Snowy Village' },
  { id: 'starlight', label: 'Starlight' },
  { id: 'classic', label: 'Classic' },
];

export default function App() {
  const [config, setConfig] = useState(null);
  const [items, setItems] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [createTab, setCreateTab] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [wishesOpen, setWishesOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [songKey, setSongKey] = useState('jingle');
  const [bgTheme, setBgTheme] = useState('aurora');

  const loadData = useCallback(async () => {
    try {
      const [cfg, pub] = await Promise.all([fetchConfig(), fetchPublicItems()]);
      setConfig(cfg);
      setItems(pub.items || []);
      setRevealed(!!pub.revealed);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadData();
    return () => musicEngine.stop();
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

      {/* Mobile-Friendly Responsive Evergreen Top Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
        {/* Title + Badge + Mobile Quick Icons */}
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
                  <Lock className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> Dec 25
                </>
              )}
            </span>
          </div>

          {/* Mobile-only Admin button on top-right so row 1 stays tidy */}
          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            className="pointer-events-auto flex items-center gap-1 rounded-full border border-amber-300/35 bg-[#0d2d22]/85 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-md sm:hidden"
          >
            <Shield className="h-3.5 w-3.5" /> Admin
          </button>
        </div>

        {/* Controls Row: Compact on mobile, full pills on desktop */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-0">
          {/* Background Theme */}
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

          {/* Background Music */}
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

          {/* Wishes (N) */}
          <button
            type="button"
            onClick={() => setWishesOpen(true)}
            className="flex shrink-0 items-center gap-1 rounded-full border border-amber-200/25 bg-[#0d2d22]/85 px-3 py-1.5 text-[11px] font-semibold text-amber-100 backdrop-blur-md transition hover:bg-[#144031] sm:py-2 sm:text-xs"
          >
            <ListChecks className="h-3.5 w-3.5 text-amber-300" /> Wishes ({items.length})
          </button>

          {/* Desktop Admin button */}
          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            className="hidden shrink-0 items-center gap-1.5 rounded-full border border-amber-300/35 bg-[#0d2d22]/85 px-3.5 py-2 text-xs font-semibold text-amber-200 backdrop-blur-md transition hover:bg-[#144031] sm:flex"
          >
            <Shield className="h-4 w-4" /> Admin
          </button>
        </div>
      </header>

      {/* Responsive Bottom Action Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3 sm:p-6">
        <div className="mx-auto grid max-w-md grid-cols-2 gap-2 sm:flex sm:max-w-none sm:justify-center sm:gap-3">
          <button
            type="button"
            onClick={() => setCreateTab('letter')}
            className="pointer-events-auto flex items-center justify-center gap-1.5 rounded-full border border-amber-200/30 bg-[#b91c1c] px-3 py-2.5 text-xs font-bold text-white shadow-xl transition hover:scale-[1.02] hover:bg-[#dc2626] sm:px-6 sm:py-3 sm:text-sm"
          >
            <Mail className="h-4 w-4 shrink-0" />
            <span className="truncate">Write Letter</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateTab('gift')}
            className="pointer-events-auto flex items-center justify-center gap-1.5 rounded-full border border-amber-300/45 bg-[#991b1b] px-3 py-2.5 text-xs font-bold text-amber-100 shadow-xl transition hover:scale-[1.02] hover:bg-[#b91c1c] sm:px-6 sm:py-3 sm:text-sm"
          >
            <Gift className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="truncate">₹10 Gift Box</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      <CreateModal
        isOpen={Boolean(createTab)}
        initialTab={createTab || 'letter'}
        config={config}
        onClose={() => setCreateTab(null)}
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
