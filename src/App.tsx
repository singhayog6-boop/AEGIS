import type {ProductAssessment} from '../server/analysis/productIntelligence.ts';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import type {
  AnalysisRunRecord,
  DependencyEdgeRecord,
  EngineeringCapabilityRecord,
  EvidenceRecord,
  FileIntelligenceRecord,
  FindingRecord,
  GeneratedPromptRecord,
  ImportedFileRecord,
  LegalAssessmentRecord,
  ProjectSummary,
  ReportRecord,
  ScreenId,
  SnapshotRecord,
  TechDetectionRecord,
} from '../shared/contracts.ts';
import { api } from './lib/api.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ObservatoryShell } from './components/layout/ObservatoryShell.tsx';
import { UploadDialog } from './components/upload/UploadDialog.tsx';
const ProjectsScreen = React.lazy(()=>import('./components/screens/ProjectsScreen.tsx').then(m=>({default:m.ProjectsScreen})));
const AnalysisWorkspaceScreen = React.lazy(()=>import('./components/screens/AnalysisWorkspaceScreen.tsx').then(m=>({default:m.AnalysisWorkspaceScreen})));
const OverviewScreen = React.lazy(()=>import('./components/screens/OverviewScreen.tsx').then(m=>({default:m.OverviewScreen})));
const IssuesScreen = React.lazy(()=>import('./components/screens/IssuesScreen.tsx').then(m=>({default:m.IssuesScreen})));
const EngineeringGapsScreen = React.lazy(()=>import('./components/screens/EngineeringGapsScreen.tsx').then(m=>({default:m.EngineeringGapsScreen})));
const ArchitectureScreen = React.lazy(()=>import('./components/screens/ArchitectureScreen.tsx').then(m=>({default:m.ArchitectureScreen})));
const VibeProScreen = React.lazy(()=>import('./components/screens/VibeProScreen.tsx').then(m=>({default:m.VibeProScreen})));
const ExplorerScreen = React.lazy(()=>import('./components/screens/ExplorerScreen.tsx').then(m=>({default:m.ExplorerScreen})));
const AskAiScreen = React.lazy(()=>import('./components/screens/AskAiScreen.tsx').then(m=>({default:m.AskAiScreen})));
const ReportsScreen = React.lazy(()=>import('./components/screens/ReportsScreen.tsx').then(m=>({default:m.ReportsScreen})));
const SettingsScreen = React.lazy(()=>import('./components/screens/SettingsScreen.tsx').then(m=>({default:m.SettingsScreen})));
const LoginScreen = React.lazy(()=>import('./components/screens/LoginScreen.tsx').then(m=>({default:m.LoginScreen})));
const RescueScreen = React.lazy(()=>import('./components/screens/RescueScreen.tsx').then(m=>({default:m.RescueScreen})));
const AiSetupScreen = React.lazy(()=>import('./components/screens/AiSetupScreen.tsx').then(m=>({default:m.AiSetupScreen})));

