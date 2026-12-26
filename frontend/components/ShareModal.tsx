import { useEffect, useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import { api } from '../services/api';
import type { DocumentShare, ShareRole, User } from '../types';
import { Avatar } from './Avatar';

export function ShareModal({
  documentId,
  documentTitle,
  isOwner,
  onClose,
  onToast,
}: {
  documentId: string;
  documentTitle: string;
  isOwner: boolean;
  onClose: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}) {
  const [shares, setShares] = useState<DocumentShare[]>([]);
  const [teammates, setTeammates] = useState<User[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ShareRole>('editor');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [sharesRes, usersRes] = await Promise.all([
        api.documents.listShares(documentId),
        api.auth.users(),
      ]);
      setShares(sharesRes.shares);
      setTeammates(usersRes.users);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load sharing details');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [documentId]);

  async function handleShare(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await api.documents.addShare(documentId, email.trim(), role);
      setEmail('');
      onToast('success', 'Access granted');
      await load();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to share document');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(userId: string, nextRole: ShareRole) {
    try {
      await api.documents.updateShareRole(documentId, userId, nextRole);
      setShares((prev) => prev.map((s) => (s.user_id === userId ? { ...s, role: nextRole } : s)));
      onToast('success', 'Permission updated');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update role');
    }
  }

  async function handleRevoke(userId: string) {
    try {
      await api.documents.revokeShare(documentId, userId);
      setShares((prev) => prev.filter((s) => s.user_id !== userId));
      onToast('success', 'Access revoked');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to revoke access');
    }
  }

  const unsharedTeammates = teammates.filter(
    (u) => !shares.some((s) => s.user_id === u.id)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Share document</h2>
            <p className="text-xs text-slate-500 truncate max-w-sm">{documentTitle}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isOwner ? (
          <form onSubmit={handleShare} className="mb-5 space-y-3">
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter teammate email (e.g. dev@ajaia.test)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as ShareRole)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                Share
              </button>
            </div>

            {unsharedTeammates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <span>Quick add:</span>
                {unsharedTeammates.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setEmail(u.email)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                  >
                    {u.name}
                  </button>
                ))}
              </div>
            )}
          </form>
        ) : (
          <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Only the document owner can add or remove collaborators.
          </p>
        )}

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            People with access
          </div>
          {loading ? (
            <div className="py-4 text-center text-sm text-slate-400">Loading collaborators...</div>
          ) : shares.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
              Not shared with anyone yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {shares.map((s) => (
                <div key={s.user_id} className="flex items-center justify-between px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={s.name} size="sm" />
                    <div>
                      <div className="text-sm font-medium text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwner ? (
                      <>
                        <select
                          value={s.role}
                          onChange={(e) =>
                            handleRoleChange(s.user_id, e.target.value as ShareRole)
                          }
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                        >
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <button
                          onClick={() => handleRevoke(s.user_id)}
                          title="Revoke access"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">
                        {s.role}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
