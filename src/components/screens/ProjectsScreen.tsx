import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  FileArchive,
  FileText,
  FolderPlus,
  Search,
  Trash2,
} from 'lucide-react';
import type { ProjectSummary } from '../../../shared/contracts.ts';

interface Props {
  projects: ProjectSummary[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onOpenUpload: () => void;
  onDeleteProject: (projectId: string) => Promise<void>;
}

export function ProjectsScreen({
  projects,
  loading,
  onSelectProject,
  onOpenUpload,
  onDeleteProject,
}: Props) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'updated_desc' | 'name_asc' | 'findings_desc' | 'created_desc'>('updated_desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = projects.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.originalFilename.toLowerCase().includes(q) ||
        p.detectedStack.some((t) => t.toLowerCase().includes(q)),
    );
    if (sort === 'name_asc') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'findings_desc') list = [...list].sort((a, b) => b.findingCount - a.findingCount);
    else if (sort === 'created_desc') list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else list = [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return list;
  }, [projects, search, sort]);

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[var(--aegis-text)]">
              Projects
            </h1>
            <p className="mt-1 text-xs text-[var(--aegis-text-secondary)]">
              Immutable project snapshots, analysis runs, and verified engineering deliverables.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[var(--aegis-accent)] px-4 text-xs font-semibold text-[#101216] hover:opacity-90 whitespace-nowrap"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Upload Project ZIP</span>
          </button>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aegis-text-secondary)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by project name, archive, or detected technology..."
              className="h-9 w-full rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] pl-9 pr-3 text-xs text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-[var(--aegis-text-secondary)]" />
            <select
              aria-label="Sort projects"
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="h-9 rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-3 text-xs text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
            >
              <option value="updated_desc">Last Updated</option>
              <option value="created_desc">Newest Imported</option>
              <option value="name_asc">Name (A–Z)</option>
              <option value="findings_desc">Most Findings</option>
            </select>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)]"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-12 text-center">
            <FileArchive className="mx-auto mb-3 h-8 w-8 text-[var(--aegis-accent)]" />
            <h2 className="text-base font-semibold text-[var(--aegis-text)]">
              No projects imported yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--aegis-text-secondary)]">
              Upload a project ZIP archive to create a read-only immutable snapshot, map its architecture, investigate defects, assess missing engineering capabilities, and generate three DOCX reports.
            </p>
            <button
              type="button"
              onClick={onOpenUpload}
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-md bg-[var(--aegis-accent)] px-4 text-xs font-semibold text-[#101216] hover:opacity-90"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Import First Project ZIP</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)] p-8 text-center text-xs text-[var(--aegis-text-secondary)]">
            No imported projects match "{search}".
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--aegis-border)] bg-[var(--aegis-panel)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--aegis-border)] bg-[var(--aegis-elevated)] text-[var(--aegis-text-secondary)]">
                  <th className="px-4 py-2.5 font-medium">Project</th>
                  <th className="px-4 py-2.5 font-medium">Detected Stack</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Files</th>
                  <th className="px-4 py-2.5 font-medium text-right">Findings</th>
                  <th className="px-4 py-2.5 font-medium text-right">Reports</th>
                  <th className="px-4 py-2.5 font-medium">Last Analyzed</th>
                  <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--aegis-border)]">
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => onSelectProject(p.id)}
                    className="cursor-pointer transition-colors hover:bg-[var(--aegis-elevated)]/60"
                  >
                    <td className="px-4 py-3">
                      <div className="max-w-[260px] truncate font-medium text-[var(--aegis-text)]" title={p.name}>{p.name}</div>
                      <div className="mt-0.5 max-w-[260px] truncate text-[11px] text-[var(--aegis-text-secondary)] font-mono" title={`${p.originalFilename} · ${Math.round(p.archiveSizeBytes / 1024)} KB`}>
                        {p.originalFilename} · {Math.round(p.archiveSizeBytes / 1024)} KB
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--aegis-text-secondary)]">
                      <span className="block max-w-[300px] truncate" title={p.detectedStack.join(' · ') || 'Pending detection'}>
                        {p.detectedStack.length > 0
                          ? p.detectedStack.slice(0, 4).join(' · ')
                          : 'Pending detection'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`font-medium ${statusColor(p.latestRunStatus)}`}>
                        {p.latestRunStatus || 'QUEUED'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--aegis-text)]">
                      {p.meaningfulFileCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      <span className="text-[var(--aegis-text)]">{p.findingCount}</span>
                      {p.confirmedFindingCount > 0 && (
                        <span className="ml-1 text-[var(--aegis-warning)]">
                          ({p.confirmedFindingCount} conf.)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[var(--aegis-text-secondary)]">
                        <FileText className="h-3.5 w-3.5" />
                        <span>{p.reportsReadyCount}/3</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--aegis-text-secondary)] tabular-nums">
                      {p.lastAnalyzedAt
                        ? new Date(p.lastAnalyzedAt).toLocaleString()
                        : 'In progress'}
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {confirmDeleteId === p.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteProject(p.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded border border-[var(--aegis-critical)] px-2 py-1 text-[11px] font-medium text-[var(--aegis-critical)] hover:bg-[var(--aegis-critical)]/10"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-[var(--aegis-border)] px-2 py-1 text-[11px] text-[var(--aegis-text-secondary)]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            aria-label={`Open ${p.name}`}
                            onClick={() => onSelectProject(p.id)}
                            className="whitespace-nowrap rounded border border-[var(--aegis-border)] px-2 py-1 text-[11px] font-medium text-[var(--aegis-text)] hover:border-[var(--aegis-accent)]"
                          >
                            Open
                          </button>
                          <a
                            href={`/api/projects/${encodeURIComponent(p.id)}/export`}
                            download={`AEGIS_Project_${p.id}.zip`}
                            aria-label={`Export data for ${p.name}`}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded p-1.5 text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)] hover:text-[var(--aegis-accent)]"
                          >
                            <Download className="h-3.5 w-3.5 shrink-0" />
                            <span className="text-[11px]">Export</span>
                          </a>
                          <button
                            type="button"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded p-1.5 text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)] hover:text-[var(--aegis-critical)]"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="text-[11px]">Delete</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function statusColor(status: string | null): string {
  if (status === 'COMPLETED') return 'text-[var(--aegis-accent)]';
  if (status === 'PARTIAL' || status === 'INTERRUPTED') return 'text-[var(--aegis-warning)]';
  if (status === 'FAILED' || status === 'CANCELED') return 'text-[var(--aegis-critical)]';
  return 'text-[var(--aegis-info)]';
}
