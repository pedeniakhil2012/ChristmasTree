import React, { useEffect, useState } from 'react';
import { X, Music, CheckCircle2 } from 'lucide-react';
import { createFreeLetter } from '../utils/api';

export default function CreateModal({ isOpen, onClose, onCreated }) {
  const recipientName = 'Pedeni Akhil';
  const [creatorName, setCreatorName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await createFreeLetter({
        recipient_name: recipientName,
        creator_name: creatorName,
        email,
        message,
        audioFile,
      });
      setCreatorName('');
      setEmail('');
      setMessage('');
      setAudioFile(null);
      setSuccessMsg(
        'Your wish is on Pedeni Akhil’s tree! A confirmation email has been sent, and your letter stays sealed until December 25.'
      );
      onCreated?.();
    } catch (err) {
      setError(err.message || 'Something went wrong.');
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

        {successMsg ? (
          <div className="mt-6 rounded-2xl border border-emerald-400/30 bg-[#082017] p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <p className="mt-3 text-sm font-medium text-emerald-100">{successMsg}</p>
            <button
              type="button"
              onClick={() => {
                setSuccessMsg('');
                onClose();
              }}
              className="mt-4 rounded-full bg-[#b91c1c] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#dc2626]"
            >
              Back to Tree →
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* DecoMyTree-style Ivory Ruled-Paper Stationery Card */}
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

            {/* Sender Email for Confirmation */}
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                Your Email (For Confirmation)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/15 bg-[#082017] px-3.5 py-2.5 text-sm text-white placeholder-emerald-200/40 focus:border-amber-300 focus:outline-none"
              />
            </div>

            {/* Optional Voice / Audio Upload for Free Letter */}
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-amber-200/30 bg-[#082017] p-3.5 text-xs transition hover:border-amber-300">
              <Music className="h-5 w-5 shrink-0 text-amber-300" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-white">Add Voice / Audio Message (Optional)</div>
                <div className="truncate text-emerald-200/65">
                  {audioFile ? audioFile.name : 'Upload MP3, WAV, M4A, or OGG'}
                </div>
              </div>
              {audioFile && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setAudioFile(null);
                  }}
                  className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-white/20"
                >
                  Remove
                </button>
              )}
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              />
            </label>

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#b91c1c] py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#dc2626] disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Hang Wish on Tree →'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
