import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Boxes,
  ChevronLeft,
  ClipboardList,
  ChevronRight,
  FileCode2,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  MessageSquareCode,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AnalysisRunRecord, ProjectSummary, ScreenId } from '../../../shared/contracts.ts';

interface Props {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  projects: ProjectSummary[];
  selectedProject: ProjectSummary | null;
  onSelectProject: (projectId: string | null) => void;
  activeRun: AnalysisRunRecord | null;
  onOpenUpload: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: ScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresProject?: boolean;
}> = [
  { id: 'ai-setup', label: 'AI Setup', icon: ShieldCheck },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'analysis', label: 'Analysis', icon: Activity, requiresProject: true },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, requiresProject: true },
  { id: 'issues', label: 'Issues', icon: AlertCircle, requiresProject: true },
  { id: 'gaps', label: 'Engineering Gaps', icon: ShieldAlert, requiresProject: true },
  { id: 'architecture', label: 'Architecture', icon: Boxes, requiresProject: true },
  { id: 'vibe', label: 'Vibe → Pro', icon: GraduationCap, requiresProject: true },
  { id: 'rescue', label: 'Rescue Playbook', icon: ClipboardList, requiresProject: true },
  { id: 'explorer', label: 'Explorer', icon: FileCode2, requiresProject: true },
  { id: 'ask', label: 'Ask AI', icon: MessageSquareCode, requiresProject: true },
  { id: 'reports', label: 'Reports', icon: FileText, requiresProject: true },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function ObservatoryShell({
  activeScreen,
  onSelectScreen,
  projects,
  selectedProject,
  onSelectProject,
  activeRun,
  onOpenUpload,
  children,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);

  const runStatus = activeRun?.status || selectedProject?.latestRunStatus || null;
  const completedStages = activeRun
    ? activeRun.stages.filter((s) => s.status === 'COMPLETED').length
    : 0;
  const totalStages = activeRun?.stages.length || 10;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--aegis-bg)] text-[var(--aegis-text)]">
      {/* 52px Global Top Bar */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-6 border-b border-[var(--aegis-border)] bg-[var(--aegis-sidebar)] px-4">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => onSelectScreen('projects')}
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--aegis-text)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)] rounded"
          >
            <ShieldCheck className="h-4 w-4 text-[var(--aegis-accent)]" />
            <span>AEGIS AI</span>
          </button>

          <span className="text-[var(--aegis-border)] select-none">/</span>

          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="project-switcher" className="sr-only">
              Active Project
            </label>
            <select
              id="project-switcher"
              value={selectedProject?.id || ''}
              onChange={(e) => onSelectProject(e.target.value || null)}
              className="h-8 max-w-[260px] truncate rounded-md border border-[var(--aegis-border)] bg-[var(--aegis-panel)] px-2.5 text-xs font-medium text-[var(--aegis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
            >
              <option value="">No project selected</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            {selectedProject && runStatus && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-[var(--aegis-text-secondary)] whitespace-nowrap tabular-nums">
                <span>·</span>
                <span className={statusTextColor(runStatus)}>{runStatus}</span>
                {activeRun && isRunningStatus(runStatus) && (
                  <span>
                    ({completedStages}/{totalStages} stages)
                  </span>
                )}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--aegis-accent)] px-3.5 text-xs font-semibold text-[#101216] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Import Project</span>
          </button>
        </div>
      </header>

      {/* Main Shell Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* 224px / 56px Collapsible Sidebar */}
        <aside
          aria-label="Primary Navigation"
          className={`flex shrink-0 flex-col border-r border-[var(--aegis-border)] bg-[var(--aegis-sidebar)] transition-[width] duration-150 ${
            collapsed ? 'w-[56px]' : 'w-[224px]'
          }`}
        >
          <nav className="flex-1 space-y-1 overflow-y-auto p-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const disabled = Boolean(item.requiresProject && !selectedProject);
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  title={collapsed ? item.label : undefined}
                  onClick={() => onSelectScreen(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aegis-accent)] ${
                    isActive
                      ? 'bg-[var(--aegis-elevated)] text-[var(--aegis-text)]'
                      : disabled
                        ? 'cursor-not-allowed text-[var(--aegis-text-secondary)]/40'
                        : 'text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)]/60 hover:text-[var(--aegis-text)]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[var(--aegis-accent)]' : 'text-current'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[var(--aegis-border)] p-2">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex w-full items-center justify-center gap-2 rounded-md py-1.5 text-xs text-[var(--aegis-text-secondary)] hover:bg-[var(--aegis-elevated)] hover:text-[var(--aegis-text)]"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-[var(--aegis-bg)]">
          {children}
        </main>
      </div>
    </div>
  );
}

function isRunningStatus(status: string): boolean {
  return [
    'QUEUED',
    'VALIDATING',
    'INDEXING',
    'UNDERSTANDING',
    'MAPPING',
    'INVESTIGATING',
    'ASSESSING',
    'GENERATING_PROMPTS',
    'REVIEWING_ROUTES', 'GENERATING_DOCUMENTS',
    'VALIDATING_OUTPUT',
  ].includes(status);
}

function statusTextColor(status: string): string {
  if (status === 'COMPLETED') return 'text-[var(--aegis-accent)]';
  if (status === 'PARTIAL' || status === 'INTERRUPTED') return 'text-[var(--aegis-warning)]';
  if (status === 'FAILED' || status === 'BLOCKED') return 'text-[var(--aegis-critical)]';
  return 'text-[var(--aegis-info)]';
}
