import type {ProductAssessment} from '../../../server/analysis/productIntelligence.ts';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import {
  AlertTriangle,
  Copy,
  FileCode2,
  FileX2,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import type { FileIntelligenceRecord, ImportedFileRecord } from '../../../shared/contracts.ts';
import { api } from '../../lib/api.ts';

interface Props {
  product?:ProductAssessment|null;
  snapshotId: string;
  initialFilePath?: string | null;
  highlightLine?: number | null;
}

export function ExplorerScreen({ snapshotId, initialFilePath, highlightLine, product }: Props) {
  const [files, setFiles] = useState<ImportedFileRecord[]>([]);
  const [fileIntelList, setFileIntelList] = useState<FileIntelligenceRecord[]>([]);
  const [includeExcluded, setIncludeExcluded] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedPath, setSelectedPath] = useState<string | null>(initialFilePath || null);
  const [activeLine, setActiveLine] = useState<number | null>(highlightLine || null);

  const [sourceContent, setSourceContent] = useState<string>('');
  const [sourceMeta, setSourceMeta] = useState<{
    language: string;
    lineCount?: number;
    sizeBytes?: number;
    excluded: boolean;
    exclusionReason?: string;
    hasSecretsRedacted: boolean;
    intel?: FileIntelligenceRecord | null;
  } | null>(null);
  const [loadingSource, setLoadingSource] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);

  const highlightedRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setSelectedPath(initialFilePath || null);
    setSourceContent('');
    setSourceMeta(null);
    setSourceError(null);

    async function loadAllFiles() {
      const collected: ImportedFileRecord[] = [];
      let mergedIntel: FileIntelligenceRecord[] = [];
      let page = 1;
      const pageSize = 1000;

      while (active && page <= 20) {
        const res = await api.getSnapshotFiles(snapshotId, {
          page,
          pageSize,
          includeExcluded: true,
        });
        if (!active) return;
        collected.push(...res.items);
        if (page === 1) mergedIntel = res.fileIntel;
        if (collected.length >= res.total || res.items.length < pageSize) {
          break;
        }
        page++;
      }

      if (!active) return;
      setFiles(collected);
      setFileIntelList(mergedIntel);
      if (!initialFilePath) {
        const firstMeaningful = collected.find((f) => !f.excluded) || collected[0];
        if (firstMeaningful) setSelectedPath(firstMeaningful.relativePath);
      }
    }

    loadAllFiles().catch((err) => {
      if (active) setSourceError(err instanceof Error ? err.message : 'Failed to load file list');
    });

    return () => {
      active = false;
    };
  }, [snapshotId]);

  useEffect(() => {
    if (initialFilePath) {
      setSelectedPath(initialFilePath);
      setActiveLine(highlightLine || null);
    }
  }, [initialFilePath, highlightLine]);

  useEffect(() => {
    if (!selectedPath) return;
    let active = true;
    setLoadingSource(true);
    setSourceError(null);
    api
      .getSourceFile(snapshotId, selectedPath)
      .then((res) => {
        if (!active) return;
        setSourceContent(res.content);
        setSourceMeta({
          language: res.language,
          lineCount: res.lineCount,
          sizeBytes: res.sizeBytes,
          excluded: res.excluded,
          exclusionReason: res.exclusionReason,
          hasSecretsRedacted: res.hasSecretsRedacted,
          intel: res.intel,
        });
      })
      .catch((err) => {
        if (active) setSourceError(err instanceof Error ? err.message : 'Unable to read file');
      })
      .finally(() => {
        if (active) setLoadingSource(false);
      });
    return () => {
      active = false;
    };
  }, [snapshotId, selectedPath]);

  useEffect(() => {
    if (activeLine && highlightedRowRef.current) {
      highlightedRowRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [sourceContent, activeLine]);

  const categories = useMemo(() => {
    const set = new Set(files.map((f) => f.category));
    return ['ALL', ...Array.from(set).sort()];
  }, [files]);

  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (!includeExcluded && f.excluded) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (q && !f.relativePath.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, includeExcluded, categoryFilter, search]);

  const selectedFileRecord = useMemo(
    () => files.find((f) => f.relativePath === selectedPath) || null,
    [files, selectedPath],
  );

  const selectedIntel = useMemo(
    () =>
      sourceMeta?.intel ||
      fileIntelList.find((fi) => fi.relativePath === selectedPath) ||
      null,
    [sourceMeta, fileIntelList, selectedPath],
  );

  const lines = useMemo(() => sourceContent.split('\n'), [sourceContent]);
  // Render at most 3000 rows; huge files stay responsive and the rest is noted.
  const MAX_RENDERED_LINES = 3000;
  const visibleLines = lines.length > MAX_RENDERED_LINES ? lines.slice(0, MAX_RENDERED_LINES) : lines;

  const handleSelectFile = useCallback((path: string) => {
    setSelectedPath(path);
    setActiveLine(null);
  }, []);

  async function handleCopySource() {
    try {
      await navigator.clipboard.writeText(sourceContent);
      toast.success('Copied redacted source buffer to clipboard.');
    } catch {
      toast.error('Clipboard access unavailable.');
    }
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <Group orientation="horizontal" className="flex-1 min-h-0">
        {/* Left: File Tree & Filters */}
        <Panel defaultSize="24%" minSize="16%" maxSize="40%">
          <div className="flex h-full flex-col border-r border-[var(--aegis-border)] bg-[var(--aegis-panel)]">
            <div className="space-y-2 border-b border-[var(--aegis-border)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--aegis-text)]">
                  Snapshot Explorer
                </span>
                <span className="text-[11px] text-[var(--aegis-text-secondary)] tabular-nums">
                  {visibleFiles.length} / {files.length}
                </span>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aegis-text-secondary)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search files..."
                  className="h-8 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-bg)] pl-8 pr-2.5 text-xs text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label="Filter file category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-7 flex-1 rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 text-[11px] text-[var(--aegis-text)]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'ALL' ? 'All Categories' : cat}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-[11px] text-[var(--aegis-text-secondary)] cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={includeExcluded}
                    onChange={(e) => setIncludeExcluded(e.target.checked)}
                    className="accent-[var(--aegis-accent)]"
                  />
                  <span>Excluded</span>
                </label>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {visibleFiles.map((file) => (
                <FileRow
                  key={file.id}
                  file={file}
                  isSelected={file.relativePath === selectedPath}
                  onSelect={handleSelectFile}
                />
              ))}
            </div>
          </div>
        </Panel>

        <Separator className="w-1 bg-[var(--aegis-border)] hover:bg-[var(--aegis-accent)] transition-colors cursor-col-resize" />

        {/* Center: Read-Only Line-Numbered Source Viewer */}
        <Panel defaultSize="50%" minSize="25%">
          <div className="flex h-full flex-col bg-[var(--aegis-bg)] overflow-hidden">
            <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-4">
              <div className="min-w-0 truncate font-mono text-xs text-[var(--aegis-text)]">
                {selectedPath || 'No file selected'}
              </div>
              <div className="flex items-center gap-3 shrink-0 text-[11px] text-[var(--aegis-text-secondary)] tabular-nums">
                {sourceMeta && (
                  <span>
                    {sourceMeta.language} · {sourceMeta.lineCount ?? lines.length} lines
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCopySource}
                  disabled={!sourceContent}
                  className="inline-flex items-center gap-1 rounded border border-[var(--aegis-border)] px-2 py-1 text-[11px] text-[var(--aegis-text)] hover:bg-[var(--aegis-elevated)] disabled:opacity-40"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </button>
              </div>
            </div>

            {sourceMeta?.hasSecretsRedacted && (
              <div className="flex items-center gap-2 border-b border-[var(--aegis-warning)]/30 bg-[var(--aegis-warning)]/10 px-4 py-1.5 text-[11px] text-[var(--aegis-warning)]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Sensitive credential or token patterns detected in this file were masked before display.
                </span>
              </div>
            )}

            {sourceMeta?.excluded && (
              <div className="flex items-center gap-2 border-b border-[var(--aegis-border)] bg-[var(--aegis-elevated)] px-4 py-2 text-xs text-[var(--aegis-text-secondary)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--aegis-warning)]" />
                <span>
                  Excluded from static indexing: {sourceMeta.exclusionReason || 'Binary or dependency path'}
                </span>
              </div>
            )}

            <div className="flex-1 overflow-auto font-mono text-[12px] leading-[1.6]">
              {loadingSource ? (
                <div className="p-6 text-xs text-[var(--aegis-text-secondary)]">
                  Loading read-only snapshot buffer...
                </div>
              ) : sourceError ? (
                <div className="p-6 text-xs text-[var(--aegis-critical)]">{sourceError}</div>
              ) : (
                <div className="min-w-max py-2">
                  {lines.length > MAX_RENDERED_LINES && (
                    <div className="px-4 py-1 text-[11px] text-[var(--aegis-warning)]">
                      Showing first {MAX_RENDERED_LINES} of {lines.length} lines for responsiveness. Copy exports the full redacted source.
                    </div>
                  )}
                  {visibleLines.map((lineText, idx) => {
                    const lineNumber = idx + 1;
                    const isHighlighted = activeLine === lineNumber;
                    return (
                      <div
                        key={lineNumber}
                        ref={isHighlighted ? highlightedRowRef : undefined}
                        className={`flex px-4 ${
                          isHighlighted
                            ? 'bg-[var(--aegis-accent)]/15'
                            : 'hover:bg-[var(--aegis-elevated)]/40'
                        }`}
                      >
                        <span className="mr-4 w-10 shrink-0 select-none text-right text-[var(--aegis-text-secondary)]/60 tabular-nums">
                          {lineNumber}
                        </span>
                        <span className="whitespace-pre text-[var(--aegis-text)]">
                          {lineText || ' '}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Panel>

        <Separator className="w-1 bg-[var(--aegis-border)] hover:bg-[var(--aegis-accent)] transition-colors cursor-col-resize" />

        {/* Right: File Intelligence Inspector */}
        <Panel defaultSize="26%" minSize="16%" maxSize="42%">
          <div className="h-full overflow-y-auto border-l border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-4 text-xs">
            <h2 className="text-sm font-semibold text-[var(--aegis-text)]">
              File Intelligence
            </h2>

            {selectedPath && product?.expectations?.flatMap((item,index)=>item.evidence.filter(e=>e.path===selectedPath).map(e=>
              <button key={index+'-'+e.line} className="block w-full text-left text-xs underline" onClick={()=>setActiveLine(e.line)}>
                {item.area} · line {e.line}
              </button>
            ))}
            {!selectedFileRecord ? (
              <p className="mt-3 text-[var(--aegis-text-secondary)]">
                Select a file to inspect architectural role, symbols, and references.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--aegis-text-secondary)]">
                    Classification
                  </div>
                  <div className="mt-1 space-y-1 text-[var(--aegis-text-secondary)]">
                    <div>
                      <span className="text-[var(--aegis-text)]">Category:</span>{' '}
                      {selectedFileRecord.category} ({selectedFileRecord.classificationConfidence})
                    </div>
                    <div>
                      <span className="text-[var(--aegis-text)]">Layer:</span>{' '}
                      {selectedFileRecord.architecturalLayer}
                    </div>
                    <div>
                      <span className="text-[var(--aegis-text)]">Evidence:</span>{' '}
                      {selectedFileRecord.classificationEvidence}
                    </div>
                  </div>
                </div>

                {selectedIntel && (
                  <>
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--aegis-text-secondary)]">
                        Primary Responsibility
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--aegis-text-secondary)]">
                        {selectedIntel.primaryResponsibility}
                      </p>
                    </div>

                    <SymbolList title="Exports" items={selectedIntel.exports} />
                    <SymbolList title="Functions & Methods" items={selectedIntel.functions} />
                    <SymbolList title="UI Components" items={selectedIntel.components} />
                    <SymbolList title="Classes" items={selectedIntel.classes} />

                    {selectedIntel.dependencies.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--aegis-text-secondary)]">
                          Outgoing Dependencies ({selectedIntel.dependencies.length})
                        </div>
                        <div className="mt-1.5 space-y-1">
                          {selectedIntel.dependencies.map((dep) => (
                            <button
                              key={dep}
                              type="button"
                              title={dep}
                              onClick={() => {
                                setSelectedPath(dep);
                                setActiveLine(1);
                              }}
                              className="block w-full truncate rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 py-1 text-left font-mono text-[11px] text-[var(--aegis-accent)] hover:border-[var(--aegis-accent)]"
                            >
                              {dep}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedIntel.incomingReferences.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--aegis-text-secondary)]">
                          Incoming References ({selectedIntel.incomingReferences.length})
                        </div>
                        <div className="mt-1.5 space-y-1">
                          {selectedIntel.incomingReferences.map((refPath) => (
                            <button
                              key={refPath}
                              type="button"
                              title={refPath}
                              onClick={() => {
                                setSelectedPath(refPath);
                                setActiveLine(1);
                              }}
                              className="block w-full truncate rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-2 py-1 text-left font-mono text-[11px] text-[var(--aegis-info)] hover:border-[var(--aegis-info)]"
                            >
                              {refPath}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <SymbolList title="Related Routes" items={selectedIntel.relatedRoutes} />
                    <SymbolList title="Database Operations" items={selectedIntel.relatedDatabaseOps} />
                    <SymbolList title="Related Tests" items={selectedIntel.relatedTests} />
                    <SymbolList
                      title="Associated Findings"
                      items={selectedIntel.associatedFindingIds}
                    />
                  </>
                )}
              </div>
            )}
          </div>
        </Panel>
      </Group>
    </div>
  );
}

const FileRow = memo(function FileRow({
  file,
  isSelected,
  onSelect,
}: {
  file: ImportedFileRecord;
  isSelected: boolean;
  onSelect: (path: string) => void;
}) {
  return (
    <button
      type="button"
      title={file.relativePath}
      onClick={() => onSelect(file.relativePath)}
      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors ${
        isSelected
          ? 'bg-[var(--aegis-elevated)] text-[var(--aegis-text)]'
          : file.excluded
            ? 'text-[var(--aegis-text-secondary)]/60 hover:bg-[var(--aegis-elevated)]/40'
            : 'text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)]/50 hover:text-[var(--aegis-text)]'
      }`}
    >
      {file.excluded ? (
        <FileX2 className="h-3.5 w-3.5 shrink-0 opacity-60" />
      ) : (
        <FileCode2
          className={`h-3.5 w-3.5 shrink-0 ${
            isSelected ? 'text-[var(--aegis-accent)]' : 'text-[var(--aegis-info)]'
          }`}
        />
      )}
      <span className="truncate font-mono text-[11px]">{file.relativePath}</span>
    </button>
  );
});

function SymbolList({ title, items }: { title: string; items: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--aegis-text-secondary)]">
        {title} ({items.length})
      </div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {items.slice(0, 20).map((item, idx) => (
          <span
            key={idx}
            title={item}
            className="rounded border border-[var(--aegis-border)] bg-[var(--aegis-bg)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--aegis-text)]"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
