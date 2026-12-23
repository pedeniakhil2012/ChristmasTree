import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Mail,
  Gift,
  Music,
  Image as ImageIcon,
  CheckCircle2,
  Copy,
  QrCode,
  ArrowLeft,
} from 'lucide-react';
import { createFreeLetter, submitPaidGift } from '../utils/api';

export default function CreateModal({ isOpen, initialTab = 'letter', config, onClose, onCreated }) {
  const [tab, setTab] = useState(initialTab);
  const [giftStep, setGiftStep] = useState(1);
  const recipientName = 'Pedeni Akhil';
  const [creatorName, setCreatorName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setGiftStep(1);
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const upiId = config?.upiId || 'santa.workshop@okaxis';
  const merchantName = config?.merchantName || 'Christmas Tree Santa';
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    merchantName
  )}&am=10&cu=INR&tn=${encodeURIComponent(`Christmas Gift for ${recipientName}`)}`;

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 1800);
  };

  const resetForm = () => {
    setCreatorName('');
    setEmail('');
    setMessage('');
    setUtrNumber('');
    setPhotoFile(null);
    setAudioFile(null);
    setGiftStep(1);
    setError('');
  };

  const handleGenerateQr = (e) => {
    e.preventDefault();
    setError('');
    if (!creatorName.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in your real name, email, and message first.');
      return;
    }
    setGiftStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      if (tab === 'letter') {
        await createFreeLetter({
          recipient_name: recipientName,
          creator_name: creatorName,
          message,
        });
        setSuccessMsg(
          'Your wish is on Pedeni Akhil’s tree! Your name & letter stay sealed until December 25.'
        );
      } else {
        await submitPaidGift({
          recipient_name: recipientName,
          creator_name: creatorName,
          email,
          message,
          utr_number: utrNumber,
          photoFile,
          audioFile,
        });
        setSuccessMsg(
          'Submitted for Verification! Once Admin verifies your ₹10 UTR payment, you will receive an email that your gift is added to Santa’s bag!'
        );
      }
      resetForm();
      onCreated?.();
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-amber-200/20 bg-[#0d2d22] p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-2xl font-bold text-amber-100">
          {tab === 'letter' ? 'Decorate Pedeni Akhil’s Tree' : 'Send a ₹10 Special Gift Box'}
        </h2>
        <p className="mt-1 text-xs text-emerald-200/75">
          To <span className="font-semibold text-white">Pedeni Akhil</span> • Sealed until Dec 25
        </p>

        {/* DecoMyTree-style Pill Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-full bg-[#082017] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('letter');
              setGiftStep(1);
              setError('');
              setSuccessMsg('');
            }}
            className={`flex items-center justify-center gap-2 rounded-full py-2 text-xs font-bold transition sm:text-sm ${
              tab === 'letter'
                ? 'bg-[#b91c1c] text-white shadow'
                : 'text-emerald-200/70 hover:text-white'
            }`}
          >
            <Mail className="h-4 w-4" /> Free Letter
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('gift');
              setGiftStep(1);
              setError('');
              setSuccessMsg('');
            }}
            className={`flex items-center justify-center gap-2 rounded-full py-2 text-xs font-bold transition sm:text-sm ${
              tab === 'gift'
                ? 'bg-[#b91c1c] text-white shadow'
                : 'text-emerald-200/70 hover:text-white'
            }`}
          >
            <Gift className="h-4 w-4" /> Special Gift (₹10)
          </button>
        </div>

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
        ) : tab === 'gift' && giftStep === 2 ? (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-emerald-200/75">
              <span className="font-semibold text-amber-300">
                Step 2 of 2: Scan QR &amp; Enter UTR
              </span>
              <button
                type="button"
                onClick={() => {
                  setGiftStep(1);
                  setError('');
                }}
                className="flex items-center gap-1 text-emerald-100 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Edit Wish
              </button>
            </div>

            <div className="rounded-2xl border border-amber-300/30 bg-[#082017] p-4">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="rounded-xl bg-white p-2.5 shadow">
                  <QRCodeSVG value={upiUri} size={132} />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <div className="text-sm font-bold text-amber-300">
                    Scan &amp; Pay ₹10 via Any UPI App
                  </div>
                  <p className="mt-1 text-xs text-emerald-100/70">
                    Gift for <span className="font-semibold text-white">{recipientName}</span>. Pay
                    with GPay, PhonePe, Paytm, or BHIM, then enter your UTR below.
                  </p>
                  <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0d2d22] px-3 py-1.5 text-xs font-mono text-amber-100">
                    <span>{upiId}</span>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="text-amber-300 hover:text-amber-200"
                      title="Copy UPI ID"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {copiedUpi && <span className="text-emerald-400">Copied!</span>}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-amber-200">
                  Enter Payment UTR / Transaction Reference Number
                </label>
                <input
                  type="text"
                  required
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 435812904512"
                  className="w-full rounded-xl border border-white/15 bg-[#0d2d22] px-3.5 py-2.5 font-mono text-sm text-white placeholder-emerald-200/40 focus:border-amber-300 focus:outline-none"
                />
              </div>
            </div>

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
              <CheckCircle2 className="h-4 w-4" />
              {loading ? 'Submitting...' : 'Complete for Verification →'}
            </button>
          </form>
        ) : (
          <form onSubmit={tab === 'gift' ? handleGenerateQr : handleSubmit} className="mt-5 space-y-4">
            {/* DecoMyTree-style Ivory Ruled-Paper Stationery Card */}
            <div
              className="relative rounded-2xl border border-amber-300/40 bg-[#fdf8ec] p-5 text-slate-800 shadow-lg"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(transparent, transparent 27px, rgba(180, 150, 100, 0.22) 28px)',
              }}
            >
              <span className="absolute right-3.5 top-3 text-xl" aria-hidden="true">
                {tab === 'gift' ? '🎁' : '🎄'}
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

              <div className="mt-2 flex items-center justify-between border-t border-amber-900/15 pt-2.5">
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
                    className="w-48 border-b border-amber-900/30 bg-transparent px-1 py-0.5 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-rose-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {tab === 'gift' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                    Your Email (For Santa&apos;s Bag Confirmation)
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

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-amber-200/30 bg-[#082017] p-3 text-xs hover:border-amber-300">
                    <ImageIcon className="h-5 w-5 shrink-0 text-amber-300" />
                    <div className="min-w-0">
                      <div className="font-semibold text-white">Add Photo</div>
                      <div className="truncate text-emerald-200/60">
                        {photoFile ? photoFile.name : 'JPG, PNG (optional)'}
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    />
                  </label>

                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-amber-200/30 bg-[#082017] p-3 text-xs hover:border-amber-300">
                    <Music className="h-5 w-5 shrink-0 text-rose-300" />
                    <div className="min-w-0">
                      <div className="font-semibold text-white">Add Voice / Song</div>
                      <div className="truncate text-emerald-200/60">
                        {audioFile ? audioFile.name : 'MP3, WAV (optional)'}
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </>
            )}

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
              {tab === 'gift' ? (
                <>
                  <QrCode className="h-4 w-4" /> Generate ₹10 UPI QR →
                </>
              ) : loading ? (
                'Sending...'
              ) : (
                'Hang Wish on Tree →'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
