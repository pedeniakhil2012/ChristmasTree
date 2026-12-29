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
  Trash2,
} from 'lucide-react';
import {
  clearViewerToken,
  deleteCapture,
  fetchCaptures,
  fetchLiveCamera,
  sendCameraCommand,
  testSmtpEmail,
} from '../utils/api';

export default function SecurityDashboard({ userName, onLogout, onSwitchToCameraMode }) {
  const [liveState, setLiveState] = useState(null);
  const [tab, setTab] = useState('2h');
  const [captures, setCaptures] = useState([]);
  const [loadingCaps, setLoadingCaps] = useState(false);
  const [emailStatus, setEmailStatus] = useState(null);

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
    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const res = await fetchLiveCamera();
        if (active && res?.state) setLiveState(res.state);
      } catch {
        // ignore
      } finally {
        inFlight = false;
      }
    };
    poll();
    const timer = setInterval(poll, 220);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleCommand = async (patch) => {
    const res = await sendCameraCommand(patch);
    setLiveState((prev) => ({ ...(prev || {}), ...res }));
  };

  const handleTakeLivePhoto = async () => {
    await handleCommand({ take_photo: true });
    setEmailStatus({ ok: true, msg: 'Live photo shutter triggered! Saving to Last 2 Hours...' });
    setTimeout(() => {
      loadCaptures();
    }, 1500);
  };

  const handleTestEmail = async () => {
    setEmailStatus({ ok: null, msg: 'Sending test email...' });
    try {
      await testSmtpEmail();
      setEmailStatus({ ok: true, msg: 'Test email sent to all 3 Gmail addresses!' });
    } catch (err) {
      setEmailStatus({ ok: false, msg: err.message });
    }
  };

  const panX = Number(liveState?.pan_x || 0);
  const panY = Number(liveState?.pan_y || 0);
  const zoom = Number(liveState?.zoom || 1);

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900">
      {/* Minimalist White Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-3 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                SmartCam AI
              </h1>
              <p className="text-[11px] font-medium text-emerald-600">Face ID: {userName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestEmail}
              className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <MailCheck className="h-3.5 w-3.5" /> Test Email
            </button>
            <button
              type="button"
              onClick={onSwitchToCameraMode}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Phone Cam
            </button>
            <button
              type="button"
              onClick={() => {
                clearViewerToken();
                onLogout();
              }}
              className="flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 p-3 sm:space-y-6 sm:p-6">
        {emailStatus && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-medium ${
              emailStatus.ok === true
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : emailStatus.ok === false
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            {emailStatus.msg}
          </div>
        )}
        {/* Live Video + Remote Controls */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
          <div className="lg:col-span-2">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm">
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
                  <Camera className="h-9 w-9 text-slate-500" />
                  <p className="mt-2 text-sm font-medium text-slate-200">
                    Waiting for Phone Camera...
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-400">
                    Open &ldquo;Phone Cam&rdquo; on your Android phone and tap Start AI Security Camera.
                  </p>
                </div>
              )}
              <div className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-slate-900 shadow-sm">
                ● LIVE • {liveState?.facing_mode === 'user' ? 'Front' : 'Back'} • {zoom.toFixed(1)}x
              </div>
            </div>
          </div>

          {/* Remote Camera Controls */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Camera Controls
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Turn, flash, pan, or zoom remotely.
              </p>

              <button
                type="button"
                onClick={handleTakeLivePhoto}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition active:scale-95 hover:bg-emerald-500"
              >
                <Camera className="h-4 w-4" /> Take Live Photo
              </button>

              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCommand({
                      facing_mode: liveState?.facing_mode === 'user' ? 'environment' : 'user',
                    })
                  }
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <RotateCw className="h-4 w-4" /> Turn Cam
                </button>

                <button
                  type="button"
                  onClick={() => handleCommand({ torch: !liveState?.torch })}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    liveState?.torch
                      ? 'border-amber-300 bg-amber-100 text-amber-900'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Flashlight className="h-4 w-4" /> {liveState?.torch ? 'Flash ON' : 'Flash OFF'}
                </button>
              </div>

              {/* Pan Pad */}
              <div className="mt-5">
                <div className="mb-2 text-xs font-medium text-slate-600">Digital Pan / Tilt</div>
                <div className="mx-auto grid w-36 grid-cols-3 gap-1.5">
                  <div />
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_y: Math.min(80, panY + 20) })}
                    className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    title="Tilt Up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_x: Math.min(80, panX + 20) })}
                    className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    title="Pan Left"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_x: 0, pan_y: 0, zoom: 1 })}
                    className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    title="Reset"
                  >
                    1x
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_x: Math.max(-80, panX - 20) })}
                    className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    title="Pan Right"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handleCommand({ pan_y: Math.max(-80, panY - 20) })}
                    className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    title="Tilt Down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <div />
                </div>
              </div>
            </div>

            {/* Zoom */}
            <div className="mt-5">
              <div className="mb-1 flex items-center justify-between text-xs text-slate-600">
                <span className="flex items-center gap-1 font-medium">
                  <ZoomIn className="h-3.5 w-3.5" /> Zoom
                </span>
                <span className="font-semibold text-slate-900">{zoom.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="1"
                max="3"
                step="0.2"
                value={zoom}
                onChange={(e) => handleCommand({ zoom: Number(e.target.value) })}
                className="w-full accent-slate-900"
              />
            </div>
          </div>
        </section>

        {/* Last 2 Hours & Anomalous Photos/Videos */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 sm:flex">
              <button
                type="button"
                onClick={() => setTab('2h')}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  tab === '2h'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Last 2 Hours</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('anomalies')}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  tab === 'anomalies'
                    ? 'bg-white text-rose-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Anomalies</span>
              </button>
            </div>

            <button
              type="button"
              onClick={loadCaptures}
              className="flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingCaps ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {captures.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 py-12 text-center text-sm text-slate-400">
              No {tab === 'anomalies' ? 'anomalous detections' : 'captures in the last 2 hours'} yet.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {captures.map((item) => (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border bg-slate-50 ${
                    item.is_anomaly ? 'border-rose-200' : 'border-slate-200'
                  }`}
                >
                  <div className="aspect-video bg-slate-900">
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
                  <div className="bg-white p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          item.is_anomaly
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.detection_label}
                      </span>
                      {item.email_sent && (
                        <span className="flex items-center gap-1 font-medium text-emerald-600">
                          <MailCheck className="h-3.5 w-3.5" /> Emailed
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-slate-500">
                      <span>{item.detected_at_ist}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCapture(item.id);
                          setCaptures((prev) => prev.filter((c) => c.id !== item.id));
                        }}
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50"
                        title="Delete photo or video"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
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
