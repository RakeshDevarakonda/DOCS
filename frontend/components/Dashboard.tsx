import { useEffect, useState } from 'react';
import {
  FilePlus2,
  FileText,
  FileUp,
  FolderOpen,
  LogOut,
  Search,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { formatRelativeTime } from '../utils/format';
import type { DocumentDetail, DocumentListItem, User } from '../types';
import { Avatar } from './Avatar';
import { ConfirmModal } from './ConfirmModal';
import { ImportModal } from './ImportModal';
import { ShareModal } from './ShareModal';

const DEMO_USERS = [
  { name: 'Maya Chen', email: 'maya@ajaia.test' },
  { name: 'Dev Patel', email: 'dev@ajaia.test' },
  { name: 'Elena Rodriguez', email: 'elena@ajaia.test' },
];

export function Dashboard({
  user,
  onUserChange,
  onOpenDocument,
  onLogout,
  onToast,
}: {
  user: User;
  onUserChange: (user: User) => void;
  onOpenDocument: (id: string) => void;
  onLogout: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'owned' | 'shared'>('all');
  const [search, setSearch] = useState('');
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<DocumentListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentListItem | null>(null);

  async function loadDocuments(currentFilter = filter, currentSearch = search) {
    setLoading(true);
    try {
      const res = await api.documents.list(currentFilter, currentSearch);
      setDocuments(res.documents);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDocuments(filter, search);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [filter, search, user.id]);

  async function handleCreateNew() {
    setCreating(true);
    try {
      const res = await api.documents.create('Untitled Document');
      onOpenDocument(res.document.id);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to create document');
      setCreating(false);
    }
  }

  async function handleDelete(doc: DocumentListItem) {
    try {
      await api.documents.remove(doc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setDeleteTarget(null);
      onToast('success', `"${doc.title}" deleted`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete document');
    }
  }

  async function handleSwitchDemo(email: string) {
    if (email === user.email) return;
    try {
      const res = await api.auth.demoSwitch(email);
      onUserChange(res.user);
      onToast('success', `Switched to ${res.user.name}`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to switch account');
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <FileText className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">Ajaia Docs</span>
              <span className="ml-2 hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline">
                Workspace
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick Demo Account Switcher */}
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs md:flex">
              <span className="text-slate-500">Demo user:</span>
              <select
                value={user.email}
                onChange={(e) => handleSwitchDemo(e.target.value)}
                className="bg-transparent font-semibold text-slate-800 outline-none"
              >
                {DEMO_USERS.map((u) => (
                  <option key={u.email} value={u.email}>
                    {u.name}
                  </option>
                ))}
                {!DEMO_USERS.some((u) => u.email === user.email) && (
                  <option value={user.email}>{user.name}</option>
                )}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Avatar name={user.name} size="sm" />
              <div className="hidden text-right sm:block">
                <div className="text-xs font-semibold text-slate-900">{user.name}</div>
                <div className="text-[11px] text-slate-500">{user.email}</div>
              </div>
            </div>

            <button
              onClick={onLogout}
              title="Sign out"
              className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-7 sm:px-6 md:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="flex flex-col gap-2">
            <button
              onClick={handleCreateNew}
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
            >
              <FilePlus2 className="h-4 w-4" />
              {creating ? 'Creating...' : 'New Document'}
            </button>
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4 text-blue-600" />
              Import File
            </button>
          </div>

          <nav className="space-y-1">
            <button
              onClick={() => setFilter('all')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                filter === 'all'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <FolderOpen className="h-4 w-4" />
              All Documents
            </button>
            <button
              onClick={() => setFilter('owned')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                filter === 'owned'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <FileText className="h-4 w-4" />
              My Documents
            </button>
            <button
              onClick={() => setFilter('shared')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                filter === 'shared'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Users className="h-4 w-4" />
              Shared with me
            </button>
          </nav>
        </aside>

        {/* Document List */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-lg font-bold text-slate-900">
              {filter === 'all'
                ? 'All Documents'
                : filter === 'owned'
                  ? 'My Documents'
                  : 'Shared with me'}
            </h1>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, content, or owner..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                />
              ))}
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <FileText className="mx-auto mb-3 h-9 w-9 text-slate-300" />
              <h3 className="text-sm font-semibold text-slate-900">No documents found</h3>
              <p className="mt-1 text-xs text-slate-500">
                Create a new document or import a .txt, .md, or .docx file to get started.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {documents.map((doc) => {
                const isOwner = doc.access_role === 'owner';
                return (
                  <div
                    key={doc.id}
                    onClick={() => onOpenDocument(doc.id)}
                    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-blue-300 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <h3 className="line-clamp-1 text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                          {doc.title}
                        </h3>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isOwner
                              ? 'bg-blue-50 text-blue-700'
                              : doc.access_role === 'editor'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {isOwner
                            ? 'Owner'
                            : doc.access_role === 'editor'
                              ? 'Shared · Editor'
                              : 'Shared · Viewer'}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">
                        {doc.content_text || 'Empty document'}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <Avatar name={doc.owner_name} size="xs" />
                        <span className="truncate max-w-[140px]">
                          {isOwner ? 'You' : doc.owner_name} · {formatRelativeTime(doc.updated_at)}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => setShareTarget(doc)}
                          title="Share"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                        {isOwner && (
                          <button
                            onClick={() => setDeleteTarget(doc)}
                            title="Delete"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {importOpen && (
        <ImportModal
          onClose={() => setImportOpen(false)}
          onImported={(doc: DocumentDetail) => {
            setImportOpen(false);
            onToast('success', `Imported "${doc.title}"`);
            onOpenDocument(doc.id);
          }}
        />
      )}

      {shareTarget && (
        <ShareModal
          documentId={shareTarget.id}
          documentTitle={shareTarget.title}
          isOwner={shareTarget.access_role === 'owner'}
          onClose={() => {
            setShareTarget(null);
            void loadDocuments();
          }}
          onToast={onToast}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete document?"
          message={`"${deleteTarget.title}" will be permanently deleted for you and any collaborators.`}
          onConfirm={() => handleDelete(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
