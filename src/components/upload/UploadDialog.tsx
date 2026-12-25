import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, FileArchive, ShieldCheck, Upload, X } from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { AnalysisRunRecord } from '../../../shared/contracts.ts';

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (res: { projectId: string; snapshotId: string; run: AnalysisRunRecord }) => void;
}

export function UploadDialog({ open, onClose, onImported }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [estimatedEntries, setEstimatedEntries] = useState<number | null>(null);
  const [projectName, setProjectName] = useState('');
  const [authorizeAnalysis, setAuthorizeAnalysis] = useState(false);
  const [cloudAiAuthorized, setCloudAiAuthorized] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCloudAiAuthorized(false);
    setAuthorizeAnalysis(false);
    const previous=document.activeElement as HTMLElement|null;
    const dialog=document.querySelector<HTMLElement>('[aria-labelledby="upload-dialog-title"]');
    dialog?.querySelector('button')?.focus();
    return ()=>previous?.focus();
  }, [open]);

  if (!open) return null;

  const handleFilePick = (picked: File | null) => {
    setError(null);
    setEstimatedEntries(null);
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith('.zip')) {
      setError('Only .zip project archives are supported.');
      return;
    }
    setFile(picked);
    if (!projectName.trim()) {
      setProjectName(picked.name.replace(/\.zip$/i, ''));
    }
    void estimateZipEntryCount(picked).then((count) => {
      setEstimatedEntries(count);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Select a ZIP archive to import.');
      return;
    }
    if (!authorizeAnalysis) {
      setError('You must confirm project-scoped analysis authorization before proceeding.');
      return;
    }

    setUploading(true);
    setProgress(0);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('archive', file);
      formData.append('projectName', projectName.trim() || file.name.replace(/\.zip$/i, ''));
      formData.append('authorizeAnalysis', String(authorizeAnalysis));
      formData.append('cloudAiAuthorized', String(cloudAiAuthorized));

      const result = await api.importProjectZip(formData, (pct) => setProgress(pct));
      setFile(null);
      setProjectName('');
      setAuthorizeAnalysis(false);
      setUploading(false);
      onImported(result);
    } catch (err) {
      setUploading(false);
      setError((err as Error).message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      onKeyDown={e=>{
        if(e.key==='Escape' && !uploading) onClose();
        if(e.key==='Tab'){
          const items=e.currentTarget.querySelectorAll<HTMLElement>('button:enabled,input:enabled:not(.hidden),[tabindex="0"]');
          const first=items[0],last=items[items.length-1];
          if(document.activeElement===(e.shiftKey?first:last)){e.preventDefault();(e.shiftKey?last:first).focus()}
        }
      }}
      aria-modal="true"
      aria-labelledby="upload-dialog-title"
    >
      <div className="max-h-[94vh] overflow-y-auto w-full max-w-lg rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="upload-dialog-title" className="text-base font-semibold text-[var(--aegis-text)]">
            Import Project Archive
          </h2>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-1 text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)] hover:text-[var(--aegis-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Dropzone / Picker */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFilePick(e.dataTransfer.files?.[0] || null);
            }}
            role="button" tabIndex={0}
            onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();fileInputRef.current?.click()}}}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className="cursor-pointer rounded-md border border-dashed border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-5 text-center transition-colors hover:border-[var(--aegis-accent)]"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
            />
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <FileArchive className="h-6 w-6 text-[var(--aegis-accent)]" />
                <div className="text-left">
                  <div className="text-sm font-medium text-[var(--aegis-text)]">{file.name}</div>
                  <div className="text-xs text-[var(--aegis-text-secondary)] tabular-nums">
                    {formatBytes(file.size)}
                    {estimatedEntries !== null ? ` · ~${estimatedEntries} entries` : ''} · Ready for archive security validation
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Upload className="mx-auto h-6 w-6 text-[var(--aegis-text-secondary)]" />
                <div className="text-sm font-medium text-[var(--aegis-text)]">
                  Select or drop a project ZIP archive
                </div>
                <div className="text-xs text-[var(--aegis-text-secondary)]">
                  Max 50 MB compressed · Path traversal, symlinks & zip bombs are rejected automatically
                </div>
              </div>
            )}
          </div>

          {/* Project Name */}
          <div>
            <label htmlFor="project-name-input" className="mb-1.5 block text-xs font-medium text-[var(--aegis-text)]">
              Project Name
            </label>
            <input
              id="project-name-input"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. customer-portal-app"
              disabled={uploading}
              className="h-9 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-3 text-sm text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
            />
          </div>

          {/* Consolidated Project-Scoped Authorization */}
          <div className="space-y-2.5 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] p-3.5">
            <label className="flex items-start gap-2.5 text-xs text-[var(--aegis-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={authorizeAnalysis}
                onChange={(e) => setAuthorizeAnalysis(e.target.checked)}
                disabled={uploading}
                className="mt-0.5 h-4 w-4 accent-[var(--aegis-accent)]"
              />
              <span>
                <strong className="font-semibold">Authorize Read-Only Project Analysis</strong> — Permit AEGIS AI to inspect this ZIP archive, create an immutable snapshot, index source files, map architecture, investigate defects, and generate the three DOCX reports. Imported code is never modified or executed.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[var(--aegis-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={cloudAiAuthorized}
                onChange={(e) => setCloudAiAuthorized(e.target.checked)}
                disabled={uploading}
                className="mt-0.5 h-4 w-4 accent-[var(--aegis-accent)]"
              />
              <span>
                <strong className="font-medium text-[var(--aegis-text)]">Cloud AI Context Transfer</strong> — Send redacted file inventory and bounded source excerpts to the configured cloud provider (Google Gemini or OpenRouter, depending on the active connection) for analysis and, when you use Ask AI, questions, history, attachments and relevant excerpts. Likely secrets are automatically redacted prior to transmission. Uncheck to run deterministic local analysis only.
              </span>
            </label>
          </div>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[var(--aegis-text-secondary)] tabular-nums">
                <span>Uploading and validating archive...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--aegis-elevated)]">
                <div
                  className="h-full bg-[var(--aegis-accent)] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-[var(--aegis-critical)]/40 bg-[var(--aegis-critical)]/10 p-3 text-xs text-[var(--aegis-critical)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={uploading}
              onClick={onClose}
              className="rounded-md border border-[var(--aegis-border)] px-4 py-2 text-xs font-medium text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)] hover:text-[var(--aegis-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--aegis-accent)] px-4 py-2 text-xs font-semibold text-[#101216] hover:opacity-90 disabled:opacity-45"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{uploading ? 'Importing...' : 'Start Analysis'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

async function estimateZipEntryCount(file: File): Promise<number | null> {
  try {
    const tailLen = Math.min(file.size, 65557);
    const tailBuf = await file.slice(file.size - tailLen, file.size).arrayBuffer();
    const view = new DataView(tailBuf);
    for (let i = tailLen - 22; i >= 0; i--) {
      if (
        view.getUint8(i) === 0x50 &&
        view.getUint8(i + 1) === 0x4b &&
        view.getUint8(i + 2) === 0x05 &&
        view.getUint8(i + 3) === 0x06
      ) {
        const commentLen = view.getUint16(i + 20, true);
        if (i + 22 + commentLen === tailLen) {
          const totalEntries = view.getUint16(i + 10, true);
          return totalEntries === 0xffff ? null : totalEntries;
        }
      }
    }
  } catch {
    // Best-effort client preview
  }
  return null;
}
