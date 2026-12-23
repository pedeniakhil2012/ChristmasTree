import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  Check,
  Ban,
  Unlock,
  Lock,
  LogOut,
  MailCheck,
  Clock,
  Trash2,
} from 'lucide-react';
import {
  adminLogin,
  approveAdminItem,
  clearAdminToken,
  deleteAdminItem,
  fetchAdminItems,
  getSavedAdminToken,
  rejectAdminItem,
  toggleAdminReveal,
} from '../utils/api';

export default function AdminModal({ isOpen, onClose, onDataChanged }) {
  const [token, setToken] = useState(() => getSavedAdminToken());
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [toast, setToast] = useState('');

  const loadAdminData = async () => {
    try {
      const data = await fetchAdminItems();
      setItems(data.items || []);
      setRevealed(!!data.revealed);
    } catch {
      clearAdminToken();
      setToken('');
    }
  };

  useEffect(() => {
    if (isOpen && token) {
      loadAdminData();
    }
  }, [isOpen, token]);

  if (!isOpen) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);
    try {
      const res = await adminLogin(password);
      setToken(res.token);
      setPassword('');
    } catch (err) {
      setLoginError(err.message || 'Invalid password');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    setToast('');
    const res = await approveAdminItem(id);
    if (res.demoEmailPreview) {
      setToast(res.demoEmailPreview);
    } else if (res.emailResult?.sent) {
      setToast("Approved! Added to Santa's bag & confirmation email sent.");
    } else {
      setToast("Approved & added to Santa's bag! (Configure RESEND_API_KEY in Worker to send live emails.)");
    }
    await loadAdminData();
    onDataChanged?.();
  };

  const handleReject = async (id) => {
    await rejectAdminItem(id);
    setToast('Payment rejected.');
    await loadAdminData();
    onDataChanged?.();
  };

  const handleDelete = async (id) => {
    await deleteAdminItem(id);
    setToast('Letter / payment deleted permanently.');
    await loadAdminData();
    onDataChanged?.();
  };

  const handleToggleReveal = async () => {
    const next = !revealed;
    await toggleAdminReveal(next);
    setRevealed(next);
    setToast(
      next
        ? 'Gifts & Letters are now REVEALED for everyone on the 3D Tree!'
        : 'Gifts & Letters are locked until December 25.'
    );
    onDataChanged?.();
  };

  const handleLogout = () => {
    clearAdminToken();
    setToken('');
    setItems([]);
  };

  const pendingGifts = items.filter((i) => i.status === 'pending');
  const otherItems = items.filter((i) => i.status !== 'pending');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close Admin"
        >
          <X className="h-5 w-5" />
        </button>

        {!token ? (
          <div className="mx-auto max-w-sm py-6">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-center font-display text-2xl font-bold text-white">
              Santa Workshop Admin
            </h2>
            <p className="mt-1 text-center text-xs text-slate-400">
              Only Admin can log in to verify ₹10 UTR payments and reveal gifts on Dec 25.
            </p>
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password (demo: santa2026)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              {loginError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                  {loginError}
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
              >
                {loading ? 'Signing in...' : 'Login as Admin'}
              </button>
            </form>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
              <div>
                <h2 className="font-display text-2xl font-bold text-amber-300">
                  Admin Payment &amp; Reveal Panel
                </h2>
                <p className="text-xs text-slate-400">
                  Verify ₹10 UTR payments to add gifts to Santa&apos;s bag &amp; send confirmation emails.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleReveal}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    revealed
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  }`}
                >
                  {revealed ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {revealed ? 'Revealed (Click to Lock)' : 'Reveal All Gifts (Dec 25)'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" /> Logout
                </button>
              </div>
            </div>

            {toast && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-100">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{toast}</span>
              </div>
            )}

            {/* Pending UTR Approvals */}
            <div className="mt-6">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-200">
                <Clock className="h-4 w-4" /> Pending ₹10 UTR Payments ({pendingGifts.length})
              </h3>
              {pendingGifts.length === 0 ? (
                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
                  No pending UTR payments right now.
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {pendingGifts.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-amber-500/30 bg-slate-950 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                              UTR: {item.utr_number}
                            </span>
                            <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-xs font-semibold text-rose-300">
                              ₹{item.amount_inr} Gift Box
                            </span>
                          </div>
                          <div className="mt-2 text-sm font-semibold text-white">
                            From: {item.creator_name} → To: {item.recipient_name}
                          </div>
                          <div className="text-xs text-slate-400">Email: {item.email}</div>
                          <p className="mt-2 rounded-lg bg-slate-900 p-2.5 text-xs text-slate-200">
                            {item.message}
                          </p>
                          {item.photoUrl && (
                            <img
                              src={item.photoUrl}
                              alt="Gift attachment"
                              className="mt-2 h-24 rounded-lg object-cover"
                            />
                          )}
                          {item.audioUrl && (
                            <audio controls src={item.audioUrl} className="mt-2 h-8 w-64" />
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprove(item.id)}
                            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                          >
                            <Check className="h-3.5 w-3.5" /> Accept &amp; Email
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(item.id)}
                            className="flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-slate-700"
                          >
                            <Ban className="h-3.5 w-3.5" /> Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="flex items-center gap-1 rounded-lg bg-rose-950/70 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900"
                            title="Delete permanently"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Approved / Rejected Items */}
            <div className="mt-6">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                All Tree Letters &amp; Santa&apos;s Bag ({otherItems.length})
              </h3>
              <div className="mt-3 space-y-2">
                {otherItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-white">
                        {item.type === 'gift' ? '🎁' : '✉️'} {item.creator_name} → {item.recipient_name}
                      </span>
                      {item.utr_number && (
                        <span className="ml-2 font-mono text-slate-400">UTR: {item.utr_number}</span>
                      )}
                      <div className="mt-0.5 text-slate-400 line-clamp-1">{item.message}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          item.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {item.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-950/70 hover:text-rose-200"
                        title="Delete letter or payment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
