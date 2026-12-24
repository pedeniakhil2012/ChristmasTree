import React from 'react';
import { X, Lock, Sparkles, Gift, Mail } from 'lucide-react';

export default function InspectModal({ item, onClose }) {
  if (!item) return null;
  const isGift = item.type === 'gift';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-amber-200/20 bg-[#0d2d22] p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
              isGift ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-400/15 text-amber-200'
            }`}
          >
            {isGift ? <Gift className="h-6 w-6" /> : <Mail className="h-6 w-6" />}
          </div>
          <div>
            <span className="inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
              {isGift ? '🎁 Special Wrapped Gift Box' : '✉️ Tree Ornament Letter'}
            </span>
            <h3 className="mt-1 font-display text-xl font-bold text-white">
              From: {item.creator_name || 'Friend'}
            </h3>
          </div>
        </div>

        {item.locked ? (
          <div className="mt-6 rounded-2xl border border-amber-300/25 bg-[#082017] p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/15">
              <Lock className="h-7 w-7 text-amber-300" />
            </div>
            <h4 className="mt-3.5 font-display text-xl font-bold text-amber-200">
              Opens Dec 25
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-emerald-100/75">
              A little {isGift ? 'special gift' : 'note'} for{' '}
              <span className="font-semibold text-white">{item.recipient_name}</span>, saved for
              opening day. The real sender and{' '}
              {isGift ? 'message, photo & audio' : 'secret letter'} will unlock on{' '}
              <span className="font-semibold text-amber-300">December 25</span>.
            </p>
          </div>
        ) : (
          /* DecoMyTree-style Ivory Ruled-Paper Stationery Card */
          <div
            className="relative mt-5 rounded-2xl border border-amber-300/40 bg-[#fdf8ec] p-5 text-slate-800 shadow-lg"
            style={{
              backgroundImage:
                'repeating-linear-gradient(transparent, transparent 27px, rgba(180, 150, 100, 0.22) 28px)',
            }}
          >
            <span className="absolute right-3.5 top-3 text-xl" aria-hidden="true">
              {isGift ? '🎁' : '🎄'}
            </span>

            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-900/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              To {item.recipient_name}
            </div>

            <p className="min-h-[84px] whitespace-pre-wrap text-sm leading-7 text-slate-800">
              {item.message}
            </p>

            <div className="mt-3 border-t border-amber-900/15 pt-2 text-right font-display text-base font-bold italic text-rose-800">
              From, {item.creator_name}
            </div>

            {item.photoUrl && (
              <div className="mt-4 overflow-hidden rounded-xl border border-amber-900/15">
                <img
                  src={item.photoUrl}
                  alt={`Gift for ${item.recipient_name}`}
                  className="max-h-56 w-full object-cover"
                />
              </div>
            )}

            {item.audioUrl && (
              <div className="mt-3 rounded-xl border border-amber-900/15 bg-white/70 p-2.5">
                <div className="mb-1 text-[11px] font-semibold text-rose-800">
                  🎵 Voice / Song Message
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
