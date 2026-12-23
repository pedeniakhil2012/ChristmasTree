import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Unlock, Lock, LogOut, Trash2, CheckCircle2 } from 'lucide-react';
import {
  adminLogin,
  clearAdminToken,
  deleteAdminItem,
  fetchAdminItems,
  getSavedAdminToken,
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

  const handleDelete = async (id) => {
    await deleteAdminItem(id);
    setToast('Letter deleted permanently.');
    await loadAdminData();
    onDataChanged?.();
  };

  const handleToggleReveal = async () => {
    const next = !revealed;
    await toggleAdminReveal(next);
    setRevealed(next);
    setToast(
      next
        ? 'All letters & audio are now REVEALED on Pedeni Akhil’s Tree!'
        : 'All letters are now sealed until December 25.'
    );
    onDataChanged?.();
  };

  const handleLogout = () => {
    clearAdminToken();
    setToken('');
    setItems([]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-amber-200/20 bg-[#0d2d22] p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-emerald-200/70 hover:bg-white/10 hover:text-white"
          aria-label="Close Admin"
        >
          <X className="h-5 w-5" />
        </button>

        {!token ? (
          <div className="mx-auto max-w-sm py-6">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-center font-display text-2xl font-bold text-white">
              Admin Login
            </h2>
            <p className="mt-1 text-center text-xs text-emerald-200/70">
              Only Pedeni Akhil (Admin) can log in to manage letters and reveal wishes on Dec 25.
            </p>
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password (demo: santa2026)"
                  className="w-full rounded-xl border border-white/15 bg-[#082017] px-3.5 py-2.5 text-sm text-white focus:border-amber-300 focus:outline-none"
                />
              </div>
              {loginError && (
                <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                  {loginError}
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-[#b91c1c] py-2.5 text-sm font-bold text-white transition hover:bg-[#dc2626]"
              >
                {loading ? 'Signing in...' : 'Login as Admin →'}
              </button>
            </form>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
              <div>
                <h2 className="font-display text-2xl font-bold text-amber-200">
                  Admin Tree Manager
                </h2>
                <p className="text-xs text-emerald-200/70">
                  Reveal letters on Dec 25 or delete any unwanted letters.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleReveal}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    revealed
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  {revealed ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {revealed ? 'Revealed (Lock)' : 'Reveal All (Dec 25)'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1 rounded-full border border-white/15 px-3 py-2 text-xs text-emerald-100 hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" /> Logout
                </button>
              </div>
            </div>

            {toast && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-[#082017] px-4 py-3 text-xs text-emerald-100">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{toast}</span>
              </div>
            )}

            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                All Letters on Tree ({items.length})
              </h3>
              <div className="mt-3 space-y-2.5">
                {items.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#082017] p-4 text-xs text-emerald-200/60">
                    No letters on the tree yet.
                  </div>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-[#082017] px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-white">
                          ✉️ From: {item.creator_name}
                        </div>
                        <p className="mt-1 text-emerald-100/75">{item.message}</p>
                        {item.audioUrl && (
                          <audio controls src={item.audioUrl} className="mt-2 h-8 w-full max-w-xs" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="shrink-0 rounded-full bg-rose-950/80 p-2 text-rose-300 hover:bg-rose-900 hover:text-white"
                        title="Delete letter"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
