import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import { Camera, ArrowLeft, ShieldAlert, Radio, KeyRound, Activity } from 'lucide-react';
import { pushCameraFrame, uploadCapture } from '../utils/api';

export default function PhoneCameraBroadcaster({ onBackToViewer }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const modelRef = useRef(null);
  const lastAlertRef = useRef(0);
  const lastPeriodicRef = useRef(0);
  const recordingRef = useRef(false);

  const [cameraKey, setCameraKey] = useState('cam2026');
  const [facingMode, setFacingMode] = useState('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [streaming, setStreaming] = useState(false);
  const [aiStatus, setAiStatus] = useState('Loading Person Detection AI...');
  const [lastEvent, setLastEvent] = useState('Waiting for camera start...');

  useEffect(() => {
    let active = true;
    async function loadModel() {
      await tf.ready();
      const model = await cocoSsd.load();
      if (!active) return;
      modelRef.current = model;
      setAiStatus('AI Person Detector Ready');
    }
    loadModel().catch((err) => setAiStatus(`AI load error: ${err.message}`));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!streaming) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    async function startCam() {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setLastEvent(`Live on ${facingMode === 'environment' ? 'Back' : 'Front'} camera`);
      } catch (err) {
        setLastEvent(`Camera error: ${err.message}`);
        setStreaming(false);
      }
    }
    startCam();

    return () => {
      cancelled = true;
    };
  }, [streaming, facingMode]);

  useEffect(() => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) return;
    track.applyConstraints({ advanced: [{ torch: torchOn }] }).catch(() => {});
  }, [torchOn, streaming]);

  useEffect(() => {
    if (!streaming) return;

    const recordClip = (label, isAnomaly) => {
      if (recordingRef.current || !streamRef.current || !window.MediaRecorder) return;
      recordingRef.current = true;
      const chunks = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '';
      const recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);

      recorder.ondataavailable = (e) => {
        if (e.data?.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        recordingRef.current = false;
        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
        try {
          await uploadCapture({
            blob,
            kind: 'video',
            isAnomaly,
            detectionLabel: label,
            cameraKey,
          });
        } catch {
          // ignore
        }
      };
      recorder.start();
      setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 4500);
    };

    const interval = setInterval(async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;

      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      let personPred = null;
      if (modelRef.current) {
        const preds = await modelRef.current.detect(video);
        personPred = preds.find((p) => p.class === 'person' && p.score >= 0.55);
        preds.forEach((p) => {
          if (p.class === 'person' && p.score >= 0.55) {
            const [x, y, w, h] = p.bbox;
            ctx.strokeStyle = '#e11d48';
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, w, h);
            ctx.fillStyle = '#e11d48';
            ctx.font = 'bold 14px sans-serif';
            ctx.fillText(`PERSON ${Math.round(p.score * 100)}%`, x, Math.max(16, y - 6));
          }
        });
      }

      const frameDataUrl = canvas.toDataURL('image/jpeg', 0.55);
      try {
        const res = await pushCameraFrame({ frame: frameDataUrl, cameraKey });
        const cmd = res?.command;
        if (cmd) {
          if (cmd.facing_mode && cmd.facing_mode !== facingMode) setFacingMode(cmd.facing_mode);
          if (Boolean(cmd.torch) !== torchOn) setTorchOn(Boolean(cmd.torch));
          if (cmd.zoom && Number(cmd.zoom) !== zoom) setZoom(Number(cmd.zoom));
        }
      } catch {
        // ignore
      }

      const now = Date.now();
      if (personPred && now - lastAlertRef.current > 20000) {
        lastAlertRef.current = now;
        const pct = Math.round(personPred.score * 100);
        const label = `Person Detected (${pct}%)`;
        setLastEvent(`Alert: ${label} — Saving photo/video & sending email`);

        canvas.toBlob(
          async (blob) => {
            if (!blob) return;
            await uploadCapture({
              blob,
              kind: 'photo',
              isAnomaly: true,
              detectionLabel: label,
              cameraKey,
            }).catch(() => {});
          },
          'image/jpeg',
          0.8
        );
        recordClip(label, true);
      } else if (now - lastPeriodicRef.current > 60000) {
        lastPeriodicRef.current = now;
        canvas.toBlob(
          async (blob) => {
            if (!blob) return;
            await uploadCapture({
              blob,
              kind: 'photo',
              isAnomaly: false,
              detectionLabel: 'Timeline Snapshot',
              cameraKey,
            }).catch(() => {});
          },
          'image/jpeg',
          0.7
        );
      }
    }, 900);

    return () => clearInterval(interval);
  }, [streaming, cameraKey, facingMode, torchOn, zoom]);

  return (
    <div className="min-h-[100dvh] bg-slate-50 p-3 text-slate-900 sm:p-6">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 sm:text-base">
                Phone Camera (APK Mode)
              </h1>
              <p className="text-[11px] text-slate-500">{aiStatus}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToViewer}
            className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Viewer
          </button>
        </div>

        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            style={{ transform: `scale(${zoom})` }}
            className="h-full w-full object-cover transition-transform"
          />
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          {streaming && (
            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white shadow">
              <Radio className="h-3.5 w-3.5 animate-pulse" /> LIVE AI
            </div>
          )}
        </div>

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
              <KeyRound className="h-3.5 w-3.5" /> Camera Key
            </label>
            <input
              type="password"
              value={cameraKey}
              onChange={(e) => setCameraKey(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setStreaming((v) => !v)}
              className={`w-full rounded-xl py-2.5 text-sm font-semibold text-white transition ${
                streaming ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {streaming ? 'Stop Camera Stream' : 'Start AI Security Camera'}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
          {lastEvent.startsWith('Alert') ? (
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <Activity className="h-4 w-4 shrink-0 text-slate-500" />
          )}
          <span>{lastEvent}</span>
        </div>
      </div>
    </div>
  );
}
