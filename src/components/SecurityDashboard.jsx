import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  RotateCw,
  Flashlight,
  ZoomIn,
  Clock,
  ShieldAlert,
  LogOut,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import {
  clearViewerToken,
  fetchCaptures,
  fetchLiveCamera,
  sendCameraCommand,
} from '../utils/api';

export default function SecurityDashboard({ userName, onLogout, onSwitchToCameraMode }) {
  const [liveState, setLiveState] = useState(null);
  const [tab, setTab] = useState('2h'); // '2h' | 'anomalies'
  const [captures, setCaptures] = useState([]);
  const [loadingCaps, setLoadingCaps] = useState(false);

  const loadCaptures = useCallback(async () => {
    setLoadingCaps(true);
    try {
      const res = await fetchCaptures({
        range: tab === '2h' ? '2h' : 'all',
        anomalyOnly: tab === 'anomalies',
      });
      setCaptures(res.items || []);
    } catch (err) {
      if (err.message?.includes('Unauthorized')) onLogout();
    } finally {
      setLoadingCaps(false);
    }
  }, [tab, onLogout]);

  useEffect(() => {
    loadCaptures();
    const capTimer = setInterval(loadCaptures, 15000);
    return () => clearInterval(capTimer);
  }, [loadCaptures]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetchLiveCamera();
        if (active && res?.state) setLiveState(res.state);
      } catch {
        // ignore transient errors
      }
    };
    poll();
    const timer = setInterval(poll, 900);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleCommand = async (patch) => {
    const res = await sendCameraCommand(patch);
    setLiveState((prev) => ({ ...(prev || {}), ...res }));
  };

  const panX = Number(liveState?.pan_x || 0);
  const panY = Number(liveState?.pan_y || 0);
  const zoom = Number(liveState?.zoom || 1);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">SmartCam AI Security Dashboard</h1>
              <p className="text-xs text-emerald-400">Verified Face ID: {userName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSwitchToCameraMode}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-slate-700"
            >
              Open Phone Camera Mode
            </button>
            <button
              type="button"
              onClick={() => {
                clearViewerToken();
                onLogout();
              }}
              className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/60"
            >
              <LogOut className="h-3.5 w-3.5" /> Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        {/* Live Video + Remote Camera Turn/Flash/Zoom Controls */}
        <section className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-black aspect-video">
              {liveState?.live_frame ? (
                <img
                  src={liveState.live_frame}
                  alt="Live phone camera stream"
                  style={{
                    transform: `scale(${zoom}) translate(${panX}px, ${panY}px)`,
                  }}
                  className="h-full w-full object-cover transition-transform duration-200"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-400">
                  <Camera className="h-10 w-10 text-slate-600" />
                  <p className="mt-2 text-sm font-medium text-slate-300">
                    Waiting for Phone Camera Stream...
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Open &ldquo;Phone Camera Mode&rdquo; on your Android phone (or APK) and tap Start AI Security Camera.
                  </p>
                </div>
              )}
              <div className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                ● LIVE • {liveState?.facing_mode === 'user' ? 'Front Cam' : 'Back Cam'} • {zoom.toFixed(1)}x
              </div>
            </div>
          </div>

          {/* Remote Camera Controls */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                Remote Camera Controls
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Turn, flip, flash, or zoom your phone camera from anywhere.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCommand({
                      facing_mode: liveState?.facing_mode === 'user' ? 'environment' : 'user',
                    })
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-sky-500"
                >
                  <RotateCw className="h-4 w-4" /> Turn / Flip Cam
                </button>

                <button
                  type="button"
                  onClick={() => handleCommand({ torch: !liveState?.torch })}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                    liveState?.torch
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Flashlight className="h-4 w-4" /> {liveState?.torch ? 'Flash ON' : 'Flash OFF'}
                </button>
              </div>

              {/* Pan Pad */}
              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold text-slate-300">Digital Pan / Tilt</div>
                <div className="mx-auto grid w-36 grid-cols-3 gap-1.5">
                  <div />
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_y: Math.min(80, panY + 20) })}
                    className="flex h-9 items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700"
                    title="Tilt Up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_x: Math.min(80, panX + 20) })}
                    className="flex h-9 items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700"
                    title="Pan Left"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_x: 0, pan_y: 0, zoom: 1 })}
                    className="flex h-9 items-center justify-center rounded-lg bg-slate-800 text-[10px] font-bold hover:bg-slate-700"
                    title="Center"
                  >
                    1x
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_x: Math.max(-80, panX - 20) })}
                    className="flex h-9 items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700"
                    title="Pan Right"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_y: Math.max(-80, panY - 20) })}
                    className="flex h-9 items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700"
                    title="Tilt Down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <div />
                </div>
              </div>
            </div>

            {/* Zoom Slider */}
            <div className="mt-5">
              <div className="mb-1 flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1 font-semibold">
                  <ZoomIn className="h-3.5 w-3.5" /> Zoom
                </span>
                <span>{zoom.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="1"
                max="3"
                step="0.2"
                value={zoom}
                onChange={(e) => handleCommand({ zoom: Number(e.target.value) })}
                className="w-full accent-sky-500"
              />
            </div>
          </div>
        </section>

        {/* Last 2 Hours & Anomalous Photos/Videos */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2 rounded-xl bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setTab('2h')}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                  tab === '2h' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Clock className="h-4 w-4" /> Last 2 Hours Photos &amp; Videos
              </button>
              <button
                type="button"
                onClick={() => setTab('anomalies')}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                  tab === 'anomalies' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldAlert className="h-4 w-4" /> Anomalous &amp; Person Detections
              </button>
            </div>

            <button
              type="button"
              onClick={loadCaptures}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingCaps ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {captures.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-400">
              No {tab === 'anomalies' ? 'anomalous detections' : 'captures in the last 2 hours'} yet.
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {captures.map((item) => (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border bg-slate-950 ${
                    item.is_anomaly ? 'border-rose-500/40' : 'border-slate-800'
                  }`}
                >
                  <div className="aspect-video bg-black">
                    {item.kind === 'video' ? (
                      <video controls src={item.url} className="h-full w-full object-cover" />
                    ) : (
                      <img
                        src={item.url}
                        alt={item.detection_label}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          item.is_anomaly
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {item.detection_label}
                      </span>
                      {item.email_sent && (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <MailCheck className="h-3.5 w-3.5" /> Emailed
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-slate-400">{item.detected_at_ist}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
