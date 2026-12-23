import React from 'react';
import { X, Lock, Sparkles, ChevronRight, Gift, Mail } from 'lucide-react';

export default function WishesDrawer({ isOpen, items, revealed, onClose, onSelectItem }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative max-h-[85vh] w-full max-w-md overflow-hidden rounded-3xl border border-amber-200/20 bg-[#0d2d22] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-amber-100">
              Wishes ({items.length})
            </h2>
            <p className="text-xs text-emerald-200/70">
              {revealed
                ? 'All wishes for Pedeni Akhil are open!'
                : 'Sealed until Dec 25 — you can read them on opening day.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
            aria-label="Close Wishes"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!revealed && (
          <div className="mx-5 mt-4 flex items-center gap-2.5 rounded-2xl border border-amber-300/25 bg-[#082017] px-4 py-2.5 text-xs text-amber-200">
            <Lock className="h-4 w-4 shrink-0 text-amber-300" />
            <span>You can read them on Dec 25. Tap any wish to check its seal.</span>
          </div>
        )}

        <div className="max-h-[58vh] space-y-2 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-sm text-emerald-200/60">
              No wishes yet — be the first to decorate Pedeni Akhil&apos;s tree!
            </div>
          ) : (
            items.map((item, idx) => {
              const isGift = item.type === 'gift';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectItem(item);
                  }}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[#12392b]/80 px-4 py-3 text-left transition hover:border-amber-300/40 hover:bg-[#174635]"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        isGift ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-400/15 text-amber-200'
                      }`}
                    >
                      {isGift ? <Gift className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {isGift ? 'Special Gift Box' : 'Christmas Letter'} #{idx + 1}
                      </div>
                      <div className="text-xs text-emerald-200/70">
                        To: {item.recipient_name} •{' '}
                        {item.locked ? 'Sealed till Dec 25' : `From: ${item.creator_name}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-300">
                    {item.locked ? <Lock className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                    <ChevronRight className="h-4 w-4 text-emerald-200/50" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
