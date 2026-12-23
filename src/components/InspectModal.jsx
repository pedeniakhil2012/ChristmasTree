import React from 'react';
import { X, Lock, Sparkles, Gift, Mail } from 'lucide-react';

export default function InspectModal({ item, onClose }) {
  if (!item) return null;
  const isGift = item.type === 'gift';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              isGift ? 'bg-rose-500/20 text-rose-300' : 'bg-sky-500/20 text-sky-300'
            }`}
          >
            {isGift ? <Gift className="h-6 w-6" /> : <Mail className="h-6 w-6" />}
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {isGift ? 'Special Wrapped Gift Box' : 'Secret Christmas Envelope'}
            </div>
            <h3 className="font-display text-xl font-bold text-amber-200">
              To: {item.recipient_name}
            </h3>
          </div>
        </div>

        {item.locked ? (
          <div className="mt-6 rounded-xl border border-amber-500/30 bg-slate-950/80 p-5 text-center">
            <Lock className="mx-auto h-9 w-9 text-amber-400" />
            <h4 className="mt-3 text-base font-bold text-white">Sealed Until December 25</h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Only the recipient&apos;s name is visible right now. The real sender and{' '}
              {isGift ? 'special gift message, photo, and audio' : 'secret letter'} will unlock on{' '}
              <span className="font-semibold text-amber-300">25 December</span>!
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-2 text-sm">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span className="text-slate-300">Real Sender:</span>
              <span className="font-bold text-white">{item.creator_name}</span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm leading-relaxed text-slate-200">
              {item.message}
            </div>

            {item.photoUrl && (
              <div className="overflow-hidden rounded-xl border border-slate-800">
                <img
                  src={item.photoUrl}
                  alt={`Gift for ${item.recipient_name}`}
                  className="max-h-60 w-full object-cover"
                />
              </div>
            )}

            {item.audioUrl && (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <div className="mb-1.5 text-xs font-semibold text-amber-300">
                  Special Voice / Song Message
                </div>
                <audio controls src={item.audioUrl} className="w-full" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
