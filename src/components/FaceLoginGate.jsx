import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import {
  ShieldCheck,
  ScanFace,
  UserPlus,
  Camera,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { fetchAuthStatus, registerFace, reportFailedLogin, verifyFace } from '../utils/api';

export default function FaceLoginGate({ onAuthenticated, onSwitchToCameraMode }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const verifyingRef = useRef(false);
  const lastFailAlertRef = useRef(0);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [hasFaces, setHasFaces] = useState(true);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('Pedeni Akhil');
  const [setupPin, setSetupPin] = useState('');
  const [status, setStatus] = useState('Loading Face Recognition AI...');
  const [faceDetected, setFaceDetected] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [welcomeUser, setWelcomeUser] = useState(null);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [auth] = await Promise.all([
          fetchAuthStatus(),
          faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
          faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
          faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
        ]);
        if (!active) return;
        setHasFaces(auth.hasFaces);
        if (!auth.hasFaces) setMode('register');
        setModelsLoaded(true);
        setStatus('Starting front camera...');

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setStatus(
          auth.hasFaces
            ? 'Looking for your face automatically...'
            : 'No face registered yet. Register your face with Setup PIN.'
        );
      } catch (err) {
        setError(err.message || 'Could not initialize camera or Face AI models.');
      }
    }
    init();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const capturePhotoBlob = () =>
    new Promise((resolve) => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        resolve(null);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 480;
      canvas.height = video.videoHeight || 360;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.8);
    });

  // Automatic hands-free face detection & verification (no login button needed)
  useEffect(() => {
    if (mode !== 'login' || !modelsLoaded || !hasFaces || welcomeUser) return;

    let active = true;
    const detectorOpts = new faceapi.TinyFaceDetectorOptions({
      inputSize: 224,
      scoreThreshold: 0.5,
    });

    const timer = setInterval(async () => {
      if (!active || verifyingRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      verifyingRef.current = true;
      try {
        const fastCheck = await faceapi.detectSingleFace(video, detectorOpts);
        if (!active) return;

        if (!fastCheck) {
          setFaceDetected(false);
          setStatus('Looking for your face automatically...');
          return;
        }

        // Face detected -> notify UI immediately, then compute descriptor
        setFaceDetected(true);
        setBusy(true);
        setError('');
        setStatus('Face Detected! Verifying identity...');

        const detection = await faceapi
          .detectSingleFace(video, detectorOpts)
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (!active || !detection) return;

        const descriptor = Array.from(detection.descriptor);
        try {
          const res = await verifyFace(descriptor);
          if (!active) return;
          setWelcomeUser(res);
          setTimeout(() => {
            onAuthenticated(res);
          }, 1600);
        } catch (err) {
          if (!active) return;
          const reason = err.message || 'Face not recognized.';
          setError(reason);
          setStatus('Face Detected — Access Denied');

          const now = Date.now();
          if (now - lastFailAlertRef.current > 15000) {
            lastFailAlertRef.current = now;
            const photoBlob = await capturePhotoBlob();
            reportFailedLogin({ photoBlob, reason }).catch(() => {});
          }
        } finally {
          if (active) setBusy(false);
        }
      } catch {
        // ignore transient frame error
      } finally {
        verifyingRef.current = false;
      }
    }, 950);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [mode, modelsLoaded, hasFaces, welcomeUser, onAuthenticated]);

  const handleRegisterFace = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    setStatus('Detecting & registering face...');
    try {
      if (!videoRef.current || !modelsLoaded) {
        throw new Error('Camera or AI models not ready.');
      }
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        throw new Error('No face detected. Center your face in good lighting and try again.');
      }

      setFaceDetected(true);
      await registerFace({
        name,
        descriptor: Array.from(detection.descriptor),
        setupPin,
      });
      setHasFaces(true);
      setSetupPin('');
      setMode('login');
      setStatus('Face registered! Looking for your face automatically...');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  if (welcomeUser) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 p-4 text-slate-900">
        <div className="w-full max-w-sm rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm transition-all">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 animate-bounce">
            <Sparkles className="h-8 w-8" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-emerald-600">
            Face Detected &amp; Verified
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {welcomeUser.name}!
          </h2>
          <p className="mt-2 text-xs text-slate-500">Opening your live security dashboard...</p>
          <div className="mt-5 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 p-3 text-slate-900 sm:p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                SmartCam Security
              </h1>
              <p className="text-xs text-slate-500">Automatic Face Recognition</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToCameraMode}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition active:scale-95 hover:bg-slate-100"
            title="Use this phone as the Security Camera"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Phone Cam</span>
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            disabled={!hasFaces || busy}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-40 ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <ScanFace className="h-4 w-4" /> Auto Face Scan
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-40 ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <UserPlus className="h-4 w-4" /> Register Face
          </button>
        </div>

        {/* Live Face Camera Preview */}
        <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="h-full w-full -scale-x-100 object-cover"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={`h-40 w-32 rounded-full border-2 border-dashed transition sm:h-44 sm:w-36 ${
                faceDetected
                  ? 'border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.4)]'
                  : 'border-white/70'
              }`}
            />
          </div>
          {faceDetected && (
            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow">
              <CheckCircle2 className="h-3.5 w-3.5" /> Face Detected
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          {busy || !modelsLoaded || (mode === 'login' && !faceDetected) ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-700" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span className="font-medium">{status}</span>
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegisterFace} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Your Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Setup PIN (default: 2026)
              </label>
              <input
                type="password"
                required
                value={setupPin}
                onChange={(e) => setSetupPin(e.target.value)}
                placeholder="Enter Setup PIN"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!modelsLoaded || busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-slate-800 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {busy ? 'Registering Face...' : 'Capture & Register Face'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
