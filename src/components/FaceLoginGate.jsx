import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import { ShieldCheck, ScanFace, UserPlus, Camera, AlertCircle, CheckCircle2 } from 'lucide-react';
import { fetchAuthStatus, registerFace, verifyFace } from '../utils/api';

export default function FaceLoginGate({ onAuthenticated, onSwitchToCameraMode }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [hasFaces, setHasFaces] = useState(true);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('Pedeni Akhil');
  const [setupPin, setSetupPin] = useState('');
  const [status, setStatus] = useState('Loading Face Recognition AI...');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
            ? 'Look at the camera and tap Scan Face to Login.'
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

  const captureDescriptor = async () => {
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
    return Array.from(detection.descriptor);
  };

  const handleScanLogin = async () => {
    setError('');
    setBusy(true);
    setStatus('Scanning face & verifying...');
    try {
      const descriptor = await captureDescriptor();
      const res = await verifyFace(descriptor);
      setStatus(`Welcome back, ${res.name}!`);
      onAuthenticated(res);
    } catch (err) {
      setError(err.message || 'Face verification failed.');
      setStatus('Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterFace = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    setStatus('Capturing 128-D face signature...');
    try {
      const descriptor = await captureDescriptor();
      await registerFace({ name, descriptor, setupPin });
      setHasFaces(true);
      setSetupPin('');
      setMode('login');
      setStatus('Face registered! Tap Scan Face to Login now.');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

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
              <p className="text-xs text-slate-500">Face Recognition Login</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToCameraMode}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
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
            disabled={!hasFaces}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition disabled:opacity-40 ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <ScanFace className="h-4 w-4" /> Face Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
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
            <div className="h-40 w-32 rounded-full border-2 border-dashed border-white/70 sm:h-44 sm:w-36" />
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          {modelsLoaded ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <ScanFace className="h-4 w-4 shrink-0 animate-pulse text-slate-500" />
          )}
          <span>{status}</span>
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'login' ? (
          <button
            type="button"
            disabled={!modelsLoaded || busy}
            onClick={handleScanLogin}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            <ScanFace className="h-4 w-4" />
            {busy ? 'Verifying Face...' : 'Scan Face to Unlock'}
          </button>
        ) : (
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
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {busy ? 'Saving Face...' : 'Capture & Register Face'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
