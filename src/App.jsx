import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Gift, Music, VolumeX, Shield, Sparkles, Lock } from 'lucide-react';
import ChristmasScene from './components/ChristmasScene';
import CreateModal from './components/CreateModal';
import InspectModal from './components/InspectModal';
import AdminModal from './components/AdminModal';
import { fetchConfig, fetchPublicItems, isRemoteBackend } from './utils/api';
import { musicEngine } from './utils/musicEngine';

export default function App() {
  const [config, setConfig] = useState(null);
  const [items, setItems] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [createTab, setCreateTab] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [songKey, setSongKey] = useState('jingle');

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
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* 3D Interactive Scene */}
      <ChristmasScene items={items} onSelectItem={setSelectedItem} />

      {/* Top Navigation Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
        <div className="pointer-events-auto rounded-2xl border border-slate-700/60 bg-slate-900/80 px-4 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎄</span>
            <h1 className="font-display text-lg font-bold tracking-tight text-amber-200 sm:text-xl">
              North Pole 3D Tree
            </h1>
            <span
              className={`ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                revealed
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {revealed ? (
                <>
                  <Sparkles className="h-3 w-3" /> Dec 25 Revealed!
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> Reveals Dec 25
                </>
              )}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Drag to rotate • Click any ✉️ envelope or 🎁 gift under the tree
            {!isRemoteBackend() && ' • Local Demo Mode'}
          </p>
        </div>

        {/* Music & Admin Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/85 p-1.5 backdrop-blur-md">
            <button
              type="button"
              onClick={handleToggleMusic}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                musicPlaying
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {musicPlaying ? <Music className="h-3.5 w-3.5 animate-pulse" /> : <VolumeX className="h-3.5 w-3.5" />}
              {musicPlaying ? 'Playing' : 'Play Music'}
            </button>
            <select
              value={songKey}
              onChange={handleSongChange}
              aria-label="Select Christmas Song"
              className="rounded-lg bg-slate-950 px-2 py-1.5 text-xs text-slate-200 focus:outline-none"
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
            onClick={() => setAdminOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-900/85 px-3.5 py-2 text-xs font-semibold text-amber-200 backdrop-blur-md transition hover:bg-slate-800"
          >
            <Shield className="h-4 w-4" /> Admin
          </button>
        </div>
      </header>

      {/* Bottom Action Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-center gap-3 p-5 sm:p-6">
        <button
          type="button"
          onClick={() => setCreateTab('letter')}
          className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-600/95 px-5 py-3 text-sm font-bold text-white shadow-xl backdrop-blur-md transition hover:scale-[1.02] hover:bg-sky-500"
        >
          <Mail className="h-4 w-4" /> Write Free Letter
        </button>

        <button
          type="button"
          onClick={() => setCreateTab('gift')}
          className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-amber-300/50 bg-rose-600/95 px-5 py-3 text-sm font-bold text-white shadow-xl backdrop-blur-md transition hover:scale-[1.02] hover:bg-rose-500"
        >
          <Gift className="h-4 w-4" /> Send ₹10 Special Gift Box (Photo + Audio)
        </button>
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

      <AdminModal
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        onDataChanged={loadData}
      />
    </div>
  );
}
