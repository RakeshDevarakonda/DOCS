import { useRef, useState } from 'react';
import { FileUp, X } from 'lucide-react';
import { api } from '../services/api';
import { formatBytes } from '../utils/format';
import type { DocumentDetail } from '../types';

const ALLOWED_EXTS = ['.txt', '.md', '.docx'];
const MAX_BYTES = 5 * 1024 * 1024;

export function ImportModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (doc: DocumentDetail) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validateAndSelect(file: File | undefined) {
    setError(null);
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext))) {
      setError('Unsupported file type. Please upload a .txt, .md, or .docx file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File exceeds the 5 MB limit.');
      return;
    }
    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) return;
    setUploading(true);
    setError(null);
    try {
      const res = await api.documents.importFile(selectedFile);
      onImported(res.document);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import file');
      setUploading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Import file into new document</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            validateAndSelect(e.dataTransfer.files[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition ${
            dragging
              ? 'border-blue-500 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.md,.docx"
            className="hidden"
            onChange={(e) => validateAndSelect(e.target.files?.[0])}
          />
          <FileUp className="mx-auto mb-3 h-8 w-8 text-blue-600" />
          {selectedFile ? (
            <div>
              <p className="text-sm font-semibold text-slate-900">{selectedFile.name}</p>
              <p className="mt-1 text-xs text-slate-500">{formatBytes(selectedFile.size)}</p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium text-slate-700">
                Drop a file here or <span className="text-blue-600">browse</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Supported formats: <strong>.txt</strong>, <strong>.md</strong>, <strong>.docx</strong> (max 5 MB)
              </p>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedFile || uploading}
            onClick={handleUpload}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {uploading ? 'Importing...' : 'Import & Open'}
          </button>
        </div>
      </div>
    </div>
  );
}
