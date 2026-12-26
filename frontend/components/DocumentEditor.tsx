import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JoditEditor from 'jodit-react';
import {
  ArrowLeft,
  Check,
  Cloud,
  Download,
  Eye,
  Loader2,
  Share2,
} from 'lucide-react';
import { api } from '../services/api';
import { countWords, formatRelativeTime } from '../utils/format';
import type { DocumentDetail } from '../types';
import { Avatar } from './Avatar';
import { ShareModal } from './ShareModal';

export function DocumentEditor({
  documentId,
  onBack,
  onToast,
}: {
  documentId: string;
  onBack: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}) {
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [title, setTitle] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const [shareOpen, setShareOpen] = useState(false);

  const latestTitleRef = useRef(title);
  const latestHtmlRef = useRef(contentHtml);
  const saveTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadDoc() {
      setLoading(true);
      try {
        const res = await api.documents.get(documentId);
        if (cancelled) return;
        setDoc(res.document);
        setTitle(res.document.title);
        setContentHtml(res.document.content_html);
        latestTitleRef.current = res.document.title;
        latestHtmlRef.current = res.document.content_html;
        setSaveState('saved');
      } catch (err) {
        if (!cancelled) {
          onToast('error', err instanceof Error ? err.message : 'Failed to open document');
          onBack();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadDoc();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const canEdit = doc?.access_role === 'owner' || doc?.access_role === 'editor';

  const persistChanges = useCallback(async () => {
    if (!doc || !canEdit) return;
    const nextTitle = latestTitleRef.current.trim() || 'Untitled Document';
    const nextHtml = latestHtmlRef.current;

    setSaveState('saving');
    try {
      const res = await api.documents.update(doc.id, {
        title: nextTitle,
        contentHtml: nextHtml,
      });
      if (!isMountedRef.current) return;
      setDoc(res.document);
      setSaveState('saved');
    } catch (err) {
      if (!isMountedRef.current) return;
      setSaveState('error');
      onToast('error', err instanceof Error ? err.message : 'Failed to save changes');
    }
  }, [doc, canEdit, onToast]);

  const scheduleSave = useCallback(() => {
    if (!canEdit) return;
    setSaveState('unsaved');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistChanges();
    }, 800);
  }, [canEdit, persistChanges]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        void persistChanges();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [persistChanges]);

  const joditConfig = useMemo(
    () => ({
      readonly: !canEdit,
      toolbar: canEdit,
      statusbar: false,
      minHeight: 560,
      placeholder: canEdit ? 'Start writing your document...' : '',
      askBeforePasteHTML: false,
      askBeforePasteFromWord: false,
      defaultActionOnPaste: 'insert_clear_html' as const,
      buttons: [
        'undo',
        'redo',
        '|',
        'paragraph',
        'fontsize',
        '|',
        'bold',
        'italic',
        'underline',
        'strikethrough',
        '|',
        'ul',
        'ol',
        '|',
        'align',
        'hr',
        'eraser',
      ],
      buttonsMD: [
        'undo',
        'redo',
        '|',
        'paragraph',
        'bold',
        'italic',
        'underline',
        '|',
        'ul',
        'ol',
      ],
      buttonsSM: ['bold', 'italic', 'underline', '|', 'ul', 'ol', 'undo', 'redo'],
      buttonsXS: ['bold', 'italic', 'underline', 'ul', 'ol'],
    }),
    [canEdit]
  );

  if (loading || !doc) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB]">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          Loading document...
        </div>
      </div>
    );
  }

  const plainText = contentHtml.replace(/<[^>]+>/g, ' ');
  const wordCount = countWords(plainText);

  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      {/* Top Editor Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              onClick={async () => {
                if (saveState === 'unsaved' && canEdit) {
                  await persistChanges();
                }
                onBack();
              }}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              title="Back to documents"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div className="min-w-0 flex-1">
              <input
                type="text"
                value={title}
                disabled={!canEdit}
                onChange={(e) => {
                  setTitle(e.target.value);
                  latestTitleRef.current = e.target.value;
                  scheduleSave();
                }}
                onBlur={() => {
                  if (canEdit && saveState === 'unsaved') {
                    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
                    void persistChanges();
                  }
                }}
                className="w-full truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-base font-semibold text-slate-900 outline-none hover:border-slate-200 focus:border-blue-500 focus:bg-white disabled:cursor-default disabled:hover:border-transparent"
              />
              <div className="flex flex-wrap items-center gap-2 px-1.5 text-xs text-slate-500">
                <span>Owner: {doc.owner_name}</span>
                <span>·</span>
                <span>{wordCount} words</span>
                <span>·</span>
                <span>Updated {formatRelativeTime(doc.updated_at)}</span>
                {doc.imported_from && (
                  <>
                    <span>·</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                      Imported from {doc.imported_from}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canEdit ? (
              <button
                type="button"
                onClick={() => {
                  if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
                  void persistChanges();
                }}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:inline-flex"
                title="Click or press Ctrl+S to save"
              >
                {saveState === 'saving' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                    Saving...
                  </>
                ) : saveState === 'unsaved' ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-amber-500" />
                    Unsaved
                  </>
                ) : saveState === 'error' ? (
                  <span className="text-red-600">Save failed — Retry</span>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Saved
                  </>
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800">
                <Eye className="h-3.5 w-3.5" />
                View only
              </span>
            )}

            <button
              type="button"
              onClick={async () => {
                try {
                  await api.documents.exportMarkdown(doc.id, title);
                } catch (err) {
                  onToast('error', err instanceof Error ? err.message : 'Export failed');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Export as Markdown"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export .md</span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
              {doc.share_count > 0 && (
                <span className="rounded-full bg-blue-500 px-1.5 py-0.2 text-[10px]">
                  {doc.share_count}
                </span>
              )}
            </button>

            <Avatar name={doc.owner_name} size="sm" />
          </div>
        </div>
      </header>

      {/* Main Editor Canvas */}
      <main className="mx-auto max-w-4xl px-4 py-6">
        {!canEdit && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
            You have <strong>Viewer</strong> access to this document. Ask {doc.owner_name} for Editor access to make changes.
          </div>
        )}

        <div className="ajaia-jodit-wrapper">
          <JoditEditor
            value={contentHtml}
            config={joditConfig}
            onChange={(newContent) => {
              if (!canEdit) return;
              latestHtmlRef.current = newContent;
              setContentHtml(newContent);
              scheduleSave();
            }}
          />
        </div>
      </main>

      {shareOpen && (
        <ShareModal
          documentId={doc.id}
          documentTitle={title}
          isOwner={doc.access_role === 'owner'}
          onClose={() => setShareOpen(false)}
          onToast={onToast}
        />
      )}
    </div>
  );
}
