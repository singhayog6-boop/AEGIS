export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_aegis_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        original_filename TEXT NOT NULL,
        archive_size_bytes INTEGER NOT NULL,
        fingerprint_sha256 TEXT NOT NULL,
        cloud_ai_authorized INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS snapshots (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        fingerprint_sha256 TEXT NOT NULL,
        storage_rel_path TEXT NOT NULL,
        total_entries INTEGER NOT NULL DEFAULT 0,
        meaningful_file_count INTEGER NOT NULL DEFAULT 0,
        excluded_file_count INTEGER NOT NULL DEFAULT 0,
        total_bytes INTEGER NOT NULL DEFAULT 0,
        primary_language TEXT NOT NULL DEFAULT 'Unknown',
        application_type TEXT NOT NULL DEFAULT 'Unknown',
        project_purpose TEXT NOT NULL DEFAULT '',
        intended_users TEXT NOT NULL DEFAULT '',
        detected_stack_json TEXT NOT NULL DEFAULT '[]',
        tech_detections_json TEXT NOT NULL DEFAULT '[]',
        summary_limitations_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_snapshots_project ON snapshots(project_id);

      CREATE TABLE IF NOT EXISTS imported_files (
        id TEXT PRIMARY KEY,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        relative_path TEXT NOT NULL,
        extension TEXT NOT NULL,
        language TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        line_count INTEGER NOT NULL DEFAULT 0,
        sha256 TEXT NOT NULL,
        excluded INTEGER NOT NULL DEFAULT 0,
        exclusion_reason TEXT,
        has_secrets_redacted INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_files_snapshot ON imported_files(snapshot_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_files_snapshot_path ON imported_files(snapshot_id, relative_path);

      CREATE TABLE IF NOT EXISTS file_classifications (
        file_id TEXT PRIMARY KEY REFERENCES imported_files(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        confidence TEXT NOT NULL,
        evidence TEXT NOT NULL,
        architectural_layer TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS symbols (
        id TEXT PRIMARY KEY,
        file_id TEXT NOT NULL REFERENCES imported_files(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        symbol_type TEXT NOT NULL,
        name TEXT NOT NULL,
        line_number INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_symbols_snapshot ON symbols(snapshot_id);
      CREATE INDEX IF NOT EXISTS idx_symbols_file ON symbols(file_id);

      CREATE TABLE IF NOT EXISTS dependency_edges (
        id TEXT PRIMARY KEY,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        source_file_id TEXT REFERENCES imported_files(id) ON DELETE SET NULL,
        source_path TEXT NOT NULL,
        target_file_id TEXT REFERENCES imported_files(id) ON DELETE SET NULL,
        target_path TEXT NOT NULL,
        edge_type TEXT NOT NULL,
        certainty TEXT NOT NULL,
        evidence_ref TEXT NOT NULL,
        label TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_edges_snapshot ON dependency_edges(snapshot_id);

      CREATE TABLE IF NOT EXISTS analysis_runs (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        status TEXT NOT NULL,
        cloud_ai_enabled INTEGER NOT NULL DEFAULT 0,
        selected_model TEXT NOT NULL,
        started_at TEXT,
        completed_at TEXT,
        duration_ms INTEGER,
        error_message TEXT,
        coverage_notes_json TEXT NOT NULL DEFAULT '[]',
        metrics_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_runs_project ON analysis_runs(project_id);

      CREATE TABLE IF NOT EXISTS analysis_stages (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
        stage_id TEXT NOT NULL,
        stage_name TEXT NOT NULL,
        stage_group TEXT NOT NULL,
        stage_order INTEGER NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT,
        completed_at TEXT,
        duration_ms INTEGER,
        processed_units INTEGER NOT NULL DEFAULT 0,
        total_units INTEGER,
        evidence_count INTEGER NOT NULL DEFAULT 0,
        error_message TEXT,
        limitations_json TEXT NOT NULL DEFAULT '[]',
        retry_eligible INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_stages_run ON analysis_stages(run_id);

      CREATE TABLE IF NOT EXISTS evidence (
        id TEXT PRIMARY KEY,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        file_path TEXT NOT NULL,
        start_line INTEGER NOT NULL,
        end_line INTEGER NOT NULL,
        excerpt TEXT NOT NULL,
        evidence_type TEXT NOT NULL,
        hash TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_evidence_snapshot ON evidence(snapshot_id);

      CREATE TABLE IF NOT EXISTS findings (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        severity TEXT NOT NULL,
        confidence TEXT NOT NULL,
        detection_method TEXT NOT NULL,
        affected_files_json TEXT NOT NULL,
        source_ranges_json TEXT NOT NULL,
        evidence_ids_json TEXT NOT NULL,
        current_implementation TEXT NOT NULL,
        expected_behavior TEXT NOT NULL,
        root_cause TEXT NOT NULL,
        technical_impact TEXT NOT NULL,
        user_impact TEXT NOT NULL,
        dependencies_json TEXT NOT NULL,
        recommended_correction TEXT NOT NULL,
        implementation_sequence INTEGER NOT NULL,
        regression_risks TEXT NOT NULL,
        acceptance_criteria_json TEXT NOT NULL,
        verification_instructions TEXT NOT NULL,
        is_static_evidence INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_findings_run ON findings(run_id);

      CREATE TABLE IF NOT EXISTS engineering_capabilities (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        capability_id TEXT NOT NULL,
        category TEXT NOT NULL,
        name TEXT NOT NULL,
        status TEXT NOT NULL,
        applicable INTEGER NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_capabilities_run ON engineering_capabilities(run_id);

      CREATE TABLE IF NOT EXISTS legal_assessments (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        requirement_key TEXT NOT NULL,
        title TEXT NOT NULL,
        jurisdiction TEXT NOT NULL,
        applicability_status TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_legal_run ON legal_assessments(run_id);

      CREATE TABLE IF NOT EXISTS file_descriptions (
        file_id TEXT PRIMARY KEY REFERENCES imported_files(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        primary_responsibility TEXT NOT NULL,
        imports_json TEXT NOT NULL,
        exports_json TEXT NOT NULL,
        functions_json TEXT NOT NULL,
        classes_json TEXT NOT NULL,
        components_json TEXT NOT NULL,
        dependencies_json TEXT NOT NULL,
        incoming_references_json TEXT NOT NULL,
        related_routes_json TEXT NOT NULL,
        related_db_ops_json TEXT NOT NULL,
        related_tests_json TEXT NOT NULL,
        associated_finding_ids_json TEXT NOT NULL,
        evidence_ids_json TEXT NOT NULL,
        ai_enriched INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_file_desc_snapshot ON file_descriptions(snapshot_id);

      CREATE TABLE IF NOT EXISTS generated_prompts (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        prompt_type TEXT NOT NULL,
        template_version TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        char_count INTEGER NOT NULL,
        validation_passed INTEGER NOT NULL,
        validation_notes_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_prompts_run ON generated_prompts(run_id);

      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        report_number INTEGER NOT NULL,
        filename TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        storage_rel_path TEXT NOT NULL,
        file_size_bytes INTEGER NOT NULL DEFAULT 0,
        sha256 TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        section_count INTEGER NOT NULL DEFAULT 0,
        validation_checks_json TEXT NOT NULL DEFAULT '[]',
        visual_verification_note TEXT NOT NULL DEFAULT '',
        error_message TEXT,
        generated_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_reports_run ON reports(run_id);

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        model TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_project ON conversations(project_id);

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        citations_json TEXT NOT NULL DEFAULT '[]',
        attachment_names_json TEXT NOT NULL DEFAULT '[]',
        model_used TEXT,
        latency_ms INTEGER,
        token_count INTEGER,
        error TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);

      CREATE TABLE IF NOT EXISTS provider_metadata (
        provider TEXT PRIMARY KEY,
        selected_model TEXT NOT NULL,
        last_tested_at TEXT,
        last_latency_ms INTEGER,
        operational INTEGER,
        last_error TEXT,
        available_models_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS model_usage (
        id TEXT PRIMARY KEY,
        run_id TEXT,
        project_id TEXT,
        responsibility TEXT NOT NULL,
        model TEXT NOT NULL,
        latency_ms INTEGER NOT NULL,
        ttft_ms INTEGER,
        prompt_tokens INTEGER,
        output_tokens INTEGER,
        success INTEGER NOT NULL,
        error_message TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS authorizations (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        scope_archive_inspection INTEGER NOT NULL,
        scope_static_analysis INTEGER NOT NULL,
        scope_cloud_ai INTEGER NOT NULL,
        provider_name TEXT,
        authorized_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY,
        project_id TEXT,
        run_id TEXT,
        event_type TEXT NOT NULL,
        detail TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    name: 'add_retry_count_and_architecture_narrative',
    sql: `
      ALTER TABLE analysis_runs ADD COLUMN retry_count INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE snapshots ADD COLUMN architecture_narrative TEXT NOT NULL DEFAULT '';
    `,
  },
  {
    version: 3, name: 'snapshot_consent',
    sql: `
      ALTER TABLE authorizations ADD COLUMN snapshot_id TEXT REFERENCES snapshots(id) ON DELETE CASCADE;
      ALTER TABLE authorizations ADD COLUMN revoked_at TEXT;
      ALTER TABLE conversations ADD COLUMN snapshot_id TEXT REFERENCES snapshots(id) ON DELETE CASCADE;
      UPDATE projects SET cloud_ai_authorized=0;
      UPDATE provider_metadata SET operational=NULL, available_models_json='[]',selected_model='';
    `,
  },
  {
    version:4,name:'run_evidence_and_report_context',
    sql:`
      CREATE TABLE report_context(run_id TEXT PRIMARY KEY REFERENCES analysis_runs(id) ON DELETE CASCADE,
        context_json TEXT NOT NULL, evidence_json TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS runs_project_created ON analysis_runs(project_id,created_at DESC);
      CREATE INDEX IF NOT EXISTS messages_conversation_created ON messages(conversation_id,created_at);
    `
  },
  {
    version:5,name:'route_review_checkpoints',
    sql:`
      CREATE TABLE route_review_checkpoints (
        run_id TEXT NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
        batch_key TEXT NOT NULL,
        result_json TEXT NOT NULL,
        PRIMARY KEY(run_id,batch_key)
      );
    `
  },
  {
    version: 6, name: 'separate_route_review_stage',
    sql: `
      CREATE TABLE route_review_results (
        run_id TEXT PRIMARY KEY REFERENCES analysis_runs(id) ON DELETE CASCADE,
        payload_json TEXT NOT NULL
      );
      UPDATE analysis_stages SET stage_order=10 WHERE stage_id='generate_documents';
      UPDATE analysis_stages SET stage_order=11 WHERE stage_id='validate_outputs';
    `
  },
  {
    version: 7,
    name: 'local_auth_and_audit',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'viewer',
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auth_sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audit_log (
        id TEXT PRIMARY KEY,
        actor_id TEXT,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        detail_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );
      ALTER TABLE projects ADD COLUMN auditor_id TEXT;
      CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
    `
  },
  {
    version: 8,
    name: 'project_owner_scope',
    sql: `
      ALTER TABLE projects ADD COLUMN owner_id TEXT;
      CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
    `
  },
  {
    version: 9,
    name: 'evidence_graph',
    sql: `
      CREATE TABLE IF NOT EXISTS evidence_nodes (
        id TEXT PRIMARY KEY,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        run_id TEXT REFERENCES analysis_runs(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        ref_id TEXT NOT NULL,
        label TEXT NOT NULL,
        file_path TEXT,
        start_line INTEGER,
        end_line INTEGER,
        excerpt_hash TEXT,
        provenance TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_evidence_nodes_run_kind ON evidence_nodes(run_id, kind);
      CREATE INDEX IF NOT EXISTS idx_evidence_nodes_snapshot ON evidence_nodes(snapshot_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_evidence_nodes_ref ON evidence_nodes(run_id, kind, ref_id);

      CREATE TABLE IF NOT EXISTS evidence_edges (
        id TEXT PRIMARY KEY,
        snapshot_id TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
        run_id TEXT REFERENCES analysis_runs(id) ON DELETE CASCADE,
        source_node_id TEXT NOT NULL REFERENCES evidence_nodes(id) ON DELETE CASCADE,
        target_node_id TEXT NOT NULL REFERENCES evidence_nodes(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        provenance TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_evidence_edges_run_kind ON evidence_edges(run_id, kind);
      CREATE INDEX IF NOT EXISTS idx_evidence_edges_source ON evidence_edges(source_node_id);
      CREATE INDEX IF NOT EXISTS idx_evidence_edges_target ON evidence_edges(target_node_id);
    `
  },
  {
    version: 10,
    name: 'finding_confidence_calibration',
    sql: `
      ALTER TABLE findings ADD COLUMN confidence_score REAL NOT NULL DEFAULT 0;
      ALTER TABLE findings ADD COLUMN confidence_factors_json TEXT NOT NULL DEFAULT '[]';
    `
  },
  {
    version: 11,
    name: 'finding_groups',
    sql: `
      ALTER TABLE findings ADD COLUMN group_key TEXT NOT NULL DEFAULT '';
      CREATE INDEX IF NOT EXISTS idx_findings_group ON findings(run_id, group_key);
    `
  },
  {
    version: 12,
    name: 'finding_baselines',
    sql: `
      ALTER TABLE findings ADD COLUMN fingerprint TEXT NOT NULL DEFAULT '';
      CREATE INDEX IF NOT EXISTS idx_findings_fingerprint ON findings(fingerprint);
      CREATE TABLE IF NOT EXISTS finding_baselines (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        fingerprint TEXT NOT NULL,
        kind TEXT NOT NULL,
        reason TEXT NOT NULL,
        author TEXT NOT NULL,
        expires_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(project_id, fingerprint)
      );
      CREATE INDEX IF NOT EXISTS idx_finding_baselines_project ON finding_baselines(project_id);
    `
  },
  {
    version: 13,
    name: 'file_analysis_cache',
    sql: `
      CREATE TABLE IF NOT EXISTS file_analysis_cache (
        cache_key TEXT PRIMARY KEY,
        relative_path TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        max_bytes INTEGER NOT NULL,
        parser_version INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_file_analysis_cache_sha ON file_analysis_cache(sha256);
      CREATE INDEX IF NOT EXISTS idx_file_analysis_cache_created ON file_analysis_cache(created_at);
    `
  },
  {
    version: 14,
    name: 'issue_exports',
    sql: `
      CREATE TABLE IF NOT EXISTS issue_exports (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        repository TEXT NOT NULL,
        group_key TEXT NOT NULL,
        provider TEXT NOT NULL,
        issue_number INTEGER NOT NULL,
        issue_url TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(project_id, repository, group_key)
      );
      CREATE INDEX IF NOT EXISTS idx_issue_exports_project ON issue_exports(project_id);
    `
  },
];
