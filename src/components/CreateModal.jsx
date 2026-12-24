import React, { useEffect, useState } from 'react';
import { X, Music, CheckCircle2, Copy } from 'lucide-react';
import { createFreeLetter } from '../utils/api';
import { compressAudioIfNeeded } from '../utils/audioCompressor';

export default function CreateModal({ isOpen, onClose, onCreated }) {
  const recipientName = 'Pedeni Akhil';
  const [creatorName, setCreatorName] = useState('');
  const [message, setMessage] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [compressing, setCompressing] = useState(false);
  const [compressionNote, setCompressionNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmToken, setConfirmToken] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setConfirmToken('');
      setCopiedToken(false);
      setCompressionNote('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopyToken = () => {
    navigator.clipboard?.writeText(confirmToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 1800);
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

            {/* Optional Voice / Audio Upload */}
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-amber-200/30 bg-[#082017] p-3.5 text-xs transition hover:border-amber-300">
              <Music className="h-5 w-5 shrink-0 text-amber-300" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-white">Add Voice / Audio Message (Optional)</div>
                <div className="truncate text-emerald-200/65">
                  {compressing
                    ? 'Compressing audio to fit under 10 MB...'
                    : audioFile
                    ? `${audioFile.name}${compressionNote ? ` (${compressionNote})` : ''}`
                    : 'Upload MP3, WAV, M4A, or OGG (Auto-compresses if > 10 MB)'}
                </div>
              </div>
              {audioFile && !compressing && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setAudioFile(null);
                    setCompressionNote('');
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

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || compressing}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#b91c1c] py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#dc2626] disabled:opacity-50"
            >
              {compressing ? 'Compressing Audio...' : loading ? 'Submitting...' : 'Hang Wish on Tree →'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
