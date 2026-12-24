import React, { useEffect, useRef, useState } from 'react';
import { X, Music, CheckCircle2, Copy, Mic, Square } from 'lucide-react';
import { createFreeLetter } from '../utils/api';
import { compressAudioIfNeeded } from '../utils/audioCompressor';

export default function CreateModal({ isOpen, onClose, onCreated }) {
  const recipientName = 'Pedeni Akhil';
  const [creatorName, setCreatorName] = useState('');
  const [message, setMessage] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [compressing, setCompressing] = useState(false);
  const [compressionNote, setCompressionNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmToken, setConfirmToken] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const stopTracks = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (isOpen) {
      setError('');
      setConfirmToken('');
      setCopiedToken(false);
      setCompressionNote('');
    } else {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      stopTracks();
      setRecording(false);
    }
    return () => stopTracks();
  }, [isOpen]);

  useEffect(() => {
    if (!audioFile) {
      setAudioPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(audioFile);
    setAudioPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  if (!isOpen) return null;

  const handleCopyToken = () => {
    navigator.clipboard?.writeText(confirmToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 1800);
  };

  const handleStartRecording = async () => {
    setError('');
    setCompressionNote('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Audio recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopTracks();
        setRecording(false);
        const type = recorder.mimeType || 'audio/webm';
        const ext = type.includes('mp4') ? 'm4a' : 'webm';
        const blob = new Blob(chunksRef.current, { type });
        const recordedFile = new File([blob], `voice-wish.${ext}`, { type });

        if (recordedFile.size > 10 * 1024 * 1024) {
          setCompressing(true);
          try {
            const result = await compressAudioIfNeeded(recordedFile);
            setAudioFile(result.file);
            const mb = (result.newSize / (1024 * 1024)).toFixed(2);
            setCompressionNote(`Compressed to ${mb} MB`);
          } catch (err) {
            setError(err.message || 'Recorded audio exceeded 10 MB.');
          } finally {
            setCompressing(false);
          }
        } else {
          setAudioFile(recordedFile);
        }
      };

      recorder.start();
      setRecordSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone permission denied. Please allow mic access to record.');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setConfirmToken('');
    setLoading(true);
    try {
      const res = await createFreeLetter({
        recipient_name: recipientName,
        creator_name: creatorName,
        message,
        audioFile,
      });
      if (!res?.token) {
        throw new Error('Could not generate confirmation token. Please try again.');
      }
      setCreatorName('');
      setMessage('');
      setAudioFile(null);
      setCompressionNote('');
      setConfirmToken(res.token);
      onCreated?.();
    } catch (err) {
      setError(err.message || 'Submission failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-amber-200/20 bg-[#0d2d22] p-5 text-white shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-2xl font-bold text-amber-100">
          Decorate Pedeni Akhil’s Tree
        </h2>
        <p className="mt-1 text-xs text-emerald-200/75">
          Free Christmas letter &amp; voice message • Sealed until Dec 25
        </p>

        {confirmToken ? (
          <div className="mt-6 rounded-2xl border border-emerald-400/35 bg-[#082017] p-6 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-400" />
            <h3 className="mt-3 font-display text-xl font-bold text-amber-100">
              Successfully Submitted!
            </h3>
            <p className="mt-1.5 text-xs text-emerald-100/80">
              Your wish is now on Pedeni Akhil’s tree and stays sealed until December 25.
            </p>

            <div className="mt-4 rounded-2xl border border-amber-300/30 bg-[#0d2d22] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/80">
                Your Confirmation Token
              </div>
              <div className="mt-1.5 flex items-center justify-center gap-2 font-mono text-lg font-bold tracking-wider text-amber-300">
                <span>{confirmToken}</span>
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="rounded-lg bg-white/10 p-1.5 text-amber-200 hover:bg-white/20"
                  title="Copy token"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              {copiedToken && (
                <div className="mt-1 text-[11px] font-semibold text-emerald-400">Copied!</div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setConfirmToken('');
                onClose();
              }}
              className="mt-5 rounded-full bg-[#b91c1c] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#dc2626]"
            >
              Back to Tree →
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Ivory Ruled-Paper Stationery Card */}
            <div
              className="relative rounded-2xl border border-amber-300/40 bg-[#fdf8ec] p-5 text-slate-800 shadow-lg"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(transparent, transparent 27px, rgba(180, 150, 100, 0.22) 28px)',
              }}
            >
              <span className="absolute right-3.5 top-3 text-xl" aria-hidden="true">
                🎄
              </span>

              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-900/10 px-3 py-0.5 text-xs font-bold text-emerald-900">
                To Pedeni Akhil’s Tree
              </div>

              <textarea
                required
                rows={4}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a warm Christmas wish for Pedeni Akhil..."
                className="w-full resize-none bg-transparent text-sm leading-7 text-slate-800 placeholder-slate-400 focus:outline-none"
              />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-amber-900/15 pt-2.5">
                <span className="text-[11px] font-medium text-slate-500">
                  {message.length} / 1000
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold italic text-rose-800">From,</span>
                  <input
                    type="text"
                    required
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    placeholder="Your Name (hidden till Dec 25)"
                    className="w-44 border-b border-amber-900/30 bg-transparent px-1 py-0.5 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-rose-700 focus:outline-none sm:w-48"
                  />
                </div>
              </div>
            </div>

            {/* Voice Recorder + Audio Upload */}
            <div className="space-y-2.5 rounded-2xl border border-amber-200/20 bg-[#082017] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Voice / Audio Message (Optional)
                </span>
                <div className="flex items-center gap-2">
                  {!recording ? (
                    <button
                      type="button"
                      disabled={compressing}
                      onClick={handleStartRecording}
                      className="flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
                    >
                      <Mic className="h-3.5 w-3.5" /> Record Voice
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 animate-pulse"
                    >
                      <Square className="h-3 w-3 fill-current" /> Stop ({formatTimer(recordSeconds)})
                    </button>
                  )}

                  <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-200/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-white/20">
                    <Music className="h-3.5 w-3.5" /> Upload File
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0] || null;
                        if (!file) return;
                        setError('');
                        setCompressionNote('');
                        if (file.size <= 10 * 1024 * 1024) {
                          setAudioFile(file);
                          return;
                        }
                        setCompressing(true);
                        try {
                          const result = await compressAudioIfNeeded(file);
                          setAudioFile(result.file);
                          if (result.compressed) {
                            const mb = (result.newSize / (1024 * 1024)).toFixed(2);
                            setCompressionNote(`Compressed to ${mb} MB`);
                          }
                        } catch (err) {
                          e.target.value = '';
                          setAudioFile(null);
                          setError(err.message || 'Could not compress audio under 10 MB.');
                        } finally {
                          setCompressing(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {compressing && (
                <div className="text-xs text-amber-300">
                  Compressing audio to fit under 10 MB...
                </div>
              )}

              {audioFile && !compressing && (
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#0d2d22] p-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-emerald-100">
                      {audioFile.name}
                      {compressionNote ? ` (${compressionNote})` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAudioFile(null);
                        setCompressionNote('');
                      }}
                      className="shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-rose-200 hover:bg-white/20"
                    >
                      Remove
                    </button>
                  </div>
                  {audioPreviewUrl && <audio controls src={audioPreviewUrl} className="h-8 w-full" />}
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || compressing || recording}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#b91c1c] py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#dc2626] disabled:opacity-50"
            >
              {recording
                ? 'Stop Recording First...'
                : compressing
                ? 'Compressing Audio...'
                : loading
                ? 'Submitting...'
                : 'Hang Wish on Tree →'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