const ACTIVE_RUN_STATES = new Set([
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
]);

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('projects');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [snapshot, setSnapshot] = useState<
    (SnapshotRecord & { detectedStack?: string[]; technologies?: TechDetectionRecord[] }) | null
  >(null);
  const [activeRun, setActiveRun] = useState<AnalysisRunRecord | null>(null);
  const [files, setFiles] = useState<ImportedFileRecord[]>([]);
  const [fileIntel, setFileIntel] = useState<FileIntelligenceRecord[]>([]);
  const [edges, setEdges] = useState<DependencyEdgeRecord[]>([]);
  const [findings, setFindings] = useState<FindingRecord[]>([]);
  const [evidence, setEvidence] = useState<EvidenceRecord[]>([]);
  const [capabilities, setCapabilities] = useState<EngineeringCapabilityRecord[]>([]);
  const [legalAssessments, setLegalAssessments] = useState<LegalAssessmentRecord[]>([]);
  const [prompts, setPrompts] = useState<GeneratedPromptRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [usageHistory, setUsageHistory] = useState<
    Array<{ responsibility: string; model: string; latencyMs: number; success: boolean }>
  >([]);

  const [explorerTarget, setExplorerTarget] = useState<{
    filePath: string;
    lineNumber?: number;
  } | null>(null);

  const [authState, setAuthState] = useState<
    | { checked: false }
    | { checked: true; required: false }
    | { checked: true; required: true; needsSetup: boolean }
  >({ checked: false });
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [product,setProduct]=useState<ProductAssessment|null>(null);
  const [artifactRunId,setArtifactRunId]=useState<string|null>(null);
  const workspaceRequestRef = useRef(0);

  const applyTheme = useCallback((nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    const root = document.documentElement;
    if (nextTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  const refreshProjects = useCallback(async () => {
    try {
      const res = await api.listProjects();
      setProjects(res.projects);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load projects');
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    void refreshProjects();
    api
      .getSettings()
      .then((res) => applyTheme(res.settings.theme))
      .catch(() => {});
  }, [refreshProjects, applyTheme]);

  useEffect(() => {
    let stale = false;
    api.getAuthStatus()
      .then((status) => {
        if (stale) return;
        if (!status.enabled) { setAuthState({ checked: true, required: false }); return; }
        if (status.user) {
          setAuthState({ checked: true, required: false });
        } else {
          setAuthState({ checked: true, required: true, needsSetup: !status.hasUsers });
        }
      })
      .catch(() => { if (!stale) setAuthState({ checked: true, required: false }); });
    return () => { stale = true; };
  }, []);

  // A 401 from any request means the session expired or was revoked: return to
  // the login screen instead of leaving every screen in a stale error state.
  useEffect(() => {
    const onUnauthorized = () => setAuthState({ checked: true, required: true, needsSetup: false });
    window.addEventListener('aegis:unauthorized', onUnauthorized);
    return () => window.removeEventListener('aegis:unauthorized', onUnauthorized);
  }, []);

  const loadRunArtifacts = useCallback(async (runId: string, snapshotId: string) => {
    const generation=workspaceRequestRef.current;
    const [archRes, findRes, capRes, legalRes, promptRes, repRes, useRes, prodRes] =
      await Promise.all([
        api.getArchitecture(snapshotId,runId),
        api.getFindings(runId),
        api.getCapabilities(runId),
        api.getLegalAssessments(runId),
        api.getPrompts(runId),
        api.getReports(runId),
        api.getProviderUsage(runId),
        api.getProduct(runId).catch(()=>({product:null})),
      ]);

    if(generation!==workspaceRequestRef.current)return;
    if(archRes.snapshot)setSnapshot(archRes.snapshot);
    setFiles(archRes.files);
    setFileIntel(archRes.fileIntel);
    setEdges(archRes.edges);
    setFindings(findRes.findings);
    setEvidence(findRes.evidence);
    setCapabilities(capRes.capabilities);
    setLegalAssessments(legalRes.legalAssessments);
    setPrompts(promptRes.prompts);
    setReports(repRes.reports);
    setUsageHistory(useRes.usage.filter(u=>u.runId===runId));
    setProduct(prodRes.product);
    setArtifactRunId(runId);
  }, []);

  const clearRunArtifacts = useCallback(() => {
    setArtifactRunId(null);
    setProduct(null);
    setFindings([]);
    setEvidence([]);
    setCapabilities([]);
    setLegalAssessments([]);
    setPrompts([]);
    setReports([]);
  }, []);

  const loadProjectWorkspace = useCallback(
    async (projectId: string) => {
      const requestId = ++workspaceRequestRef.current;
      try {
        const detail = await api.getProjectDetail(projectId);
        if (workspaceRequestRef.current !== requestId) return;
        const latestRun = detail.runs[0] || null;
        const latestSnap = (latestRun ? detail.snapshots.find(s=>s.id===latestRun.snapshotId) : detail.snapshots[0]) || null;
        setSnapshot(latestSnap);
        setActiveRun(latestRun);
        if (latestRun && latestSnap) {
          await loadRunArtifacts(latestRun.id, latestSnap.id);
        } else if (latestSnap) {
          clearRunArtifacts();
          const archRes = await api.getArchitecture(latestSnap.id);
          if (workspaceRequestRef.current !== requestId) return;
          setFiles(archRes.files);
          setFileIntel(archRes.fileIntel);
          setEdges(archRes.edges);
        } else {
          setFiles([]);
          setFileIntel([]);
          setEdges([]);
          clearRunArtifacts();
        }
      } catch (err) {
        if (workspaceRequestRef.current === requestId) {
          toast.error(err instanceof Error ? err.message : 'Failed to load project detail');
        }
      }
    },
    [loadRunArtifacts, clearRunArtifacts],
  );

  useEffect(() => {
    workspaceRequestRef.current++;
    setFiles([]);setFileIntel([]);setEdges([]);setUsageHistory([]);clearRunArtifacts();
    setExplorerTarget(null);
    setSnapshot(null);
    setActiveRun(current=>current?.projectId===selectedProjectId ? current:null);
    if (!selectedProjectId) {
      setSnapshot(null);
      setActiveRun(null);
      setFiles([]);
      setFileIntel([]);
      setEdges([]);
      setFindings([]);
      setEvidence([]);
      setCapabilities([]);
      setLegalAssessments([]);
      setPrompts([]);
      setReports([]);
      return;
    }
    void loadProjectWorkspace(selectedProjectId);
  }, [selectedProjectId, loadProjectWorkspace]);

  const pollingRunId = activeRun && ACTIVE_RUN_STATES.has(activeRun.status) ? activeRun.id : null;
  useEffect(() => {
    if (!pollingRunId) return;

    let stale = false;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const { run } = await api.getAnalysisRun(pollingRunId);
        if(stale)return;
        if(!ACTIVE_RUN_STATES.has(run.status))setArtifactRunId(null);
        setActiveRun(run);
        if (!ACTIVE_RUN_STATES.has(run.status)) {
          await refreshProjects();
          if (selectedProjectId) {
            await loadProjectWorkspace(selectedProjectId);
          }
          if (run.status === 'COMPLETED') {
            toast.success('Analysis completed and all 3 DOCX reports are ready.');
          } else if (run.status === 'PARTIAL') {
            toast.warning('Partial analysis ready. Some checks remain unverified.');
          } else if (run.status === 'FAILED'||run.status==='BLOCKED') {
            toast.error(run.errorMessage || 'Analysis pipeline failed.');
          }
          return;
        }
      } catch {
        // Retry transient read failures on the next poll.
      }
      if (!stale) timer = window.setTimeout(poll, 500);
    };

    timer = window.setTimeout(poll, 500);
    return () => {stale = true; window.clearTimeout(timer);};
  }, [pollingRunId, selectedProjectId, refreshProjects, loadProjectWorkspace]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId],
  );

  // First run: open AI Setup when no provider is connected.
  useEffect(() => {
    if (!authState.checked || ('required' in authState && authState.required)) return;
    let stale = false;
    Promise.all([api.getOpenRouterStatus(), api.getProviderStatus()])
      .then(([orStatus, geminiStatus]) => {
        if (!stale && !orStatus.configured && !geminiStatus.configured) setActiveScreen('ai-setup');
      })
      .catch(() => {});
    return () => { stale = true; };
  }, [authState.checked]);

  const handleSelectProject = (projectId: string | null) => {
    setSelectedProjectId(projectId);
    if (projectId && activeScreen === 'projects') {
      setActiveScreen('analysis');
    } else if (!projectId) {
      setActiveScreen('projects');
    }
  };

  const handleInspectSource = (filePath: string, lineNumber?: number) => {
    setExplorerTarget({ filePath, lineNumber });
    setActiveScreen('explorer');
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await api.deleteProject(projectId);
      toast.success('Project deleted permanently.');
      if (selectedProjectId === projectId) {
        setSelectedProjectId(null);
        setActiveScreen('projects');
      }
      await refreshProjects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete project.');
    }
  };

  const handleCancelRun = async (runId: string) => {
    try {
      const res = await api.cancelAnalysisRun(runId);
      setActiveRun(res.run);
      toast.info('Cancellation requested.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel analysis run.');
    }
  };

  const handleRetryRun = async (runId: string) => {
    try {
      const res = await api.retryAnalysisRun(runId);
      setActiveRun(res.run);
      toast.info('Retrying analysis from interrupted/failed stage.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to retry analysis run.');
    }
  };

  const handleStartNewRun = async () => {
    if (!selectedProjectId) return;
    try {
      const res = await api.startAnalysis(selectedProjectId);
      setActiveRun(res.run);
      toast.success('New analysis run queued.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start analysis run.');
    }
  };

  if (!authState.checked) {
    return <div className="flex h-full items-center justify-center text-xs text-[var(--aegis-text-secondary)]">Checking local access…</div>;
  }
  if (authState.required) {
    return (
      <ErrorBoundary>
        <React.Suspense fallback={<div className="p-6 text-sm">Loading…</div>}>
          <LoginScreen
            needsSetup={authState.needsSetup}
            onAuthenticated={() => setAuthState({ checked: true, required: false })}
          />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <Toaster position="bottom-right" richColors theme={theme} />
      <ObservatoryShell
        activeScreen={activeScreen}
        onSelectScreen={setActiveScreen}
        projects={projects}
        selectedProject={selectedProject}
        onSelectProject={handleSelectProject}
        activeRun={activeRun}
        onOpenUpload={() => setUploadOpen(true)}
      >
        <React.Suspense fallback={<div role="status" className="p-6 text-sm">Loading workspace…</div>}>
        {activeScreen === 'ai-setup' && <AiSetupScreen />}

        {activeScreen === 'projects' && (
          <ProjectsScreen
            projects={projects}
            loading={loadingProjects}
            onSelectProject={(id) => {
              setSelectedProjectId(id);
              setActiveScreen('overview');
            }}
            onOpenUpload={() => setUploadOpen(true)}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {activeScreen === 'analysis' && selectedProject && (
          <AnalysisWorkspaceScreen
            projectName={selectedProject.name}
            run={activeRun}
            onCancel={handleCancelRun}
            onRetry={handleRetryRun}
            onCloudMatch={setActiveRun}
            onStartNewRun={handleStartNewRun}
          />
        )}

        {activeScreen === 'overview' && selectedProject && (
          <OverviewScreen
            projectName={selectedProject.name}
            snapshot={snapshot}
            run={activeRun}
            files={files}
            findings={findings}
            capabilities={capabilities}
            reports={reports}
            usageHistory={usageHistory}
            product={product}
            artifactsLoaded={!!activeRun && activeRun.id===artifactRunId}
            onNavigate={setActiveScreen}
          />
        )}

        {activeScreen === 'issues' && selectedProject && (
          <IssuesScreen
            projectId={selectedProjectId}
            findings={findings}
            evidence={evidence}
            onInspectSource={handleInspectSource}
          />
        )}

        {activeScreen === 'gaps' && selectedProject && (
          <EngineeringGapsScreen
            capabilities={capabilities}
            legalAssessments={legalAssessments}
            onInspectSource={handleInspectSource}
          />
        )}

        {activeScreen === 'architecture' && selectedProject && (
          <ArchitectureScreen
            product={product}
            files={files}
            fileIntel={fileIntel}
            edges={edges}
            findings={findings}
            onInspectSource={handleInspectSource}
          />
        )}

        {activeScreen === 'vibe' && selectedProject && (
          <VibeProScreen
            projectName={selectedProject.name}
            snapshot={snapshot}
            run={activeRun}
            files={files}
            findings={findings}
            capabilities={capabilities}
            product={product}
            onInspectSource={handleInspectSource}
            onNavigate={setActiveScreen}
          />
        )}

        {activeScreen === 'rescue' && selectedProject && (
          <RescueScreen runId={activeRun?.id ?? null} />
        )}

        {activeScreen === 'explorer' && selectedProject && (
          snapshot ? (
            <ExplorerScreen
              product={product}
              snapshotId={snapshot.id}
              initialFilePath={explorerTarget?.filePath || null}
              highlightLine={explorerTarget?.lineNumber || null}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-xs text-[var(--aegis-text-secondary)]">
              Loading project snapshot file tree...
            </div>
          )
        )}

        {activeScreen === 'ask' && selectedProject && (
          <AskAiScreen key={selectedProject.id}
            workspace={activeRun && artifactRunId===activeRun.id?{
              product,run:activeRun, reports, indexed:files.length,
              meaningful:files.filter(file=>!file.excluded).length,
              findings:findings.length, capabilities:capabilities.length,
            }:null}
            onRevoke={async()=>{
              const res=await fetch('/api/projects/'+selectedProject.id+'/consent',{method:'DELETE'});
              if(!res.ok)throw Error('Revocation failed');
              await refreshProjects();
            }}
            projectId={selectedProject.id}
            projectName={selectedProject.name}
            cloudAiAuthorized={selectedProject.cloudAiAuthorized}
            onInspectSource={handleInspectSource}
          />
        )}

        {activeScreen === 'reports' && selectedProject && (
          activeRun ? (
            <ReportsScreen
              runId={activeRun.id}
              projectId={selectedProjectId}
              reports={reports}
              prompts={prompts}
              onReportsUpdated={setReports}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-xs text-[var(--aegis-text-secondary)]">
              No analysis run selected yet. Start or wait for an analysis run to generate reports.
            </div>
          )
        )}

        {activeScreen === 'settings' && (
          <SettingsScreen
            onThemeChange={applyTheme}
            onSignedOut={() => {
              setAuthState({ checked: true, required: true, needsSetup: false });
            }}
          />
        )}
        </React.Suspense>
      </ObservatoryShell>

      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onImported={async (res) => {
          setUploadOpen(false);
          await refreshProjects();
          setSelectedProjectId(res.projectId);
          setActiveRun(res.run);
          setActiveScreen('analysis');
          toast.success('Project archive verified and analysis queued.');
        }}
      />
    </ErrorBoundary>
  );
}
