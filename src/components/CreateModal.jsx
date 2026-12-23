import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Mail,
  Gift,
  Upload,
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
  const [giftStep, setGiftStep] = useState(1); // 1 = Details, 2 = Generated QR + UTR + Complete for Verification
  const [recipientName, setRecipientName] = useState('');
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
  )}&am=10&cu=INR&tn=${encodeURIComponent(`Christmas Gift for ${recipientName || 'Friend'}`)}`;

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 1800);
  };

  const resetForm = () => {
    setRecipientName('');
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
    if (!recipientName.trim() || !creatorName.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in recipient name, your real name, email, and message first.');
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
          'Your secret envelope is now hanging on the 3D Christmas Tree! Your real name & message will be revealed on December 25.'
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-2xl font-bold text-amber-300">
          {tab === 'letter' ? 'Hang a Letter on the Tree' : 'Send a ₹10 Special Gift Box'}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Only the recipient name is visible. Your real identity reveals on December 25!
        </p>

        {/* Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setTab('letter');
              setGiftStep(1);
              setError('');
              setSuccessMsg('');
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
              tab === 'letter'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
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
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
              tab === 'gift'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Gift className="h-4 w-4" /> Special Gift Box (₹10)
          </button>
        </div>

        {successMsg ? (
          <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <p className="mt-3 text-sm font-medium text-emerald-100">{successMsg}</p>
            <button
              type="button"
              onClick={() => {
                setSuccessMsg('');
                onClose();
              }}
              className="mt-4 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Back to 3D Tree
            </button>
          </div>
        ) : tab === 'gift' && giftStep === 2 ? (
          /* Step 2 of Gift Payment: Generated QR + Enter UTR + Complete for Verification */
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-amber-300">
                Step 2 of 2: Pay ₹10 &amp; Enter UTR
              </span>
              <button
                type="button"
                onClick={() => {
                  setGiftStep(1);
                  setError('');
                }}
                className="flex items-center gap-1 text-slate-300 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Edit Details
              </button>
            </div>

            <div className="rounded-2xl border border-amber-500/35 bg-slate-950 p-4">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="rounded-xl bg-white p-2.5 shadow">
                  <QRCodeSVG value={upiUri} size={132} />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <div className="text-sm font-bold text-amber-300">
                    Scan &amp; Pay ₹10 via Any UPI App
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Gift for <span className="font-semibold text-white">{recipientName}</span>. Scan
                    with GPay, PhonePe, Paytm, or BHIM, then enter your UTR number below.
                  </p>
                  <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-200">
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
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {loading ? 'Submitting...' : 'Complete for Verification'}
            </button>
          </form>
        ) : (
          /* Step 1: Free Letter OR Gift Details before Generating QR */
          <form onSubmit={tab === 'gift' ? handleGenerateQr : handleSubmit} className="mt-5 space-y-4">
            {tab === 'gift' && (
              <div className="text-xs font-semibold text-amber-300">
                Step 1 of 2: Enter Gift Details, Photo &amp; Audio
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Recipient Name (Public Label)
                </label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Maya"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Your Real Name (Hidden till Dec 25)
                </label>
                <input
                  type="text"
                  required
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="e.g. Rohan"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {tab === 'gift' && (
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Your Email (For Santa&apos;s Bag Confirmation)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Secret Christmas Message
              </label>
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your heartfelt Christmas wish..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {tab === 'gift' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-600 bg-slate-950/70 p-3 text-xs hover:border-amber-400">
                  <ImageIcon className="h-5 w-5 shrink-0 text-amber-300" />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-200">Add Photo</div>
                    <div className="truncate text-slate-400">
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

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-600 bg-slate-950/70 p-3 text-xs hover:border-amber-400">
                  <Music className="h-5 w-5 shrink-0 text-rose-300" />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-200">Add Audio / Song</div>
                    <div className="truncate text-slate-400">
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
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-lg transition disabled:opacity-50 ${
                tab === 'gift' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-sky-600 hover:bg-sky-500'
              }`}
            >
              {tab === 'gift' ? (
                <>
                  <QrCode className="h-4 w-4" /> Generate ₹10 UPI QR
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" /> {loading ? 'Saving...' : 'Hang Letter on Tree'}
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
