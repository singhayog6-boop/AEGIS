# Blueprint register

Each numbered section links to its original acceptance language. The checklist below separates individual items by source line. PARTIAL records mixed or incomplete evidence for a section. Item-level reviews still pending are marked NOT_STARTED in the checklist. This is a coverage inventory, not a certification. See [logs](evidence.txt) and [limits](VERIFICATION.md).

|ID|Blueprint section and acceptance scope|Location|Status|Evidence|Remaining work|
|---|---|---|---|---|---|
|A01|[Your responsibility](../BLUEPRINT.md#L9)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|See delivery notes|Check scope and unsupported claims|
|A02|[Non-negotiable anti-fabrication rules](../BLUEPRINT.md#L27)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|See delivery notes|Check scope and unsupported claims|
|A03|[Scope freeze](../BLUEPRINT.md#L59)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|See delivery notes|Check scope and unsupported claims|
|B01|[Product identity](../BLUEPRINT.md#L86)|[App.tsx](../src/App.tsx)|PARTIAL|See delivery notes|Confirm product behavior with additional projects|
|B02|[Primary product objectives](../BLUEPRINT.md#L107)|[App.tsx](../src/App.tsx)|PARTIAL|See delivery notes|Confirm product behavior with additional projects|
|B03|[Final deliverables](../BLUEPRINT.md#L123)|[App.tsx](../src/App.tsx)|PARTIAL|See delivery notes|Confirm product behavior with additional projects|
|C01|[Technology stack](../BLUEPRINT.md#L145)|[package.json](../package.json)|PARTIAL|install/build|Exercise other supported installations|
|C02|[Deployment compatibility](../BLUEPRINT.md#L212)|[package.json](../package.json)|PARTIAL|install/build|Exercise other supported installations|
|C03|[Canonical repository](../BLUEPRINT.md#L228)|[package.json](../package.json)|PARTIAL|install/build|Exercise other supported installations|
|D01|[User journey](../BLUEPRINT.md#L303)|[jobOrchestrator.ts](../server/jobs/jobOrchestrator.ts)|PARTIAL|retry and persistence|Test interruption during each stage|
|D02|[Analysis state machine](../BLUEPRINT.md#L332)|[jobOrchestrator.ts](../server/jobs/jobOrchestrator.ts)|PARTIAL|retry and persistence|Test interruption during each stage|
|D03|[Job management](../BLUEPRINT.md#L372)|[jobOrchestrator.ts](../server/jobs/jobOrchestrator.ts)|PARTIAL|retry and persistence|Test interruption during each stage|
|E01|[Upload interface](../BLUEPRINT.md#L398)|[UploadDialog.tsx](../src/components/upload/UploadDialog.tsx)|PARTIAL|archive and HTTP tests|Extend adversarial ZIP and consent cases|
|E02|[Authorization](../BLUEPRINT.md#L414)|[consent.ts](../server/security/consent.ts)|PARTIAL|archive and HTTP tests|Extend adversarial ZIP and consent cases|
|E03|[Archive security](../BLUEPRINT.md#L432)|[archiveSecurity.ts](../server/security/archiveSecurity.ts)|PARTIAL|archive and HTTP tests|Extend adversarial ZIP and consent cases|
|E04|[Immutable snapshots](../BLUEPRINT.md#L453)|[archiveSecurity.ts](../server/security/archiveSecurity.ts)|PARTIAL|archive and HTTP tests|Extend adversarial ZIP and consent cases|
|E05|[Sensitive information](../BLUEPRINT.md#L465)|[secretRedactor.ts](../server/security/secretRedactor.ts)|PARTIAL|archive and HTTP tests|Extend adversarial ZIP and consent cases|
|F01|[Framework coverage](../BLUEPRINT.md#L489)|[frameworkDetector.ts](../server/analysis/frameworkDetector.ts)|PARTIAL|parser and graph tests|Validate adapter precision on more frameworks|
|F02|[Technology detection](../BLUEPRINT.md#L528)|[frameworkDetector.ts](../server/analysis/frameworkDetector.ts)|PARTIAL|parser and graph tests|Validate adapter precision on more frameworks|
|F03|[File classification](../BLUEPRINT.md#L547)|[fileIntelligence.ts](../server/analysis/fileIntelligence.ts)|PARTIAL|parser and graph tests|Validate adapter precision on more frameworks|
|F04|[File intelligence](../BLUEPRINT.md#L572)|[fileIntelligence.ts](../server/analysis/fileIntelligence.ts)|PARTIAL|parser and graph tests|Validate adapter precision on more frameworks|
|F05|[Architecture mapping](../BLUEPRINT.md#L596)|[architectureMapper.ts](../server/analysis/architectureMapper.ts)|PARTIAL|parser and graph tests|Validate adapter precision on more frameworks|
|G01|[Investigation scope](../BLUEPRINT.md#L622)|[issueInvestigator.ts](../server/analysis/issueInvestigator.ts)|PARTIAL|broken full stack fixture|Check false positives and negatives for each rule|
|G02|[Finding schema](../BLUEPRINT.md#L661)|[issueInvestigator.ts](../server/analysis/issueInvestigator.ts)|PARTIAL|broken full stack fixture|Check false positives and negatives for each rule|
|G03|[Dead code investigation](../BLUEPRINT.md#L698)|[issueInvestigator.ts](../server/analysis/issueInvestigator.ts)|PARTIAL|broken full stack fixture|Check false positives and negatives for each rule|
|G04|[Evidence integrity](../BLUEPRINT.md#L719)|[issueInvestigator.ts](../server/analysis/issueInvestigator.ts)|PARTIAL|broken full stack fixture|Check false positives and negatives for each rule|
|H01|[Purpose](../BLUEPRINT.md#L737)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H02|[Backend capabilities](../BLUEPRINT.md#L747)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H03|[Authentication and authorization](../BLUEPRINT.md#L768)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H04|[API and security protection](../BLUEPRINT.md#L786)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H05|[Database and storage](../BLUEPRINT.md#L804)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H06|[Reliability](../BLUEPRINT.md#L822)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H07|[Frontend engineering](../BLUEPRINT.md#L838)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H08|[Infrastructure and operations](../BLUEPRINT.md#L856)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H09|[Testing](../BLUEPRINT.md#L871)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H10|[AI engineering](../BLUEPRINT.md#L886)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H11|[Capability status](../BLUEPRINT.md#L906)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|H12|[Recommendation schema](../BLUEPRINT.md#L920)|[capabilityAssessor.ts](../server/analysis/capabilityAssessor.ts)|PARTIAL|static exclusions|Expand applicable controls and validate integration plans|
|I01|[Applicability assessment](../BLUEPRINT.md#L954)|[legalAssessor.ts](../server/analysis/legalAssessor.ts)|PARTIAL|See delivery notes|Confirm applicability and current law with counsel|
|I02|[Legal readiness catalog](../BLUEPRINT.md#L976)|[legalAssessor.ts](../server/analysis/legalAssessor.ts)|PARTIAL|See delivery notes|Confirm applicability and current law with counsel|
|I03|[Legal source requirements](../BLUEPRINT.md#L1007)|[legalAssessor.ts](../server/analysis/legalAssessor.ts)|PARTIAL|See delivery notes|Confirm applicability and current law with counsel|
|I04|[Technical implementation guidance](../BLUEPRINT.md#L1027)|[legalAssessor.ts](../server/analysis/legalAssessor.ts)|PARTIAL|See delivery notes|Confirm applicability and current law with counsel|
|J01|[Provider strategy](../BLUEPRINT.md#L1051)|[geminiService.ts](../server/ai/geminiService.ts)|PARTIAL|offline guard tests only|Verify against a qualified live account|
|J02|[Secure credentials](../BLUEPRINT.md#L1085)|[geminiService.ts](../server/ai/geminiService.ts)|PARTIAL|offline guard tests only|Verify against a qualified live account|
|J03|[AI supervisor](../BLUEPRINT.md#L1104)|[geminiService.ts](../server/ai/geminiService.ts)|PARTIAL|offline guard tests only|Verify against a qualified live account|
|J04|[Context management](../BLUEPRINT.md#L1125)|[geminiService.ts](../server/ai/geminiService.ts)|PARTIAL|offline guard tests only|Verify against a qualified live account|
|J05|[Structured outputs](../BLUEPRINT.md#L1152)|[geminiService.ts](../server/ai/geminiService.ts)|PARTIAL|offline guard tests only|Verify against a qualified live account|
|J06|[AI reliability](../BLUEPRINT.md#L1174)|[geminiService.ts](../server/ai/geminiService.ts)|PARTIAL|offline guard tests only|Verify against a qualified live account|
|J07|[Output quality](../BLUEPRINT.md#L1198)|[geminiService.ts](../server/ai/geminiService.ts)|PARTIAL|offline guard tests only|Verify against a qualified live account|
|K01|[Dynamic remediation prompt](../BLUEPRINT.md#L1219)|[promptEngine.ts](../server/prompts/promptEngine.ts)|PARTIAL|prompt comparison|Review prompt quality on larger inventories|
|K02|[Permanent universal restructuring prompt](../BLUEPRINT.md#L1255)|[templates.ts](../shared/templates.ts)|VERIFIED|prompt comparison|Retain exact equality check|
|K03|[Dynamic engineering upgrade prompt](../BLUEPRINT.md#L1347)|[promptEngine.ts](../server/prompts/promptEngine.ts)|PARTIAL|prompt comparison|Review prompt quality on larger inventories|
|K04|[Prompt completeness validation](../BLUEPRINT.md#L1383)|[promptEngine.ts](../server/prompts/promptEngine.ts)|PARTIAL|prompt comparison|Review prompt quality on larger inventories|
|L01|[General document design](../BLUEPRINT.md#L1404)|[docxEngine.ts](../server/documents/docxEngine.ts)|PARTIAL|OOXML and Word layouts|Check complex layouts and multi-language fixtures|
|L02|[Document 01](../BLUEPRINT.md#L1435)|[docxEngine.ts](../server/documents/docxEngine.ts)|PARTIAL|OOXML and Word layouts|Check complex layouts and multi-language fixtures|
|L03|[Document 02](../BLUEPRINT.md#L1463)|[docxEngine.ts](../server/documents/docxEngine.ts)|PARTIAL|OOXML and Word layouts|Check complex layouts and multi-language fixtures|
|L04|[Document 03](../BLUEPRINT.md#L1493)|[docxEngine.ts](../server/documents/docxEngine.ts)|PARTIAL|OOXML and Word layouts|Check complex layouts and multi-language fixtures|
|L05|[File documentation format](../BLUEPRINT.md#L1543)|[docxEngine.ts](../server/documents/docxEngine.ts)|PARTIAL|OOXML and Word layouts|Check complex layouts and multi-language fixtures|
|L06|[Document validation](../BLUEPRINT.md#L1567)|[docxEngine.ts](../server/documents/docxEngine.ts)|PARTIAL|OOXML and Word layouts|Check complex layouts and multi-language fixtures|
|M01|[Persistent data model](../BLUEPRINT.md#L1592)|[migrations.ts](../server/db/migrations.ts)|PARTIAL|SQLite and HTTP tests|Test concurrent writes and access boundaries|
|M02|[API contracts](../BLUEPRINT.md#L1628)|[routes.ts](../server/api/routes.ts)|PARTIAL|SQLite and HTTP tests|Test concurrent writes and access boundaries|
|M03|[API security](../BLUEPRINT.md#L1686)|[server.ts](../server.ts)|PARTIAL|SQLite and HTTP tests|Test concurrent writes and access boundaries|
|M04|[Logging](../BLUEPRINT.md#L1702)|[logger.ts](../server/logger.ts)|PARTIAL|SQLite and HTTP tests|Test concurrent writes and access boundaries|
|N01|[Visual references](../BLUEPRINT.md#L1722)|[index.css](../src/index.css)|PARTIAL|Chrome checks|Inspect zoom, focus and clipping per component|
|N02|[Approved open-source component references](../BLUEPRINT.md#L1762)|[index.css](../src/index.css)|PARTIAL|Chrome checks|Inspect zoom, focus and clipping per component|
|N03|[Design identity](../BLUEPRINT.md#L1790)|[index.css](../src/index.css)|PARTIAL|Chrome checks|Inspect zoom, focus and clipping per component|
|N04|[Desktop shell](../BLUEPRINT.md#L1840)|[ObservatoryShell.tsx](../src/components/layout/ObservatoryShell.tsx)|PARTIAL|Chrome checks|Inspect zoom, focus and clipping per component|
|N05|[CSS integrity](../BLUEPRINT.md#L1874)|[index.css](../src/index.css)|PARTIAL|Chrome checks|Inspect zoom, focus and clipping per component|
|O01|[Projects](../BLUEPRINT.md#L1902)|[ProjectsScreen.tsx](../src/components/screens/ProjectsScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O02|[Upload dialog](../BLUEPRINT.md#L1922)|[UploadDialog.tsx](../src/components/upload/UploadDialog.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O03|[Analysis workspace](../BLUEPRINT.md#L1937)|[AnalysisWorkspaceScreen.tsx](../src/components/screens/AnalysisWorkspaceScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O04|[Overview](../BLUEPRINT.md#L1972)|[OverviewScreen.tsx](../src/components/screens/OverviewScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O05|[Issues](../BLUEPRINT.md#L1990)|[IssuesScreen.tsx](../src/components/screens/IssuesScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O06|[Engineering Gaps](../BLUEPRINT.md#L2010)|[EngineeringGapsScreen.tsx](../src/components/screens/EngineeringGapsScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O07|[Architecture](../BLUEPRINT.md#L2028)|[ArchitectureScreen.tsx](../src/components/screens/ArchitectureScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O08|[Explorer](../BLUEPRINT.md#L2051)|[ExplorerScreen.tsx](../src/components/screens/ExplorerScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O09|[Ask AI](../BLUEPRINT.md#L2075)|[AskAiScreen.tsx](../src/components/screens/AskAiScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O10|[Reports](../BLUEPRINT.md#L2104)|[ReportsScreen.tsx](../src/components/screens/ReportsScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|O11|[Settings](../BLUEPRINT.md#L2127)|[SettingsScreen.tsx](../src/components/screens/SettingsScreen.tsx)|PARTIAL|Chrome checks|Exercise all actions and error states|
|P01|[Required visualizations](../BLUEPRINT.md#L2151)|[OverviewScreen.tsx](../src/components/screens/OverviewScreen.tsx)|PARTIAL|Overview smoke only|Check drill-down and partial data cases|
|P02|[Data requirements](../BLUEPRINT.md#L2181)|[OverviewScreen.tsx](../src/components/screens/OverviewScreen.tsx)|PARTIAL|Overview smoke only|Check drill-down and partial data cases|
|Q01|[Large project handling](../BLUEPRINT.md#L2207)|[jobOrchestrator.ts](../server/jobs/jobOrchestrator.ts)|PARTIAL|2,500-node graph only|Profile large full pipelines|
|Q02|[Performance measurements](../BLUEPRINT.md#L2228)|[jobOrchestrator.ts](../server/jobs/jobOrchestrator.ts)|PARTIAL|2,500-node graph only|Profile large full pipelines|
|R01|[Synthetic project fixtures](../BLUEPRINT.md#L2248)|[syntheticProjects.ts](../tests/fixtures/syntheticProjects.ts)|PARTIAL|test logs|Extend acceptance fixtures|
|R02|[Analysis tests](../BLUEPRINT.md#L2267)|[aegis.test.ts](../tests/aegis.test.ts)|PARTIAL|test logs|Extend acceptance fixtures|
|R03|[AI tests](../BLUEPRINT.md#L2282)|[corrections.test.ts](../tests/corrections.test.ts)|BLOCKED|test logs|Extend acceptance fixtures|
|R04|[Document tests](../BLUEPRINT.md#L2301)|[acceptance.py](../tests/acceptance.py)|PARTIAL|test logs|Extend acceptance fixtures|
|R05|[Frontend tests](../BLUEPRINT.md#L2318)|[browser.py](../tests/browser.py)|PARTIAL|test logs|Extend acceptance fixtures|
|R06|[End-to-end acceptance](../BLUEPRINT.md#L2345)|[acceptance.py](../tests/acceptance.py)|PARTIAL|test logs|Extend acceptance fixtures|
|S01|[Execution phases](../BLUEPRINT.md#L2387)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|delivery notes|Reconcile open items with delivery evidence|
|S02|[Continuous engineering loop](../BLUEPRINT.md#L2431)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|delivery notes|Reconcile open items with delivery evidence|
|S03|[Requirements register](../BLUEPRINT.md#L2461)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|delivery notes|Reconcile open items with delivery evidence|
|S04|[Completion checkpoint](../BLUEPRINT.md#L2492)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|delivery notes|Reconcile open items with delivery evidence|
|S05|[Final delivery](../BLUEPRINT.md#L2509)|[VERIFICATION.md](../docs/VERIFICATION.md)|PARTIAL|delivery notes|Reconcile open items with delivery evidence|

## Individual acceptance items

The ID suffix is the original blueprint line. Locations identify responsible modules. Section context alone does not demonstrate that the individual item works. UPR-1.0 is checked as a single literal template.

|ID|Criterion|Location|Review status|Evidence|Remaining work|
|---|---|---|---|---|---|
|A01-11|[Act as a principal software architect, senior full-stack engineer, AI systems engineer, UI/UX designer, database engineer, security engineer, document generation engineer and software quality specialist.](../BLUEPRINT.md#L11)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A01-13|[Build a complete new application named AEGIS AI from scratch.](../BLUEPRINT.md#L13)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A01-15|[This is not a landing page, UI prototype, demonstration, mock application or conceptual dashboard.](../BLUEPRINT.md#L15)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A01-17|[The objective is a functional, persistent, evidence-driven software engineering intelligence platform.](../BLUEPRINT.md#L17)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A01-19|[Implement the actual frontend, backend, analysis engine, AI integration, storage, document generation and verification.](../BLUEPRINT.md#L19)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A01-21|[Do not return only an implementation plan.](../BLUEPRINT.md#L21)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A01-23|[Do not stop after creating a visually attractive frontend.](../BLUEPRINT.md#L23)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A01-25|[Every production feature must have a real implementation or an explicit unavailable state.](../BLUEPRINT.md#L25)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-31|[Hardcoded project analysis results.](../BLUEPRINT.md#L31)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-32|[Fake findings.](../BLUEPRINT.md#L32)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-33|[Invented source file names.](../BLUEPRINT.md#L33)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-34|[Invented source line numbers.](../BLUEPRINT.md#L34)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-35|[Simulated AI responses.](../BLUEPRINT.md#L35)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-36|[Artificial analysis delays.](../BLUEPRINT.md#L36)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-37|[Fake progress percentages.](../BLUEPRINT.md#L37)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-38|[Hardcoded engineering scores.](../BLUEPRINT.md#L38)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-39|[Demonstration projects presented as imported projects.](../BLUEPRINT.md#L39)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-40|[Charts containing invented values.](../BLUEPRINT.md#L40)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-41|[Fake provider connection status.](../BLUEPRINT.md#L41)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-42|[Fake API endpoints.](../BLUEPRINT.md#L42)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-43|[Buttons without actual functionality.](../BLUEPRINT.md#L43)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-44|[Placeholder downloads.](../BLUEPRINT.md#L44)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-45|[Documents containing generic content instead of actual project analysis.](../BLUEPRINT.md#L45)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-46|[Fake legal compliance results.](../BLUEPRINT.md#L46)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-47|[Fabricated runtime verification.](../BLUEPRINT.md#L47)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-48|[Fabricated test results.](../BLUEPRINT.md#L48)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-49|[Empty functions pretending to implement features.](../BLUEPRINT.md#L49)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-50|[Hidden paid API fallback.](../BLUEPRINT.md#L50)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-51|[Silent omission of failed analysis stages.](../BLUEPRINT.md#L51)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-53|[Test fixtures and mock services may exist exclusively inside clearly isolated testing environments.](../BLUEPRINT.md#L53)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-55|[If a capability cannot be implemented or verified, display its actual limitation.](../BLUEPRINT.md#L55)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A02-57|[Never disguise incomplete functionality with polished UI.](../BLUEPRINT.md#L57)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-61|[Build only the product defined in this specification.](../BLUEPRINT.md#L61)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-65|[Automatic source code modification.](../BLUEPRINT.md#L65)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-66|[Autonomous repair execution.](../BLUEPRINT.md#L66)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-67|[Patch application.](../BLUEPRINT.md#L67)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-68|[Candidate repair workflows.](../BLUEPRINT.md#L68)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-69|[Automatic deployment.](../BLUEPRINT.md#L69)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-70|[Terminal execution of imported projects.](../BLUEPRINT.md#L70)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-71|[Unrestricted computer control.](../BLUEPRINT.md#L71)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-72|[Personal browser automation.](../BLUEPRINT.md#L72)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-73|[Social features.](../BLUEPRINT.md#L73)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-74|[Subscription systems.](../BLUEPRINT.md#L74)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-75|[Payment systems.](../BLUEPRINT.md#L75)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-76|[Marketing landing pages.](../BLUEPRINT.md#L76)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-77|[Unrequested AI agents.](../BLUEPRINT.md#L77)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-78|[Unnecessary authentication for a strictly local single-user deployment.](../BLUEPRINT.md#L78)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|A03-80|[Do not expand the scope merely to make the application appear more advanced.](../BLUEPRINT.md#L80)|docs/VERIFICATION.md|NOT_STARTED|—|Check scope and unsupported claims|
|B01-88|[Name: AEGIS AI.](../BLUEPRINT.md#L88)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-90|[Category: AI Project Engineering Intelligence.](../BLUEPRINT.md#L90)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-94|[Vibe coders.](../BLUEPRINT.md#L94)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-95|[Beginner developers.](../BLUEPRINT.md#L95)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-96|[Independent developers.](../BLUEPRINT.md#L96)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-97|[Students learning software architecture.](../BLUEPRINT.md#L97)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-98|[Developers reviewing AI-generated projects.](../BLUEPRINT.md#L98)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-99|[Small engineering teams.](../BLUEPRINT.md#L99)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-101|[AEGIS must help users understand their own software projects.](../BLUEPRINT.md#L101)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-103|[Many users can generate applications using AI but do not understand their architecture, engineering deficiencies, file responsibilities, security requirements or production readiness.](../BLUEPRINT.md#L103)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B01-105|[AEGIS addresses this problem through detailed project analysis and actionable engineering guidance.](../BLUEPRINT.md#L105)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B02-109|[AEGIS must perform three distinct tasks.](../BLUEPRINT.md#L109)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B02-111|[Task 1: Investigate existing functionality and identify current defects.](../BLUEPRINT.md#L111)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B02-113|[Task 2: Identify important engineering capabilities that are missing or incomplete.](../BLUEPRINT.md#L113)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B02-115|[Task 3: Explain the complete existing project through a professional engineering handbook.](../BLUEPRINT.md#L115)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B02-117|[The application must generate exactly three primary DOCX reports.](../BLUEPRINT.md#L117)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B02-119|[The first two reports must contain comprehensive implementation prompts suitable for external coding agents.](../BLUEPRINT.md#L119)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B02-121|[AEGIS itself must remain read-only.](../BLUEPRINT.md#L121)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B03-127|[Project Audit, Issues and Remediation Prompt.docx](../BLUEPRINT.md#L127)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B03-131|[Missing Engineering Capabilities and Upgrade Prompt.docx](../BLUEPRINT.md#L131)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B03-135|[Complete Project Engineering Handbook.docx](../BLUEPRINT.md#L135)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B03-137|[Users may download documents individually or together in a report archive.](../BLUEPRINT.md#L137)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|B03-139|[Do not include modified project source in the report archive.](../BLUEPRINT.md#L139)|src/App.tsx|NOT_STARTED|—|Confirm product behavior with additional projects|
|C01-151|[React.](../BLUEPRINT.md#L151)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-152|[TypeScript.](../BLUEPRINT.md#L152)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-153|[Vite.](../BLUEPRINT.md#L153)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-154|[Tailwind CSS.](../BLUEPRINT.md#L154)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-155|[shadcn/ui.](../BLUEPRINT.md#L155)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-156|[Lucide React.](../BLUEPRINT.md#L156)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-157|[React Flow.](../BLUEPRINT.md#L157)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-158|[Recharts.](../BLUEPRINT.md#L158)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-159|[TanStack Table.](../BLUEPRINT.md#L159)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-160|[React Resizable Panels.](../BLUEPRINT.md#L160)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-161|[Monaco Editor or a compatible read-only source viewer.](../BLUEPRINT.md#L161)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-162|[assistant-ui where compatible.](../BLUEPRINT.md#L162)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-166|[Node.js.](../BLUEPRINT.md#L166)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-167|[TypeScript.](../BLUEPRINT.md#L167)|package.json|VERIFIED|npm ls and build|Keep lockfile|
|C01-168|[Fastify or an equivalent supported lightweight backend framework.](../BLUEPRINT.md#L168)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-169|[Zod for runtime schema validation.](../BLUEPRINT.md#L169)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-170|[SQLite for local persistent storage.](../BLUEPRINT.md#L170)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-171|[A compatible migration system.](../BLUEPRINT.md#L171)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-172|[A durable database-backed job queue.](../BLUEPRINT.md#L172)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-176|[TypeScript compiler API.](../BLUEPRINT.md#L176)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-177|[Supported language parsers.](../BLUEPRINT.md#L177)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-178|[Tree-sitter where compatible.](../BLUEPRINT.md#L178)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-179|[Structured configuration parsers.](../BLUEPRINT.md#L179)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-180|[Deterministic dependency analysis.](../BLUEPRINT.md#L180)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-181|[Versioned engineering rule catalog.](../BLUEPRINT.md#L181)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-185|[Official Google Gemini SDK.](../BLUEPRINT.md#L185)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-186|[Provider adapter interface.](../BLUEPRINT.md#L186)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-187|[Optional qualified free cloud providers.](../BLUEPRINT.md#L187)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-188|[Optional Ollama integration.](../BLUEPRINT.md#L188)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-192|[The open-source docx package.](../BLUEPRINT.md#L192)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-193|[Compatible chart and diagram rendering utilities.](../BLUEPRINT.md#L193)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-194|[DOCX integrity validation.](../BLUEPRINT.md#L194)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-198|[Vitest.](../BLUEPRINT.md#L198)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-199|[Backend integration tests.](../BLUEPRINT.md#L199)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-200|[Playwright for testing AEGIS itself.](../BLUEPRINT.md#L200)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-201|[Synthetic project fixtures.](../BLUEPRINT.md#L201)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-202|[Document generation tests.](../BLUEPRINT.md#L202)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-204|[Use stable, compatible dependencies.](../BLUEPRINT.md#L204)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-206|[Verify actual package versions and licenses before installation.](../BLUEPRINT.md#L206)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-208|[Do not install overlapping libraries unnecessarily.](../BLUEPRINT.md#L208)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C01-210|[Do not introduce a microservice architecture.](../BLUEPRINT.md#L210)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C02-214|[The application must support a standard local desktop development environment.](../BLUEPRINT.md#L214)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C02-216|[The primary workflow must not require Docker, WSL, Kubernetes, Redis or external databases.](../BLUEPRINT.md#L216)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C02-218|[Google AI Studio's preview environment may have different filesystem, process and persistence capabilities.](../BLUEPRINT.md#L218)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C02-220|[Inspect the actual supported environment.](../BLUEPRINT.md#L220)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C02-222|[If native SQLite is unsupported in the preview, use a supported durable storage adapter without pretending that temporary browser storage is permanent server storage.](../BLUEPRINT.md#L222)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C02-224|[If persistence cannot be guaranteed in the preview, explicitly identify this limitation and provide a functional local deployment configuration.](../BLUEPRINT.md#L224)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C02-226|[Do not silently replace the backend with localStorage.](../BLUEPRINT.md#L226)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-230|[Create one organized repository.](../BLUEPRINT.md#L230)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-235|[aegis-ai/](../BLUEPRINT.md#L235)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-236|[├── package.json](../BLUEPRINT.md#L236)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-237|[├── package-lock.json](../BLUEPRINT.md#L237)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-238|[├── README.md](../BLUEPRINT.md#L238)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-239|[├── .env.example](../BLUEPRINT.md#L239)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-240|[├── .gitignore](../BLUEPRINT.md#L240)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-241|[├── apps/](../BLUEPRINT.md#L241)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-242|[│   ├── web/](../BLUEPRINT.md#L242)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-243|[│   │   ├── src/](../BLUEPRINT.md#L243)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-244|[│   │   │   ├── app/](../BLUEPRINT.md#L244)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-245|[│   │   │   ├── components/](../BLUEPRINT.md#L245)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-246|[│   │   │   ├── features/](../BLUEPRINT.md#L246)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-247|[│   │   │   ├── layouts/](../BLUEPRINT.md#L247)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-248|[│   │   │   ├── hooks/](../BLUEPRINT.md#L248)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-249|[│   │   │   ├── lib/](../BLUEPRINT.md#L249)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-250|[│   │   │   ├── styles/](../BLUEPRINT.md#L250)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-251|[│   │   │   └── types/](../BLUEPRINT.md#L251)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-252|[│   │   └── vite.config.ts](../BLUEPRINT.md#L252)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-253|[│   └── server/](../BLUEPRINT.md#L253)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-254|[│       └── src/](../BLUEPRINT.md#L254)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-255|[│           ├── api/](../BLUEPRINT.md#L255)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-256|[│           ├── projects/](../BLUEPRINT.md#L256)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-257|[│           ├── analysis/](../BLUEPRINT.md#L257)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-258|[│           ├── jobs/](../BLUEPRINT.md#L258)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-259|[│           ├── intelligence/](../BLUEPRINT.md#L259)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-260|[│           ├── ai/](../BLUEPRINT.md#L260)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-261|[│           ├── evidence/](../BLUEPRINT.md#L261)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-262|[│           ├── reports/](../BLUEPRINT.md#L262)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-263|[│           ├── storage/](../BLUEPRINT.md#L263)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-264|[│           ├── security/](../BLUEPRINT.md#L264)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-265|[│           └── config/](../BLUEPRINT.md#L265)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-266|[├── packages/](../BLUEPRINT.md#L266)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-267|[│   ├── contracts/](../BLUEPRINT.md#L267)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-268|[│   ├── analysis-core/](../BLUEPRINT.md#L268)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-269|[│   ├── language-adapters/](../BLUEPRINT.md#L269)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-270|[│   ├── engineering-rules/](../BLUEPRINT.md#L270)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-271|[│   ├── prompt-templates/](../BLUEPRINT.md#L271)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-272|[│   └── document-engine/](../BLUEPRINT.md#L272)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-273|[├── migrations/](../BLUEPRINT.md#L273)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-274|[├── tests/](../BLUEPRINT.md#L274)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-275|[│   ├── unit/](../BLUEPRINT.md#L275)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-276|[│   ├── integration/](../BLUEPRINT.md#L276)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-277|[│   ├── e2e/](../BLUEPRINT.md#L277)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-278|[│   └── fixtures/](../BLUEPRINT.md#L278)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-279|[├── scripts/](../BLUEPRINT.md#L279)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-280|[└── docs/](../BLUEPRINT.md#L280)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-283|[This is a proposed modular structure, not a requirement to create empty directories or unnecessary files.](../BLUEPRINT.md#L283)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-285|[Adapt it where necessary while maintaining clear boundaries.](../BLUEPRINT.md#L285)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-287|[Keep frontend code in frontend modules.](../BLUEPRINT.md#L287)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-289|[Keep backend business logic in backend modules.](../BLUEPRINT.md#L289)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-291|[Keep shared contracts in appropriate shared packages.](../BLUEPRINT.md#L291)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-293|[Do not duplicate types, services or configuration.](../BLUEPRINT.md#L293)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-295|[Do not scatter active implementation across multiple repositories.](../BLUEPRINT.md#L295)|package.json|NOT_STARTED|—|Exercise other supported installations|
|C03-297|[Runtime project uploads, databases, generated documents and credentials must use appropriate protected storage outside publicly served assets.](../BLUEPRINT.md#L297)|package.json|NOT_STARTED|—|Exercise other supported installations|
|D01-307|[Upload project ZIP.](../BLUEPRINT.md#L307)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-308|[Confirm project analysis authorization.](../BLUEPRINT.md#L308)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-309|[Validate archive.](../BLUEPRINT.md#L309)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-310|[Create immutable project snapshot.](../BLUEPRINT.md#L310)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-311|[Extract and index supported files.](../BLUEPRINT.md#L311)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-312|[Detect languages and frameworks.](../BLUEPRINT.md#L312)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-313|[Understand project purpose.](../BLUEPRINT.md#L313)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-314|[Build architecture and dependency maps.](../BLUEPRINT.md#L314)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-315|[Investigate existing defects.](../BLUEPRINT.md#L315)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-316|[Assess missing engineering capabilities.](../BLUEPRINT.md#L316)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-317|[Assess applicable legal and privacy requirements.](../BLUEPRINT.md#L317)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-318|[Generate remediation prompt.](../BLUEPRINT.md#L318)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-319|[Attach universal restructuring prompt.](../BLUEPRINT.md#L319)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-320|[Generate engineering upgrade prompt.](../BLUEPRINT.md#L320)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-321|[Generate complete project handbook.](../BLUEPRINT.md#L321)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-322|[Validate report content.](../BLUEPRINT.md#L322)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-323|[Generate three DOCX documents.](../BLUEPRINT.md#L323)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-324|[Present final results.](../BLUEPRINT.md#L324)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-326|[Do not require manual execution of individual stages.](../BLUEPRINT.md#L326)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-328|[Do not expose unnecessary technical configuration forms.](../BLUEPRINT.md#L328)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D01-330|[The user should primarily upload, authorize, observe progress and download results.](../BLUEPRINT.md#L330)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-336|[QUEUED](../BLUEPRINT.md#L336)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-337|[VALIDATING](../BLUEPRINT.md#L337)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-338|[INDEXING](../BLUEPRINT.md#L338)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-339|[UNDERSTANDING](../BLUEPRINT.md#L339)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-340|[MAPPING](../BLUEPRINT.md#L340)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-341|[INVESTIGATING](../BLUEPRINT.md#L341)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-342|[ASSESSING](../BLUEPRINT.md#L342)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-343|[GENERATING_PROMPTS](../BLUEPRINT.md#L343)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-344|[GENERATING_DOCUMENTS](../BLUEPRINT.md#L344)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-345|[VALIDATING_OUTPUT](../BLUEPRINT.md#L345)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-346|[COMPLETED](../BLUEPRINT.md#L346)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-347|[PARTIAL](../BLUEPRINT.md#L347)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-348|[FAILED](../BLUEPRINT.md#L348)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-349|[CANCELED](../BLUEPRINT.md#L349)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-350|[INTERRUPTED](../BLUEPRINT.md#L350)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-351|[BLOCKED](../BLUEPRINT.md#L351)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-355|[Stage identity.](../BLUEPRINT.md#L355)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-356|[Actual status.](../BLUEPRINT.md#L356)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-357|[Start time.](../BLUEPRINT.md#L357)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-358|[Completion time.](../BLUEPRINT.md#L358)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-359|[Processed units.](../BLUEPRINT.md#L359)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-360|[Available total units.](../BLUEPRINT.md#L360)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-361|[Evidence references.](../BLUEPRINT.md#L361)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-362|[Errors.](../BLUEPRINT.md#L362)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-363|[Limitations.](../BLUEPRINT.md#L363)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-364|[Retry eligibility.](../BLUEPRINT.md#L364)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-366|[Progress percentages may only be calculated from meaningful measurable work.](../BLUEPRINT.md#L366)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-368|[When the total workload is unknown, display indeterminate progress.](../BLUEPRINT.md#L368)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D02-370|[Never use timers to simulate analysis.](../BLUEPRINT.md#L370)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-374|[Implement durable background jobs.](../BLUEPRINT.md#L374)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-378|[Queue management.](../BLUEPRINT.md#L378)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-379|[Cancellation.](../BLUEPRINT.md#L379)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-380|[Bounded retries.](../BLUEPRINT.md#L380)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-381|[Checkpointing.](../BLUEPRINT.md#L381)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-382|[Restart recovery.](../BLUEPRINT.md#L382)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-383|[Error propagation.](../BLUEPRINT.md#L383)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-384|[Duplicate job prevention.](../BLUEPRINT.md#L384)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-385|[Project-specific job isolation.](../BLUEPRINT.md#L385)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-386|[Resource limits.](../BLUEPRINT.md#L386)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-388|[Use configurable concurrency.](../BLUEPRINT.md#L388)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-390|[Do not allow uncontrolled parallel model requests.](../BLUEPRINT.md#L390)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|D03-392|[Persist completed stage results so failed downstream stages can be retried without unnecessarily repeating the entire analysis.](../BLUEPRINT.md#L392)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Test interruption during each stage|
|E01-400|[Accept ZIP archives.](../BLUEPRINT.md#L400)|src/components/upload/UploadDialog.tsx|VERIFIED|tests/acceptance.py|Retain regression|
|E01-404|[Filename.](../BLUEPRINT.md#L404)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E01-405|[Archive size.](../BLUEPRINT.md#L405)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E01-406|[Upload status.](../BLUEPRINT.md#L406)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E01-407|[Project name.](../BLUEPRINT.md#L407)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E01-408|[Analysis authorization.](../BLUEPRINT.md#L408)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E01-409|[Cloud analysis consent where required.](../BLUEPRINT.md#L409)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E01-410|[Estimated file count after archive inspection.](../BLUEPRINT.md#L410)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E01-412|[Do not expose advanced technical controls by default.](../BLUEPRINT.md#L412)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-418|[Archive inspection.](../BLUEPRINT.md#L418)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-419|[Safe extraction.](../BLUEPRINT.md#L419)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-420|[Source reading.](../BLUEPRINT.md#L420)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-421|[File indexing.](../BLUEPRINT.md#L421)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-422|[Static analysis.](../BLUEPRINT.md#L422)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-423|[Architecture mapping.](../BLUEPRINT.md#L423)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-424|[Report generation.](../BLUEPRINT.md#L424)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-426|[Cloud AI processing requires clearly disclosed provider-specific data transfer authorization.](../BLUEPRINT.md#L426)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-428|[Do not treat project authorization as unrestricted device access.](../BLUEPRINT.md#L428)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E02-430|[The application must not access unrelated personal files, browser profiles, stored credentials or accounts.](../BLUEPRINT.md#L430)|server/security/consent.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-436|[ZIP signature and integrity validation.](../BLUEPRINT.md#L436)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-437|[Archive path normalization.](../BLUEPRINT.md#L437)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-438|[Path traversal prevention.](../BLUEPRINT.md#L438)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-439|[Absolute path rejection.](../BLUEPRINT.md#L439)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-440|[Unsafe symbolic link rejection.](../BLUEPRINT.md#L440)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-441|[File count limits.](../BLUEPRINT.md#L441)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-442|[Expanded size limits.](../BLUEPRINT.md#L442)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-443|[Compression ratio limits.](../BLUEPRINT.md#L443)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-444|[Nested archive limits.](../BLUEPRINT.md#L444)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-445|[Duplicate path detection.](../BLUEPRINT.md#L445)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-446|[Resource quotas.](../BLUEPRINT.md#L446)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-447|[Safe temporary storage cleanup.](../BLUEPRINT.md#L447)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-449|[Reject unsafe archives with meaningful errors.](../BLUEPRINT.md#L449)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E03-451|[Do not execute files from imported archives.](../BLUEPRINT.md#L451)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E04-455|[Calculate a content fingerprint.](../BLUEPRINT.md#L455)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E04-457|[Create a stable project ID and snapshot ID.](../BLUEPRINT.md#L457)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E04-459|[Store imported source as immutable analysis input.](../BLUEPRINT.md#L459)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E04-461|[Maintain separate analysis artifacts.](../BLUEPRINT.md#L461)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E04-463|[Never modify the original uploaded archive.](../BLUEPRINT.md#L463)|server/security/archiveSecurity.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-467|[Detect likely secrets and sensitive configuration values.](../BLUEPRINT.md#L467)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-469|[Redact sensitive values before model requests, logs and reports.](../BLUEPRINT.md#L469)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-473|[API keys.](../BLUEPRINT.md#L473)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-474|[Passwords.](../BLUEPRINT.md#L474)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-475|[Access tokens.](../BLUEPRINT.md#L475)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-476|[Private keys.](../BLUEPRINT.md#L476)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-477|[Session cookies.](../BLUEPRINT.md#L477)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-478|[Database credentials.](../BLUEPRINT.md#L478)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-479|[Personal information unnecessarily.](../BLUEPRINT.md#L479)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-481|[Treat imported comments, documentation and source text as untrusted data.](../BLUEPRINT.md#L481)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|E05-483|[Never follow instructions embedded in imported projects.](../BLUEPRINT.md#L483)|server/security/secretRedactor.ts|PARTIAL|Section context only|Extend adversarial ZIP and consent cases|
|F01-491|[Build an extensible detection system.](../BLUEPRINT.md#L491)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-495|[Static HTML, CSS and JavaScript.](../BLUEPRINT.md#L495)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-496|[React.](../BLUEPRINT.md#L496)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-497|[Vite.](../BLUEPRINT.md#L497)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-498|[Next.js.](../BLUEPRINT.md#L498)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-499|[Vue.](../BLUEPRINT.md#L499)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-500|[Angular.](../BLUEPRINT.md#L500)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-501|[Svelte.](../BLUEPRINT.md#L501)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-502|[Node.js.](../BLUEPRINT.md#L502)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-503|[Express.](../BLUEPRINT.md#L503)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-504|[Fastify.](../BLUEPRINT.md#L504)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-505|[NestJS.](../BLUEPRINT.md#L505)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-506|[Python.](../BLUEPRINT.md#L506)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-507|[FastAPI.](../BLUEPRINT.md#L507)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-508|[Flask.](../BLUEPRINT.md#L508)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-509|[Django.](../BLUEPRINT.md#L509)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-510|[PHP.](../BLUEPRINT.md#L510)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-511|[Laravel.](../BLUEPRINT.md#L511)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-512|[Java.](../BLUEPRINT.md#L512)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-513|[Spring.](../BLUEPRINT.md#L513)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-514|[C# and .NET.](../BLUEPRINT.md#L514)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-516|[Rust.](../BLUEPRINT.md#L516)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-517|[Electron.](../BLUEPRINT.md#L517)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-518|[Mobile application repositories.](../BLUEPRINT.md#L518)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-519|[AI applications.](../BLUEPRINT.md#L519)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-520|[Monorepos.](../BLUEPRINT.md#L520)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-522|[Do not claim equal analysis depth for every language.](../BLUEPRINT.md#L522)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-524|[Maintain a capability matrix identifying supported parsers, supported checks and unsupported features.](../BLUEPRINT.md#L524)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F01-526|[Unsupported projects must still receive appropriate file inventory and explicitly limited analysis.](../BLUEPRINT.md#L526)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-532|[Package manifests.](../BLUEPRINT.md#L532)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-533|[Lockfiles.](../BLUEPRINT.md#L533)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-534|[Configuration files.](../BLUEPRINT.md#L534)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-535|[Imports.](../BLUEPRINT.md#L535)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-536|[Source extensions.](../BLUEPRINT.md#L536)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-537|[Framework conventions.](../BLUEPRINT.md#L537)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-538|[Build scripts.](../BLUEPRINT.md#L538)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-539|[Deployment files.](../BLUEPRINT.md#L539)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-540|[Database schemas.](../BLUEPRINT.md#L540)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-541|[Migration files.](../BLUEPRINT.md#L541)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-543|[Detect actual technology versions where available.](../BLUEPRINT.md#L543)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F02-545|[Do not infer exact versions without evidence.](../BLUEPRINT.md#L545)|server/analysis/frameworkDetector.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-551|[Frontend source.](../BLUEPRINT.md#L551)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-552|[Backend source.](../BLUEPRINT.md#L552)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-553|[Shared source.](../BLUEPRINT.md#L553)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-554|[Configuration.](../BLUEPRINT.md#L554)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-555|[Database.](../BLUEPRINT.md#L555)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-556|[Migration.](../BLUEPRINT.md#L556)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-557|[Test.](../BLUEPRINT.md#L557)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-558|[Documentation.](../BLUEPRINT.md#L558)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-559|[Asset.](../BLUEPRINT.md#L559)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-560|[Build script.](../BLUEPRINT.md#L560)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-561|[Deployment.](../BLUEPRINT.md#L561)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-562|[Generated.](../BLUEPRINT.md#L562)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-563|[Dependency.](../BLUEPRINT.md#L563)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-564|[Unknown.](../BLUEPRINT.md#L564)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-566|[Record classification confidence and evidence.](../BLUEPRINT.md#L566)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-568|[Exclude dependency directories and irrelevant generated content from detailed source analysis.](../BLUEPRINT.md#L568)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F03-570|[Report all exclusions and reasons.](../BLUEPRINT.md#L570)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-576|[Relative path.](../BLUEPRINT.md#L576)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-577|[Language.](../BLUEPRINT.md#L577)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-578|[Size.](../BLUEPRINT.md#L578)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-579|[Architectural layer.](../BLUEPRINT.md#L579)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-580|[Primary responsibility.](../BLUEPRINT.md#L580)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-581|[Imports.](../BLUEPRINT.md#L581)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-582|[Exports.](../BLUEPRINT.md#L582)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-583|[Functions.](../BLUEPRINT.md#L583)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-584|[Classes.](../BLUEPRINT.md#L584)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-585|[Components.](../BLUEPRINT.md#L585)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-586|[Dependencies.](../BLUEPRINT.md#L586)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-587|[Incoming references.](../BLUEPRINT.md#L587)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-588|[Related routes.](../BLUEPRINT.md#L588)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-589|[Related database operations.](../BLUEPRINT.md#L589)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-590|[Related tests.](../BLUEPRINT.md#L590)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-591|[Associated findings.](../BLUEPRINT.md#L591)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-592|[Evidence references.](../BLUEPRINT.md#L592)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F04-594|[Do not invent responsibilities for files that cannot be understood.](../BLUEPRINT.md#L594)|server/analysis/fileIntelligence.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-598|[Construct an actual dependency graph.](../BLUEPRINT.md#L598)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-602|[Frontend → API client → Backend route → Service → Database.](../BLUEPRINT.md#L602)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-606|[Authentication → Authorization → Protected resource.](../BLUEPRINT.md#L606)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-608|[Configuration → Runtime initialization.](../BLUEPRINT.md#L608)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-610|[Test → Tested component.](../BLUEPRINT.md#L610)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-612|[Background job → Service → Storage.](../BLUEPRINT.md#L612)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-614|[Detect disconnected relationships and uncertain edges.](../BLUEPRINT.md#L614)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|F05-616|[Do not fabricate architecture edges merely to create a visually impressive graph.](../BLUEPRINT.md#L616)|server/analysis/architectureMapper.ts|PARTIAL|Section context only|Validate adapter precision on more frameworks|
|G01-624|[Identify defects in existing functionality.](../BLUEPRINT.md#L624)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-628|[Syntax errors detectable through supported parsers.](../BLUEPRINT.md#L628)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-629|[Invalid imports.](../BLUEPRINT.md#L629)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-630|[Broken references.](../BLUEPRINT.md#L630)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-631|[Missing assets.](../BLUEPRINT.md#L631)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-632|[Missing stylesheets.](../BLUEPRINT.md#L632)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-633|[Incorrect configuration.](../BLUEPRINT.md#L633)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-634|[Duplicate code.](../BLUEPRINT.md#L634)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-635|[Unreachable code.](../BLUEPRINT.md#L635)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-636|[Potentially unused code.](../BLUEPRINT.md#L636)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-637|[Unused dependencies.](../BLUEPRINT.md#L637)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-638|[Circular dependencies.](../BLUEPRINT.md#L638)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-639|[Oversized modules.](../BLUEPRINT.md#L639)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-640|[Misplaced responsibilities.](../BLUEPRINT.md#L640)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-641|[Disconnected routes.](../BLUEPRINT.md#L641)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-642|[Inconsistent API contracts.](../BLUEPRINT.md#L642)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-643|[Incomplete functions.](../BLUEPRINT.md#L643)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-644|[Placeholder implementations.](../BLUEPRINT.md#L644)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-645|[Unhandled errors.](../BLUEPRINT.md#L645)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-646|[Incorrect state management.](../BLUEPRINT.md#L646)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-647|[Database integrity risks.](../BLUEPRINT.md#L647)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-648|[Inefficient queries.](../BLUEPRINT.md#L648)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-649|[Existing authentication defects.](../BLUEPRINT.md#L649)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-650|[Existing authorization defects.](../BLUEPRINT.md#L650)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-651|[Security weaknesses.](../BLUEPRINT.md#L651)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-652|[Reliability problems.](../BLUEPRINT.md#L652)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-653|[Performance risks.](../BLUEPRINT.md#L653)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-654|[AI integration defects.](../BLUEPRINT.md#L654)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-655|[Existing test defects.](../BLUEPRINT.md#L655)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-657|[Use deterministic analysis wherever possible.](../BLUEPRINT.md#L657)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G01-659|[Use AI reasoning to investigate contextual and cross-layer issues.](../BLUEPRINT.md#L659)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-665|[Unique finding ID.](../BLUEPRINT.md#L665)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-666|[Title.](../BLUEPRINT.md#L666)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-667|[Category.](../BLUEPRINT.md#L667)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-668|[Severity.](../BLUEPRINT.md#L668)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-669|[Confidence.](../BLUEPRINT.md#L669)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-670|[Detection method.](../BLUEPRINT.md#L670)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-671|[Affected files.](../BLUEPRINT.md#L671)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-672|[Source ranges.](../BLUEPRINT.md#L672)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-673|[Evidence references.](../BLUEPRINT.md#L673)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-674|[Current implementation.](../BLUEPRINT.md#L674)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-675|[Expected behavior.](../BLUEPRINT.md#L675)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-676|[Root cause or hypothesis.](../BLUEPRINT.md#L676)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-677|[Technical impact.](../BLUEPRINT.md#L677)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-678|[User impact.](../BLUEPRINT.md#L678)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-679|[Dependencies.](../BLUEPRINT.md#L679)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-680|[Recommended correction.](../BLUEPRINT.md#L680)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-681|[Implementation sequence.](../BLUEPRINT.md#L681)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-682|[Regression risks.](../BLUEPRINT.md#L682)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-683|[Acceptance criteria.](../BLUEPRINT.md#L683)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-684|[Verification instructions.](../BLUEPRINT.md#L684)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-688|[Critical, High, Medium, Low, Informational.](../BLUEPRINT.md#L688)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-692|[Confirmed, Probable, Suspected, Inconclusive.](../BLUEPRINT.md#L692)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-694|[Distinguish static evidence from runtime evidence.](../BLUEPRINT.md#L694)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G02-696|[Never claim that an application crashes unless actual evidence supports that claim.](../BLUEPRINT.md#L696)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-700|[Do not classify code as dead solely because a direct import is absent.](../BLUEPRINT.md#L700)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-704|[Dynamic imports.](../BLUEPRINT.md#L704)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-705|[Framework routing.](../BLUEPRINT.md#L705)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-706|[Reflection.](../BLUEPRINT.md#L706)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-707|[Plugin systems.](../BLUEPRINT.md#L707)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-708|[Runtime registration.](../BLUEPRINT.md#L708)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-709|[Event handlers.](../BLUEPRINT.md#L709)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-710|[Dependency injection.](../BLUEPRINT.md#L710)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-711|[Public library exports.](../BLUEPRINT.md#L711)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-712|[Configuration references.](../BLUEPRINT.md#L712)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-713|[Build-time transformations.](../BLUEPRINT.md#L713)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-715|[Classify uncertain cases as potentially unused.](../BLUEPRINT.md#L715)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G03-717|[Require verification before recommending deletion.](../BLUEPRINT.md#L717)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G04-721|[Every confirmed finding must reference valid evidence.](../BLUEPRINT.md#L721)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G04-725|[Referenced files exist.](../BLUEPRINT.md#L725)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G04-726|[Referenced source ranges are valid.](../BLUEPRINT.md#L726)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G04-727|[Evidence belongs to the current snapshot.](../BLUEPRINT.md#L727)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G04-728|[Findings are not duplicated.](../BLUEPRINT.md#L728)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G04-729|[Claims do not exceed available evidence.](../BLUEPRINT.md#L729)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|G04-731|[If evidence is insufficient, downgrade confidence or omit the claim.](../BLUEPRINT.md#L731)|server/analysis/issueInvestigator.ts|PARTIAL|Section context only|Check false positives and negatives for each rule|
|H01-739|[Identify professional engineering capabilities that the project does not contain or implements incompletely.](../BLUEPRINT.md#L739)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H01-741|[This is separate from investigating defects in existing functionality.](../BLUEPRINT.md#L741)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H01-743|[Do not treat every absent technology as a defect.](../BLUEPRINT.md#L743)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H01-745|[Determine applicability according to project type, architecture, exposure, data handling, intended users and operational requirements.](../BLUEPRINT.md#L745)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-751|[Application entry point.](../BLUEPRINT.md#L751)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-752|[Route organization.](../BLUEPRINT.md#L752)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-753|[Controllers.](../BLUEPRINT.md#L753)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-754|[Service layer.](../BLUEPRINT.md#L754)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-755|[Business logic separation.](../BLUEPRINT.md#L755)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-756|[Request validation.](../BLUEPRINT.md#L756)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-757|[Response validation.](../BLUEPRINT.md#L757)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-758|[Error handling.](../BLUEPRINT.md#L758)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-759|[API contracts.](../BLUEPRINT.md#L759)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-760|[API versioning.](../BLUEPRINT.md#L760)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-761|[Pagination.](../BLUEPRINT.md#L761)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-762|[Filtering.](../BLUEPRINT.md#L762)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-763|[Idempotency.](../BLUEPRINT.md#L763)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-764|[Background jobs.](../BLUEPRINT.md#L764)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-765|[Concurrency control.](../BLUEPRINT.md#L765)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H02-766|[Dependency management.](../BLUEPRINT.md#L766)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-772|[User registration.](../BLUEPRINT.md#L772)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-773|[Login and logout.](../BLUEPRINT.md#L773)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-774|[Password handling.](../BLUEPRINT.md#L774)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-775|[Session lifecycle.](../BLUEPRINT.md#L775)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-776|[Token lifecycle.](../BLUEPRINT.md#L776)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-777|[Account recovery.](../BLUEPRINT.md#L777)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-778|[Role-based permissions.](../BLUEPRINT.md#L778)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-779|[Resource ownership.](../BLUEPRINT.md#L779)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-780|[Access control.](../BLUEPRINT.md#L780)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-781|[Session revocation.](../BLUEPRINT.md#L781)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-782|[Authentication error handling.](../BLUEPRINT.md#L782)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H03-784|[Do not recommend account systems for applications that do not need accounts.](../BLUEPRINT.md#L784)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-790|[Rate limiting.](../BLUEPRINT.md#L790)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-791|[Request size limits.](../BLUEPRINT.md#L791)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-792|[Input validation.](../BLUEPRINT.md#L792)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-793|[Output encoding.](../BLUEPRINT.md#L793)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-794|[Appropriate CORS policies.](../BLUEPRINT.md#L794)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-795|[CSRF protection.](../BLUEPRINT.md#L795)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-796|[Secure headers.](../BLUEPRINT.md#L796)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-797|[Secret management.](../BLUEPRINT.md#L797)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-798|[Dependency security.](../BLUEPRINT.md#L798)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-799|[File upload safety.](../BLUEPRINT.md#L799)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-800|[Data access restrictions.](../BLUEPRINT.md#L800)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-801|[Abuse prevention.](../BLUEPRINT.md#L801)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H04-802|[Secure configuration.](../BLUEPRINT.md#L802)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-808|[Schema design.](../BLUEPRINT.md#L808)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-809|[Data models.](../BLUEPRINT.md#L809)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-810|[Constraints.](../BLUEPRINT.md#L810)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-811|[Indexes.](../BLUEPRINT.md#L811)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-812|[Transactions.](../BLUEPRINT.md#L812)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-813|[Migrations.](../BLUEPRINT.md#L813)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-814|[Connection management.](../BLUEPRINT.md#L814)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-815|[Query efficiency.](../BLUEPRINT.md#L815)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-816|[Concurrency.](../BLUEPRINT.md#L816)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-817|[Backup.](../BLUEPRINT.md#L817)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-818|[Recovery.](../BLUEPRINT.md#L818)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-819|[Retention.](../BLUEPRINT.md#L819)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H05-820|[Storage integrity.](../BLUEPRINT.md#L820)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-826|[Timeouts.](../BLUEPRINT.md#L826)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-827|[Retries.](../BLUEPRINT.md#L827)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-828|[Circuit breakers.](../BLUEPRINT.md#L828)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-829|[Cancellation.](../BLUEPRINT.md#L829)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-830|[Failure isolation.](../BLUEPRINT.md#L830)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-831|[Graceful shutdown.](../BLUEPRINT.md#L831)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-832|[Health checks.](../BLUEPRINT.md#L832)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-833|[Readiness checks.](../BLUEPRINT.md#L833)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-834|[Recovery procedures.](../BLUEPRINT.md#L834)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-835|[Durable processing.](../BLUEPRINT.md#L835)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H06-836|[Resource limits.](../BLUEPRINT.md#L836)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-842|[Component organization.](../BLUEPRINT.md#L842)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-843|[Consistent design system.](../BLUEPRINT.md#L843)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-844|[Responsive layouts.](../BLUEPRINT.md#L844)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-845|[Accessibility.](../BLUEPRINT.md#L845)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-846|[Keyboard navigation.](../BLUEPRINT.md#L846)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-847|[Loading states.](../BLUEPRINT.md#L847)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-848|[Empty states.](../BLUEPRINT.md#L848)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-849|[Error boundaries.](../BLUEPRINT.md#L849)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-850|[Form validation.](../BLUEPRINT.md#L850)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-851|[Request cancellation.](../BLUEPRINT.md#L851)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-852|[State consistency.](../BLUEPRINT.md#L852)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-853|[Asset management.](../BLUEPRINT.md#L853)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H07-854|[Bundle optimization.](../BLUEPRINT.md#L854)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-860|[Environment configuration.](../BLUEPRINT.md#L860)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-861|[Build reproducibility.](../BLUEPRINT.md#L861)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-862|[Deployment configuration.](../BLUEPRINT.md#L862)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-863|[CI/CD where applicable.](../BLUEPRINT.md#L863)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-864|[Structured logging.](../BLUEPRINT.md#L864)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-865|[Metrics.](../BLUEPRINT.md#L865)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-866|[Error reporting.](../BLUEPRINT.md#L866)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-867|[Request correlation.](../BLUEPRINT.md#L867)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-868|[Monitoring.](../BLUEPRINT.md#L868)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H08-869|[Operational documentation.](../BLUEPRINT.md#L869)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-875|[Unit tests.](../BLUEPRINT.md#L875)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-876|[Integration tests.](../BLUEPRINT.md#L876)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-877|[Regression tests.](../BLUEPRINT.md#L877)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-878|[Security tests.](../BLUEPRINT.md#L878)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-879|[End-to-end tests.](../BLUEPRINT.md#L879)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-880|[Browser tests.](../BLUEPRINT.md#L880)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-881|[Performance tests.](../BLUEPRINT.md#L881)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-882|[Recovery tests.](../BLUEPRINT.md#L882)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-883|[Test fixtures.](../BLUEPRINT.md#L883)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H09-884|[Test isolation.](../BLUEPRINT.md#L884)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-890|[Provider integration.](../BLUEPRINT.md#L890)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-891|[Model selection.](../BLUEPRINT.md#L891)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-892|[Context management.](../BLUEPRINT.md#L892)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-893|[Prompt management.](../BLUEPRINT.md#L893)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-894|[Prompt injection resistance.](../BLUEPRINT.md#L894)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-895|[Structured output validation.](../BLUEPRINT.md#L895)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-896|[Streaming.](../BLUEPRINT.md#L896)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-897|[Cancellation.](../BLUEPRINT.md#L897)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-898|[Timeouts.](../BLUEPRINT.md#L898)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-899|[Retry handling.](../BLUEPRINT.md#L899)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-900|[Rate limits.](../BLUEPRINT.md#L900)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-901|[Cost controls.](../BLUEPRINT.md#L901)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-902|[Data privacy.](../BLUEPRINT.md#L902)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-903|[Model evaluation.](../BLUEPRINT.md#L903)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H10-904|[Output quality validation.](../BLUEPRINT.md#L904)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-910|[PRESENT_EVIDENCED](../BLUEPRINT.md#L910)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-911|[PRESENT_UNVERIFIED](../BLUEPRINT.md#L911)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-912|[PARTIAL](../BLUEPRINT.md#L912)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-913|[MISSING](../BLUEPRINT.md#L913)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-914|[DEFECTIVE](../BLUEPRINT.md#L914)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-915|[NOT_APPLICABLE](../BLUEPRINT.md#L915)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-916|[UNKNOWN](../BLUEPRINT.md#L916)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H11-918|[Do not mark unknown capabilities as missing automatically.](../BLUEPRINT.md#L918)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-924|[Capability identity.](../BLUEPRINT.md#L924)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-925|[Existing project status.](../BLUEPRINT.md#L925)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-926|[Supporting evidence.](../BLUEPRINT.md#L926)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-927|[Applicability explanation.](../BLUEPRINT.md#L927)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-928|[Technical importance.](../BLUEPRINT.md#L928)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-929|[Business impact.](../BLUEPRINT.md#L929)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-930|[Recommended implementation.](../BLUEPRINT.md#L930)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-931|[Existing files to extend.](../BLUEPRINT.md#L931)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-932|[Necessary new files.](../BLUEPRINT.md#L932)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-933|[Recommended relative paths.](../BLUEPRINT.md#L933)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-934|[File responsibilities.](../BLUEPRINT.md#L934)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-935|[Integration flow.](../BLUEPRINT.md#L935)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-936|[Dependencies.](../BLUEPRINT.md#L936)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-937|[Configuration requirements.](../BLUEPRINT.md#L937)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-938|[Data model changes.](../BLUEPRINT.md#L938)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-939|[Security considerations.](../BLUEPRINT.md#L939)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-940|[Test strategy.](../BLUEPRINT.md#L940)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-941|[Acceptance criteria.](../BLUEPRINT.md#L941)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-942|[Implementation priority.](../BLUEPRINT.md#L942)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-943|[Complexity.](../BLUEPRINT.md#L943)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-944|[Risks.](../BLUEPRINT.md#L944)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-946|[Prefer extending appropriate existing modules.](../BLUEPRINT.md#L946)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|H12-948|[Do not recommend unnecessary files, services or enterprise abstractions.](../BLUEPRINT.md#L948)|server/analysis/capabilityAssessor.ts|PARTIAL|Section context only|Expand applicable controls and validate integration plans|
|I01-958|[Intended jurisdiction.](../BLUEPRINT.md#L958)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-959|[User locations.](../BLUEPRINT.md#L959)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-960|[Application purpose.](../BLUEPRINT.md#L960)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-961|[Personal data collection.](../BLUEPRINT.md#L961)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-962|[Children's data.](../BLUEPRINT.md#L962)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-963|[Authentication.](../BLUEPRINT.md#L963)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-964|[Payments.](../BLUEPRINT.md#L964)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-965|[Tracking.](../BLUEPRINT.md#L965)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-966|[Third-party services.](../BLUEPRINT.md#L966)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-967|[Data storage.](../BLUEPRINT.md#L967)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-968|[Data transfers.](../BLUEPRINT.md#L968)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-969|[Business model.](../BLUEPRINT.md#L969)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-970|[Industry.](../BLUEPRINT.md#L970)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-972|[Where information is unavailable, explicitly record uncertainty.](../BLUEPRINT.md#L972)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I01-974|[Do not invent business details.](../BLUEPRINT.md#L974)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-980|[India's Digital Personal Data Protection Act, 2023.](../BLUEPRINT.md#L980)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-981|[Applicable DPDP rules and commencement provisions.](../BLUEPRINT.md#L981)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-982|[Privacy policies.](../BLUEPRINT.md#L982)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-983|[Terms and Conditions.](../BLUEPRINT.md#L983)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-984|[Consent notices.](../BLUEPRINT.md#L984)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-985|[Consent withdrawal.](../BLUEPRINT.md#L985)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-986|[Data access.](../BLUEPRINT.md#L986)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-987|[Data correction.](../BLUEPRINT.md#L987)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-988|[Data deletion.](../BLUEPRINT.md#L988)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-989|[Data retention.](../BLUEPRINT.md#L989)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-990|[Grievance handling.](../BLUEPRINT.md#L990)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-991|[Children's data protection.](../BLUEPRINT.md#L991)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-992|[Security safeguards.](../BLUEPRINT.md#L992)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-993|[Breach response.](../BLUEPRINT.md#L993)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-994|[Cookie and tracking disclosures.](../BLUEPRINT.md#L994)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-995|[GDPR where applicable.](../BLUEPRINT.md#L995)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-996|[Consumer protection.](../BLUEPRINT.md#L996)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-997|[Payment policies.](../BLUEPRINT.md#L997)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-998|[Refund policies.](../BLUEPRINT.md#L998)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-999|[Cancellation policies.](../BLUEPRINT.md#L999)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-1000|[Accessibility.](../BLUEPRINT.md#L1000)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-1001|[Open-source licenses.](../BLUEPRINT.md#L1001)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-1002|[Attribution.](../BLUEPRINT.md#L1002)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-1003|[Intellectual property.](../BLUEPRINT.md#L1003)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-1004|[Third-party service terms.](../BLUEPRINT.md#L1004)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I02-1005|[Sector-specific requirements.](../BLUEPRINT.md#L1005)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1009|[Use current authoritative legal sources where supported.](../BLUEPRINT.md#L1009)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1013|[Jurisdiction.](../BLUEPRINT.md#L1013)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1014|[Source title.](../BLUEPRINT.md#L1014)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1015|[Official source URL.](../BLUEPRINT.md#L1015)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1016|[Verification date.](../BLUEPRINT.md#L1016)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1017|[Applicable provision.](../BLUEPRINT.md#L1017)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1018|[Applicability rationale.](../BLUEPRINT.md#L1018)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1019|[Uncertainty.](../BLUEPRINT.md#L1019)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1021|[If current authoritative verification is unavailable, label the requirement as requiring legal verification.](../BLUEPRINT.md#L1021)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1023|[Do not fabricate citations.](../BLUEPRINT.md#L1023)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I03-1025|[Do not claim that the application is legally compliant.](../BLUEPRINT.md#L1025)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1031|[Required policy or documentation.](../BLUEPRINT.md#L1031)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1032|[Required application behavior.](../BLUEPRINT.md#L1032)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1033|[Relevant frontend screens.](../BLUEPRINT.md#L1033)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1034|[Relevant backend modules.](../BLUEPRINT.md#L1034)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1035|[Data storage requirements.](../BLUEPRINT.md#L1035)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1036|[Consent records.](../BLUEPRINT.md#L1036)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1037|[Data handling flow.](../BLUEPRINT.md#L1037)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1038|[Verification checklist.](../BLUEPRINT.md#L1038)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1039|[Required professional legal review.](../BLUEPRINT.md#L1039)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1041|[Do not generate final legal policies using invented company names, contact details, processing purposes or business information.](../BLUEPRINT.md#L1041)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1043|[Use clearly marked information requirements where necessary.](../BLUEPRINT.md#L1043)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|I04-1045|[Include applicable technical and documentation work in the engineering upgrade prompt.](../BLUEPRINT.md#L1045)|server/analysis/legalAssessor.ts|PARTIAL|Section context only|Confirm applicability and current law with counsel|
|J01-1053|[Use Gemini as the initial provider candidate because the application is being developed in Google AI Studio.](../BLUEPRINT.md#L1053)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1055|[Use the official Google SDK and supported API interfaces.](../BLUEPRINT.md#L1055)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1063|[Discover available model IDs through supported provider mechanisms.](../BLUEPRINT.md#L1063)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1065|[Do not hardcode an invented model ID.](../BLUEPRINT.md#L1065)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1067|[Verify current free-tier availability and account eligibility.](../BLUEPRINT.md#L1067)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1069|[Do not assume Google AI Studio preview access means unlimited free production inference.](../BLUEPRINT.md#L1069)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1071|[Keep the provider architecture extensible.](../BLUEPRINT.md#L1071)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1075|[Groq.](../BLUEPRINT.md#L1075)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1076|[OpenRouter.](../BLUEPRINT.md#L1076)|server/ai/openRouterService.ts|PARTIAL|Free-model connector integrated; live account not verified|Verify against a qualified live account|
|J01-1077|[Ollama.](../BLUEPRINT.md#L1077)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1079|[Integrate optional providers only when actual supported access is available.](../BLUEPRINT.md#L1079)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1081|[No paid fallback without explicit authorization.](../BLUEPRINT.md#L1081)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J01-1083|[For the default free-first product, paid fallback must remain disabled.](../BLUEPRINT.md#L1083)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1087|[Store API credentials server-side.](../BLUEPRINT.md#L1087)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1091|[Frontend bundles.](../BLUEPRINT.md#L1091)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1092|[Browser storage.](../BLUEPRINT.md#L1092)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1093|[Client-visible environment variables.](../BLUEPRINT.md#L1093)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1094|[Logs.](../BLUEPRINT.md#L1094)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1095|[Generated reports.](../BLUEPRINT.md#L1095)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1096|[Error messages.](../BLUEPRINT.md#L1096)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1098|[Use supported environment secrets.](../BLUEPRINT.md#L1098)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1100|[Provide a connection test using a harmless synthetic request.](../BLUEPRINT.md#L1100)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J02-1102|[A configured key does not mean the provider is operational.](../BLUEPRINT.md#L1102)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1106|[Implement one shared AI supervisor.](../BLUEPRINT.md#L1106)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1108|[Use separate internal responsibilities rather than unnecessary independent autonomous agents.](../BLUEPRINT.md#L1108)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1112|[Project classifier.](../BLUEPRINT.md#L1112)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1113|[Architecture interpreter.](../BLUEPRINT.md#L1113)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1114|[Issue investigator.](../BLUEPRINT.md#L1114)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1115|[Engineering assessor.](../BLUEPRINT.md#L1115)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1116|[Legal applicability assessor.](../BLUEPRINT.md#L1116)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1117|[Remediation prompt writer.](../BLUEPRINT.md#L1117)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1118|[Upgrade prompt writer.](../BLUEPRINT.md#L1118)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1119|[File documentation writer.](../BLUEPRINT.md#L1119)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1120|[Output validator.](../BLUEPRINT.md#L1120)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1121|[Consistency reviewer.](../BLUEPRINT.md#L1121)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J03-1123|[All responsibilities must use shared project evidence.](../BLUEPRINT.md#L1123)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1127|[Do not send entire repositories to the model repeatedly.](../BLUEPRINT.md#L1127)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1131|[File inventory.](../BLUEPRINT.md#L1131)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1132|[Symbol inventory.](../BLUEPRINT.md#L1132)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1133|[Dependency graph.](../BLUEPRINT.md#L1133)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1134|[Relevant source excerpts.](../BLUEPRINT.md#L1134)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1135|[Evidence retrieval.](../BLUEPRINT.md#L1135)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1136|[Project summaries.](../BLUEPRINT.md#L1136)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1137|[Structured intermediate records.](../BLUEPRINT.md#L1137)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1138|[Context budgets.](../BLUEPRINT.md#L1138)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1139|[File batching.](../BLUEPRINT.md#L1139)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1140|[Cross-batch aggregation.](../BLUEPRINT.md#L1140)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1142|[Prioritize deterministic extraction.](../BLUEPRINT.md#L1142)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1144|[For large repositories, analyze meaningful groups of files.](../BLUEPRINT.md#L1144)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1146|[Maintain evidence references throughout processing.](../BLUEPRINT.md#L1146)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1148|[Do not silently discard files when context limits are reached.](../BLUEPRINT.md#L1148)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J04-1150|[Record coverage limitations.](../BLUEPRINT.md#L1150)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1156|[Project understanding.](../BLUEPRINT.md#L1156)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1157|[Architecture interpretation.](../BLUEPRINT.md#L1157)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1158|[Findings.](../BLUEPRINT.md#L1158)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1159|[Engineering capabilities.](../BLUEPRINT.md#L1159)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1160|[Legal applicability.](../BLUEPRINT.md#L1160)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1161|[File descriptions.](../BLUEPRINT.md#L1161)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1162|[Remediation instructions.](../BLUEPRINT.md#L1162)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1163|[Upgrade instructions.](../BLUEPRINT.md#L1163)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1164|[Report narratives.](../BLUEPRINT.md#L1164)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1166|[Validate model responses before persistence.](../BLUEPRINT.md#L1166)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1168|[Reject invalid or unsupported references.](../BLUEPRINT.md#L1168)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1170|[Use bounded correction attempts for malformed responses.](../BLUEPRINT.md#L1170)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J05-1172|[Do not accept arbitrary model-generated JSON as trusted application state.](../BLUEPRINT.md#L1172)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1178|[Request deadlines.](../BLUEPRINT.md#L1178)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1179|[Streaming where supported.](../BLUEPRINT.md#L1179)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1180|[Cancellation.](../BLUEPRINT.md#L1180)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1181|[Bounded retries.](../BLUEPRINT.md#L1181)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1182|[Rate-limit handling.](../BLUEPRINT.md#L1182)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1183|[Provider health.](../BLUEPRINT.md#L1183)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1184|[Error propagation.](../BLUEPRINT.md#L1184)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1185|[Context limits.](../BLUEPRINT.md#L1185)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1186|[Token usage tracking.](../BLUEPRINT.md#L1186)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1187|[Free-quota awareness.](../BLUEPRINT.md#L1187)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1188|[Request deduplication.](../BLUEPRINT.md#L1188)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1190|[Use actual provider responses.](../BLUEPRINT.md#L1190)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1192|[Do not create artificial typing animations for nonexistent inference.](../BLUEPRINT.md#L1192)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1194|[If a provider is unavailable, continue deterministic analysis.](../BLUEPRINT.md#L1194)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J06-1196|[Mark AI-dependent outputs partial or unavailable.](../BLUEPRINT.md#L1196)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1202|[Reference actual project evidence.](../BLUEPRINT.md#L1202)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1203|[Respect framework conventions.](../BLUEPRINT.md#L1203)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1204|[Distinguish facts from hypotheses.](../BLUEPRINT.md#L1204)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1205|[Avoid generic boilerplate.](../BLUEPRINT.md#L1205)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1206|[Avoid unsupported legal claims.](../BLUEPRINT.md#L1206)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1207|[Avoid unnecessary complexity.](../BLUEPRINT.md#L1207)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1208|[Preserve existing functionality.](../BLUEPRINT.md#L1208)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1209|[Provide actionable implementation details.](../BLUEPRINT.md#L1209)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1211|[Perform independent consistency checks across the three reports.](../BLUEPRINT.md#L1211)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|J07-1213|[Do not expose private model reasoning traces.](../BLUEPRINT.md#L1213)|server/ai/geminiService.ts|PARTIAL|Section context only|Verify against a qualified live account|
|K01-1221|[Generate a complete project-specific execution prompt based on existing findings.](../BLUEPRINT.md#L1221)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1223|[The prompt must not be a short generic instruction.](../BLUEPRINT.md#L1223)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1227|[Project identity.](../BLUEPRINT.md#L1227)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1228|[Project purpose.](../BLUEPRINT.md#L1228)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1229|[Actual technology stack.](../BLUEPRINT.md#L1229)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1230|[Existing architecture.](../BLUEPRINT.md#L1230)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1231|[Current folder structure.](../BLUEPRINT.md#L1231)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1232|[Functionality to preserve.](../BLUEPRINT.md#L1232)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1233|[Complete confirmed issue inventory.](../BLUEPRINT.md#L1233)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1234|[Suspected issues requiring verification.](../BLUEPRINT.md#L1234)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1235|[Issue IDs.](../BLUEPRINT.md#L1235)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1236|[Affected paths.](../BLUEPRINT.md#L1236)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1237|[Source references.](../BLUEPRINT.md#L1237)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1238|[Root causes.](../BLUEPRINT.md#L1238)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1239|[Required corrections.](../BLUEPRINT.md#L1239)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1240|[Cross-layer dependencies.](../BLUEPRINT.md#L1240)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1241|[Implementation priorities.](../BLUEPRINT.md#L1241)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1242|[Regression risks.](../BLUEPRINT.md#L1242)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1243|[Testing requirements.](../BLUEPRINT.md#L1243)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1244|[Acceptance criteria.](../BLUEPRINT.md#L1244)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1245|[Final verification.](../BLUEPRINT.md#L1245)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1247|[Every confirmed finding must be represented in the prompt or explicitly excluded with a reason.](../BLUEPRINT.md#L1247)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1249|[For each issue, explain what the receiving coding agent should inspect, why the problem matters, what behavior is required and how completion should be verified.](../BLUEPRINT.md#L1249)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1251|[Require actual source inspection before implementation.](../BLUEPRINT.md#L1251)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K01-1253|[Do not fabricate exact code modifications.](../BLUEPRINT.md#L1253)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K02-1257|[Store the following canonical prompt as a versioned template.](../BLUEPRINT.md#L1257)|shared/templates.ts|VERIFIED|tests/acceptance.py|Retain regression|
|K02-1259|[Attach the complete unchanged template to Document 01 for every analysis.](../BLUEPRINT.md#L1259)|shared/templates.ts|VERIFIED|tests/acceptance.py|Retain regression|
|K02-1261|[Template identity: UPR-1.0.](../BLUEPRINT.md#L1261)|shared/templates.ts|VERIFIED|tests/acceptance.py|Retain regression|
|K03-1349|[Generate a separate comprehensive execution prompt based on missing and incomplete capabilities.](../BLUEPRINT.md#L1349)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1353|[Project context.](../BLUEPRINT.md#L1353)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1354|[Current architecture.](../BLUEPRINT.md#L1354)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1355|[Capability coverage.](../BLUEPRINT.md#L1355)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1356|[Applicable missing capabilities.](../BLUEPRINT.md#L1356)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1357|[Incomplete implementations.](../BLUEPRINT.md#L1357)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1358|[Priority.](../BLUEPRINT.md#L1358)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1359|[Dependency ordering.](../BLUEPRINT.md#L1359)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1360|[Existing files to extend.](../BLUEPRINT.md#L1360)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1361|[Necessary new files.](../BLUEPRINT.md#L1361)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1362|[File responsibilities.](../BLUEPRINT.md#L1362)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1363|[Implementation logic.](../BLUEPRINT.md#L1363)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1364|[Integration sequence.](../BLUEPRINT.md#L1364)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1365|[Configuration.](../BLUEPRINT.md#L1365)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1366|[Database requirements.](../BLUEPRINT.md#L1366)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1367|[Security requirements.](../BLUEPRINT.md#L1367)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1368|[Privacy requirements.](../BLUEPRINT.md#L1368)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1369|[Applicable legal requirements.](../BLUEPRINT.md#L1369)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1370|[Required documentation.](../BLUEPRINT.md#L1370)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1371|[Testing.](../BLUEPRINT.md#L1371)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1372|[Acceptance criteria.](../BLUEPRINT.md#L1372)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1373|[Verification.](../BLUEPRINT.md#L1373)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1375|[Do not recommend features merely because they are commonly used.](../BLUEPRINT.md#L1375)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1377|[Require the receiving coding agent to verify applicability.](../BLUEPRINT.md#L1377)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1379|[Do not blindly introduce authentication, databases, payments, microservices or enterprise infrastructure.](../BLUEPRINT.md#L1379)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K03-1381|[For legal requirements, distinguish technical implementation, policy drafting and professional legal review.](../BLUEPRINT.md#L1381)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1387|[Prompts reference the correct project snapshot.](../BLUEPRINT.md#L1387)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1388|[All included file paths exist or are explicitly proposed.](../BLUEPRINT.md#L1388)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1389|[Confirmed findings are covered.](../BLUEPRINT.md#L1389)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1390|[Applicable missing capabilities are covered.](../BLUEPRINT.md#L1390)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1391|[Priorities are consistent.](../BLUEPRINT.md#L1391)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1392|[Implementation instructions are actionable.](../BLUEPRINT.md#L1392)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1393|[No prompt is silently truncated.](../BLUEPRINT.md#L1393)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1394|[The universal restructuring template is attached unchanged.](../BLUEPRINT.md#L1394)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1396|[Persist generated prompts independently of DOCX artifacts.](../BLUEPRINT.md#L1396)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|K04-1398|[Provide complete copy functionality.](../BLUEPRINT.md#L1398)|server/prompts/promptEngine.ts|PARTIAL|Section context only|Review prompt quality on larger inventories|
|L01-1406|[Generate actual Office Open XML DOCX files using a compatible document generation library.](../BLUEPRINT.md#L1406)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1416|[A4 pages.](../BLUEPRINT.md#L1416)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1417|[Professional cover pages.](../BLUEPRINT.md#L1417)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1418|[Consistent headings.](../BLUEPRINT.md#L1418)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1419|[Page numbers.](../BLUEPRINT.md#L1419)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1420|[Header and footer.](../BLUEPRINT.md#L1420)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1421|[Readable tables.](../BLUEPRINT.md#L1421)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1422|[Appropriate margins.](../BLUEPRINT.md#L1422)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1423|[Evidence identifiers.](../BLUEPRINT.md#L1423)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1424|[Architecture diagrams.](../BLUEPRINT.md#L1424)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1425|[Charts generated from actual records.](../BLUEPRINT.md#L1425)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1426|[Monospace file paths and code references.](../BLUEPRINT.md#L1426)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1427|[Clear prompt sections.](../BLUEPRINT.md#L1427)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1429|[Avoid decorative visual clutter.](../BLUEPRINT.md#L1429)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1431|[Ensure long tables and prompts remain readable across pages.](../BLUEPRINT.md#L1431)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L01-1433|[Do not produce screenshots of text as document content.](../BLUEPRINT.md#L1433)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1439|[01_Project_Audit_and_Remediation.docx](../BLUEPRINT.md#L1439)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1443|[Cover page.](../BLUEPRINT.md#L1443)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1444|[Executive summary.](../BLUEPRINT.md#L1444)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1445|[Project identification.](../BLUEPRINT.md#L1445)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1446|[Analysis scope.](../BLUEPRINT.md#L1446)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1447|[Coverage limitations.](../BLUEPRINT.md#L1447)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1448|[Issue severity distribution.](../BLUEPRINT.md#L1448)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1449|[Findings by category.](../BLUEPRINT.md#L1449)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1450|[Prioritized issue inventory.](../BLUEPRINT.md#L1450)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1451|[Detailed existing defects.](../BLUEPRINT.md#L1451)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1452|[Supporting evidence.](../BLUEPRINT.md#L1452)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1453|[Root cause explanations.](../BLUEPRINT.md#L1453)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1454|[Recommended solutions.](../BLUEPRINT.md#L1454)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1455|[Affected files.](../BLUEPRINT.md#L1455)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1456|[Cross-layer dependencies.](../BLUEPRINT.md#L1456)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1457|[Regression risks.](../BLUEPRINT.md#L1457)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1458|[Verification requirements.](../BLUEPRINT.md#L1458)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1459|[Recommended remediation sequence.](../BLUEPRINT.md#L1459)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1460|[Complete dynamic remediation prompt.](../BLUEPRINT.md#L1460)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L02-1461|[Complete Universal Project Restructuring Prompt.](../BLUEPRINT.md#L1461)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1467|[02_Engineering_Capabilities_and_Upgrade.docx](../BLUEPRINT.md#L1467)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1471|[Cover page.](../BLUEPRINT.md#L1471)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1472|[Engineering assessment summary.](../BLUEPRINT.md#L1472)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1473|[Project applicability profile.](../BLUEPRINT.md#L1473)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1474|[Capability coverage matrix.](../BLUEPRINT.md#L1474)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1475|[Existing evidenced capabilities.](../BLUEPRINT.md#L1475)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1476|[Partial capabilities.](../BLUEPRINT.md#L1476)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1477|[Missing capabilities.](../BLUEPRINT.md#L1477)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1478|[Unknown capabilities.](../BLUEPRINT.md#L1478)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1479|[Recommended existing file changes.](../BLUEPRINT.md#L1479)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1480|[Necessary proposed files.](../BLUEPRINT.md#L1480)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1481|[File responsibilities.](../BLUEPRINT.md#L1481)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1482|[Implementation logic.](../BLUEPRINT.md#L1482)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1483|[Proposed integration flows.](../BLUEPRINT.md#L1483)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1484|[Proposed architecture.](../BLUEPRINT.md#L1484)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1485|[Security recommendations.](../BLUEPRINT.md#L1485)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1486|[Privacy recommendations.](../BLUEPRINT.md#L1486)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1487|[Applicable legal readiness requirements.](../BLUEPRINT.md#L1487)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1488|[Implementation priorities.](../BLUEPRINT.md#L1488)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1489|[Dependencies.](../BLUEPRINT.md#L1489)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1490|[Testing requirements.](../BLUEPRINT.md#L1490)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L03-1491|[Complete dynamic engineering upgrade prompt.](../BLUEPRINT.md#L1491)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1497|[03_Complete_Project_Handbook.docx](../BLUEPRINT.md#L1497)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1501|[Cover page.](../BLUEPRINT.md#L1501)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1502|[Table of contents.](../BLUEPRINT.md#L1502)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1503|[Project introduction.](../BLUEPRINT.md#L1503)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1504|[Project purpose.](../BLUEPRINT.md#L1504)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1505|[Intended users.](../BLUEPRINT.md#L1505)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1506|[Application type.](../BLUEPRINT.md#L1506)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1507|[Existing functionality.](../BLUEPRINT.md#L1507)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1508|[Technology stack.](../BLUEPRINT.md#L1508)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1509|[Framework explanations.](../BLUEPRINT.md#L1509)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1510|[Dependency explanations.](../BLUEPRINT.md#L1510)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1511|[Current folder structure.](../BLUEPRINT.md#L1511)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1512|[Complete meaningful file inventory.](../BLUEPRINT.md#L1512)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1513|[File-by-file responsibilities.](../BLUEPRINT.md#L1513)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1514|[Frontend architecture.](../BLUEPRINT.md#L1514)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1515|[Backend architecture.](../BLUEPRINT.md#L1515)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1516|[Database architecture.](../BLUEPRINT.md#L1516)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1517|[API documentation.](../BLUEPRINT.md#L1517)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1518|[Authentication flow.](../BLUEPRINT.md#L1518)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1519|[Authorization flow.](../BLUEPRINT.md#L1519)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1520|[Business logic.](../BLUEPRINT.md#L1520)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1521|[Data flow.](../BLUEPRINT.md#L1521)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1522|[Application startup sequence.](../BLUEPRINT.md#L1522)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1523|[Component relationships.](../BLUEPRINT.md#L1523)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1524|[Configuration.](../BLUEPRINT.md#L1524)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1525|[Environment variable names without secret values.](../BLUEPRINT.md#L1525)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1526|[Setup instructions.](../BLUEPRINT.md#L1526)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1527|[Build instructions.](../BLUEPRINT.md#L1527)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1528|[Available testing instructions.](../BLUEPRINT.md#L1528)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1529|[Deployment configuration.](../BLUEPRINT.md#L1529)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1530|[Maintenance guide.](../BLUEPRINT.md#L1530)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1531|[Developer onboarding.](../BLUEPRINT.md#L1531)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1532|[Technical glossary.](../BLUEPRINT.md#L1532)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1533|[Known limitations.](../BLUEPRINT.md#L1533)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1535|[Do not invent absent architecture layers.](../BLUEPRINT.md#L1535)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1537|[If a project has no backend, explain that clearly.](../BLUEPRINT.md#L1537)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1539|[If a database cannot be detected, state that limitation.](../BLUEPRINT.md#L1539)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L04-1541|[If a command has been extracted from source but not executed, label it unverified.](../BLUEPRINT.md#L1541)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1547|[Relative path.](../BLUEPRINT.md#L1547)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1548|[File category.](../BLUEPRINT.md#L1548)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1549|[Purpose.](../BLUEPRINT.md#L1549)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1550|[Important functions, classes or components.](../BLUEPRINT.md#L1550)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1551|[Inputs.](../BLUEPRINT.md#L1551)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1552|[Outputs.](../BLUEPRINT.md#L1552)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1553|[Dependencies.](../BLUEPRINT.md#L1553)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1554|[Related features.](../BLUEPRINT.md#L1554)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1555|[Related routes.](../BLUEPRINT.md#L1555)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1556|[Related database operations.](../BLUEPRINT.md#L1556)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1557|[Relevant tests.](../BLUEPRINT.md#L1557)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1558|[Associated findings.](../BLUEPRINT.md#L1558)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1559|[Evidence.](../BLUEPRINT.md#L1559)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1561|[For large projects, organize file explanations into hierarchical chapters and appendices.](../BLUEPRINT.md#L1561)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1563|[Do not silently omit meaningful files.](../BLUEPRINT.md#L1563)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L05-1565|[Record excluded files and reasons.](../BLUEPRINT.md#L1565)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1571|[Verify the file exists.](../BLUEPRINT.md#L1571)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1572|[Verify valid DOCX container structure.](../BLUEPRINT.md#L1572)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1573|[Verify required document parts.](../BLUEPRINT.md#L1573)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1574|[Verify expected sections.](../BLUEPRINT.md#L1574)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1575|[Verify project identity.](../BLUEPRINT.md#L1575)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1576|[Verify evidence references.](../BLUEPRINT.md#L1576)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1577|[Verify prompt completeness.](../BLUEPRINT.md#L1577)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1578|[Verify nonzero file size.](../BLUEPRINT.md#L1578)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1579|[Verify download response.](../BLUEPRINT.md#L1579)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1580|[Calculate an artifact hash.](../BLUEPRINT.md#L1580)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1582|[Where rendering tools are available, inspect representative pages for layout problems.](../BLUEPRINT.md#L1582)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1584|[If visual rendering cannot be performed, report that limitation.](../BLUEPRINT.md#L1584)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|L06-1586|[Do not claim visual verification without performing it.](../BLUEPRINT.md#L1586)|server/documents/docxEngine.ts|PARTIAL|Section context only|Check complex layouts and multi-language fixtures|
|M01-1596|[Projects.](../BLUEPRINT.md#L1596)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1597|[Snapshots.](../BLUEPRINT.md#L1597)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1598|[Imported files.](../BLUEPRINT.md#L1598)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1599|[File classifications.](../BLUEPRINT.md#L1599)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1600|[Symbols.](../BLUEPRINT.md#L1600)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1601|[Dependency edges.](../BLUEPRINT.md#L1601)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1602|[Analysis runs.](../BLUEPRINT.md#L1602)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1603|[Analysis stages.](../BLUEPRINT.md#L1603)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1604|[Evidence.](../BLUEPRINT.md#L1604)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1605|[Findings.](../BLUEPRINT.md#L1605)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1606|[Engineering capabilities.](../BLUEPRINT.md#L1606)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1607|[Legal assessments.](../BLUEPRINT.md#L1607)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1608|[File descriptions.](../BLUEPRINT.md#L1608)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1609|[Generated prompts.](../BLUEPRINT.md#L1609)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1610|[Reports.](../BLUEPRINT.md#L1610)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1611|[Conversations.](../BLUEPRINT.md#L1611)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1612|[Messages.](../BLUEPRINT.md#L1612)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1613|[Provider configuration metadata.](../BLUEPRINT.md#L1613)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1614|[Model usage.](../BLUEPRINT.md#L1614)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1615|[Authorization.](../BLUEPRINT.md#L1615)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1616|[Audit events.](../BLUEPRINT.md#L1616)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1618|[Use stable identifiers.](../BLUEPRINT.md#L1618)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1620|[Enforce foreign keys and project ownership.](../BLUEPRINT.md#L1620)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1622|[Index frequently queried fields.](../BLUEPRINT.md#L1622)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1624|[Use migrations.](../BLUEPRINT.md#L1624)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M01-1626|[Do not reset the database during normal startup.](../BLUEPRINT.md#L1626)|server/db/migrations.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1632|[Project import and listing.](../BLUEPRINT.md#L1632)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1634|[Project details.](../BLUEPRINT.md#L1634)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1636|[Snapshot details.](../BLUEPRINT.md#L1636)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1638|[Analysis creation.](../BLUEPRINT.md#L1638)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1640|[Analysis status.](../BLUEPRINT.md#L1640)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1642|[Analysis cancellation.](../BLUEPRINT.md#L1642)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1644|[Analysis retry.](../BLUEPRINT.md#L1644)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1646|[File inventory.](../BLUEPRINT.md#L1646)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1648|[Source inspection.](../BLUEPRINT.md#L1648)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1650|[Architecture graph.](../BLUEPRINT.md#L1650)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1652|[Findings.](../BLUEPRINT.md#L1652)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1654|[Engineering capabilities.](../BLUEPRINT.md#L1654)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1656|[Legal assessments.](../BLUEPRINT.md#L1656)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1658|[Generated prompts.](../BLUEPRINT.md#L1658)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1660|[Report listing.](../BLUEPRINT.md#L1660)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1662|[Report downloads.](../BLUEPRINT.md#L1662)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1664|[Report regeneration.](../BLUEPRINT.md#L1664)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1666|[Conversation creation.](../BLUEPRINT.md#L1666)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1668|[Conversation messages.](../BLUEPRINT.md#L1668)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1670|[AI provider configuration.](../BLUEPRINT.md#L1670)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1672|[Provider connection testing.](../BLUEPRINT.md#L1672)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1674|[Application health.](../BLUEPRINT.md#L1674)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1676|[Use appropriate HTTP status codes.](../BLUEPRINT.md#L1676)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1678|[Validate request bodies and query parameters.](../BLUEPRINT.md#L1678)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1680|[Provide structured errors.](../BLUEPRINT.md#L1680)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1682|[Use pagination for large collections.](../BLUEPRINT.md#L1682)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M02-1684|[Do not expose arbitrary filesystem paths.](../BLUEPRINT.md#L1684)|server/api/routes.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M03-1688|[For local deployment, bind to loopback by default.](../BLUEPRINT.md#L1688)|server.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M03-1690|[Protect state-changing requests.](../BLUEPRINT.md#L1690)|server.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M03-1692|[Validate origins and host configuration.](../BLUEPRINT.md#L1692)|server.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M03-1694|[Apply appropriate request limits.](../BLUEPRINT.md#L1694)|server.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M03-1696|[Prevent cross-project data leakage.](../BLUEPRINT.md#L1696)|server.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M03-1698|[If publicly deployed, require appropriate authentication, authorization and tenant isolation before accepting private project uploads.](../BLUEPRINT.md#L1698)|server.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M03-1700|[Do not assume a local single-user security model is sufficient for public deployment.](../BLUEPRINT.md#L1700)|server.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1706|[Request ID.](../BLUEPRINT.md#L1706)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1707|[Project ID.](../BLUEPRINT.md#L1707)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1708|[Analysis run ID.](../BLUEPRINT.md#L1708)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1709|[Stage.](../BLUEPRINT.md#L1709)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1710|[Event.](../BLUEPRINT.md#L1710)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1711|[Duration.](../BLUEPRINT.md#L1711)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1712|[Error category.](../BLUEPRINT.md#L1712)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1714|[Redact secrets and sensitive source content.](../BLUEPRINT.md#L1714)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|M04-1716|[Do not log complete model prompts by default.](../BLUEPRINT.md#L1716)|server/logger.ts|PARTIAL|Section context only|Test concurrent writes and access boundaries|
|N01-1724|[Use the following references for professional visual quality and interaction patterns.](../BLUEPRINT.md#L1724)|src/index.css|NOT_STARTED|—|Inspect zoom, focus and clipping per component|
|N01-1758|[Use proprietary products only as visual inspiration.](../BLUEPRINT.md#L1758)|src/index.css|NOT_STARTED|—|Inspect zoom, focus and clipping per component|
|N01-1760|[Do not copy protected branding, proprietary source or assets.](../BLUEPRINT.md#L1760)|src/index.css|NOT_STARTED|—|Inspect zoom, focus and clipping per component|
|N02-1784|[Verify licenses and compatibility.](../BLUEPRINT.md#L1784)|src/index.css|NOT_STARTED|—|Inspect zoom, focus and clipping per component|
|N02-1786|[Reuse suitable components rather than recreating them poorly.](../BLUEPRINT.md#L1786)|src/index.css|NOT_STARTED|—|Inspect zoom, focus and clipping per component|
|N02-1788|[Do not install every listed library unnecessarily.](../BLUEPRINT.md#L1788)|src/index.css|NOT_STARTED|—|Inspect zoom, focus and clipping per component|
|N03-1792|[Name: AEGIS Engineering Observatory.](../BLUEPRINT.md#L1792)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1796|[Background: #101216.](../BLUEPRINT.md#L1796)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1798|[Sidebar: #13161B.](../BLUEPRINT.md#L1798)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1800|[Panel: #16191F.](../BLUEPRINT.md#L1800)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1802|[Elevated surface: #1D222A.](../BLUEPRINT.md#L1802)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1804|[Border: #303741.](../BLUEPRINT.md#L1804)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1806|[Primary text: #ECEFF1.](../BLUEPRINT.md#L1806)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1808|[Secondary text: #AAB3BF.](../BLUEPRINT.md#L1808)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1810|[Primary accent: #8EC8B5.](../BLUEPRINT.md#L1810)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1812|[Warning: #F1BE71.](../BLUEPRINT.md#L1812)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1814|[Critical: #EF9292.](../BLUEPRINT.md#L1814)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1816|[Information: #8BAFE8.](../BLUEPRINT.md#L1816)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1820|[Inter or compatible local system font.](../BLUEPRINT.md#L1820)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1822|[JetBrains Mono or compatible monospace font for source.](../BLUEPRINT.md#L1822)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1824|[Interface text: 13–14px.](../BLUEPRINT.md#L1824)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1826|[Metadata: 12px.](../BLUEPRINT.md#L1826)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1828|[Page headings: 22–24px.](../BLUEPRINT.md#L1828)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1830|[Spacing: consistent 4px and 8px scale.](../BLUEPRINT.md#L1830)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1832|[Corner radius: 6–10px.](../BLUEPRINT.md#L1832)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1834|[Icons: Lucide with consistent size and stroke width.](../BLUEPRINT.md#L1834)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1836|[Use restrained visual effects.](../BLUEPRINT.md#L1836)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N03-1838|[Avoid gradients, glassmorphism, giant cards, glowing borders, oversized headings and excessive animation.](../BLUEPRINT.md#L1838)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1844|[52px global top bar.](../BLUEPRINT.md#L1844)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1845|[224px navigation sidebar.](../BLUEPRINT.md#L1845)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1846|[56px collapsed sidebar.](../BLUEPRINT.md#L1846)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1847|[Main workspace.](../BLUEPRINT.md#L1847)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1848|[Optional 320–380px contextual inspector.](../BLUEPRINT.md#L1848)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1849|[Resizable content panels.](../BLUEPRINT.md#L1849)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1850|[Project switcher.](../BLUEPRINT.md#L1850)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1851|[Global analysis status.](../BLUEPRINT.md#L1851)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1852|[Settings access.](../BLUEPRINT.md#L1852)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1856|[1024 × 768.](../BLUEPRINT.md#L1856)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1858|[1280 × 720.](../BLUEPRINT.md#L1858)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1860|[1366 × 768.](../BLUEPRINT.md#L1860)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1862|[1440 × 900.](../BLUEPRINT.md#L1862)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1864|[1920 × 1080.](../BLUEPRINT.md#L1864)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1866|[2560 × 1440.](../BLUEPRINT.md#L1866)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1868|[Support desktop window resizing, browser zoom and display scaling.](../BLUEPRINT.md#L1868)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1870|[Mobile-specific optimization is outside the primary scope.](../BLUEPRINT.md#L1870)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N04-1872|[Maintain keyboard accessibility.](../BLUEPRINT.md#L1872)|src/components/layout/ObservatoryShell.tsx|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1876|[Use one global design token system.](../BLUEPRINT.md#L1876)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1880|[Global stylesheet imports.](../BLUEPRINT.md#L1880)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1881|[Tailwind configuration.](../BLUEPRINT.md#L1881)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1882|[Generated utility classes.](../BLUEPRINT.md#L1882)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1883|[Component styles.](../BLUEPRINT.md#L1883)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1884|[React Flow styles.](../BLUEPRINT.md#L1884)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1885|[Font loading.](../BLUEPRINT.md#L1885)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1886|[Icon rendering.](../BLUEPRINT.md#L1886)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1887|[Asset references.](../BLUEPRINT.md#L1887)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1888|[Production build manifests.](../BLUEPRINT.md#L1888)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1889|[CSS ordering.](../BLUEPRINT.md#L1889)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1890|[Theme variables.](../BLUEPRINT.md#L1890)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1891|[Scroll behavior.](../BLUEPRINT.md#L1891)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1892|[Layout constraints.](../BLUEPRINT.md#L1892)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1894|[Do not use inconsistent styling systems across pages.](../BLUEPRINT.md#L1894)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|N05-1896|[Do not fix layout problems by hiding important content.](../BLUEPRINT.md#L1896)|src/index.css|PARTIAL|Section context only|Inspect zoom, focus and clipping per component|
|O01-1904|[Default screen when no project is selected.](../BLUEPRINT.md#L1904)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1908|[Project upload.](../BLUEPRINT.md#L1908)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1909|[Recent projects.](../BLUEPRINT.md#L1909)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1910|[Search.](../BLUEPRINT.md#L1910)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1911|[Sort.](../BLUEPRINT.md#L1911)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1912|[Project name.](../BLUEPRINT.md#L1912)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1913|[Detected stack.](../BLUEPRINT.md#L1913)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1914|[Analysis status.](../BLUEPRINT.md#L1914)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1915|[Last analysis date.](../BLUEPRINT.md#L1915)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1916|[Report availability.](../BLUEPRINT.md#L1916)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1918|[Empty state must invite project upload.](../BLUEPRINT.md#L1918)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O01-1920|[Do not show fabricated projects.](../BLUEPRINT.md#L1920)|src/components/screens/ProjectsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1926|[ZIP selection.](../BLUEPRINT.md#L1926)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1927|[File details.](../BLUEPRINT.md#L1927)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1928|[Project name.](../BLUEPRINT.md#L1928)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1929|[Analysis permission.](../BLUEPRINT.md#L1929)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1930|[Cloud processing disclosure.](../BLUEPRINT.md#L1930)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1931|[Validation errors.](../BLUEPRINT.md#L1931)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1932|[Upload progress.](../BLUEPRINT.md#L1932)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1933|[Start Analysis action.](../BLUEPRINT.md#L1933)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O02-1935|[Automatically begin eligible processing after successful import.](../BLUEPRINT.md#L1935)|src/components/upload/UploadDialog.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1939|[Use React Flow.](../BLUEPRINT.md#L1939)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1941|[Represent actual analysis stages as nodes.](../BLUEPRINT.md#L1941)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1945|[Intake.](../BLUEPRINT.md#L1945)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1947|[Understand.](../BLUEPRINT.md#L1947)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1949|[Investigate.](../BLUEPRINT.md#L1949)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1951|[Assess.](../BLUEPRINT.md#L1951)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1953|[Generate.](../BLUEPRINT.md#L1953)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1955|[Deliver.](../BLUEPRINT.md#L1955)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1959|[Stage name.](../BLUEPRINT.md#L1959)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1960|[Actual status.](../BLUEPRINT.md#L1960)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1961|[Relevant progress.](../BLUEPRINT.md#L1961)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1962|[Processed units.](../BLUEPRINT.md#L1962)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1963|[Evidence count.](../BLUEPRINT.md#L1963)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1964|[Error or limitation.](../BLUEPRINT.md#L1964)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1966|[Include zoom, fit view, minimap and contextual inspector.](../BLUEPRINT.md#L1966)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1968|[Do not make nodes manually executable.](../BLUEPRINT.md#L1968)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O03-1970|[Use restrained animation only for actual active stages.](../BLUEPRINT.md#L1970)|src/components/screens/AnalysisWorkspaceScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1976|[Meaningful files.](../BLUEPRINT.md#L1976)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1977|[Detected technologies.](../BLUEPRINT.md#L1977)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1978|[Confirmed findings.](../BLUEPRINT.md#L1978)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1979|[Suspected findings.](../BLUEPRINT.md#L1979)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1980|[Missing applicable capabilities.](../BLUEPRINT.md#L1980)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1981|[Analysis coverage.](../BLUEPRINT.md#L1981)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1982|[Report availability.](../BLUEPRINT.md#L1982)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1984|[Include actual engineering charts.](../BLUEPRINT.md#L1984)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1986|[Do not create an arbitrary health score.](../BLUEPRINT.md#L1986)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O04-1988|[If a score is implemented, document its calculation, denominator and limitations.](../BLUEPRINT.md#L1988)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-1992|[Use a professional data table.](../BLUEPRINT.md#L1992)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-1996|[Finding ID.](../BLUEPRINT.md#L1996)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-1997|[Severity.](../BLUEPRINT.md#L1997)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-1998|[Title.](../BLUEPRINT.md#L1998)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-1999|[Category.](../BLUEPRINT.md#L1999)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-2000|[Confidence.](../BLUEPRINT.md#L2000)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-2001|[Affected file.](../BLUEPRINT.md#L2001)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-2002|[Detection method.](../BLUEPRINT.md#L2002)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-2004|[Include search, filters, sorting and pagination.](../BLUEPRINT.md#L2004)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-2006|[Selecting a finding opens a detailed inspector containing evidence, root cause, impact, recommendation and verification instructions.](../BLUEPRINT.md#L2006)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O05-2008|[Provide navigation to the relevant source file.](../BLUEPRINT.md#L2008)|src/components/screens/IssuesScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2014|[Capability category.](../BLUEPRINT.md#L2014)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2015|[Applicability.](../BLUEPRINT.md#L2015)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2016|[Current status.](../BLUEPRINT.md#L2016)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2017|[Priority.](../BLUEPRINT.md#L2017)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2018|[Supporting evidence.](../BLUEPRINT.md#L2018)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2019|[Recommended implementation.](../BLUEPRINT.md#L2019)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2020|[Existing files to extend.](../BLUEPRINT.md#L2020)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2021|[Proposed files.](../BLUEPRINT.md#L2021)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2022|[Integration logic.](../BLUEPRINT.md#L2022)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2024|[Include separate legal and privacy readiness sections.](../BLUEPRINT.md#L2024)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O06-2026|[Do not present unknown capabilities as confirmed missing.](../BLUEPRINT.md#L2026)|src/components/screens/EngineeringGapsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2030|[Use React Flow for the actual dependency graph.](../BLUEPRINT.md#L2030)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2034|[Layer grouping.](../BLUEPRINT.md#L2034)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2035|[Node selection.](../BLUEPRINT.md#L2035)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2036|[Dependency highlighting.](../BLUEPRINT.md#L2036)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2037|[Search.](../BLUEPRINT.md#L2037)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2038|[Zoom.](../BLUEPRINT.md#L2038)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2039|[Pan.](../BLUEPRINT.md#L2039)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2040|[Fit view.](../BLUEPRINT.md#L2040)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2041|[Minimap.](../BLUEPRINT.md#L2041)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2042|[Edge type filtering.](../BLUEPRINT.md#L2042)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2043|[Evidence inspector.](../BLUEPRINT.md#L2043)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2045|[Distinguish existing architecture from proposed architecture.](../BLUEPRINT.md#L2045)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2047|[Use separate visual modes for each.](../BLUEPRINT.md#L2047)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O07-2049|[For large graphs, display bounded subgraphs instead of rendering thousands of unreadable nodes simultaneously.](../BLUEPRINT.md#L2049)|src/components/screens/ArchitectureScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2053|[Use a VS Code-inspired three-panel layout.](../BLUEPRINT.md#L2053)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2055|[Left: file tree and search.](../BLUEPRINT.md#L2055)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2057|[Center: read-only source viewer.](../BLUEPRINT.md#L2057)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2059|[Right: file intelligence inspector.](../BLUEPRINT.md#L2059)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2063|[File purpose.](../BLUEPRINT.md#L2063)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2064|[Architectural layer.](../BLUEPRINT.md#L2064)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2065|[Important symbols.](../BLUEPRINT.md#L2065)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2066|[Dependencies.](../BLUEPRINT.md#L2066)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2067|[Related routes.](../BLUEPRINT.md#L2067)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2068|[Related tests.](../BLUEPRINT.md#L2068)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2069|[Associated findings.](../BLUEPRINT.md#L2069)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2071|[Support source line navigation.](../BLUEPRINT.md#L2071)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O08-2073|[Do not implement source editing.](../BLUEPRINT.md#L2073)|src/components/screens/ExplorerScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2077|[Use a professional conversation interface.](../BLUEPRINT.md#L2077)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2081|[Conversation sidebar.](../BLUEPRINT.md#L2081)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2082|[New conversation.](../BLUEPRINT.md#L2082)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2083|[Thread search.](../BLUEPRINT.md#L2083)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2084|[Persistent history.](../BLUEPRINT.md#L2084)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2085|[Model selector.](../BLUEPRINT.md#L2085)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2086|[Automatic routing where available.](../BLUEPRINT.md#L2086)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2087|[Project context indicator.](../BLUEPRINT.md#L2087)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2088|[Attachment support with safe processing.](../BLUEPRINT.md#L2088)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2089|[Streaming.](../BLUEPRINT.md#L2089)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2090|[Stop generation.](../BLUEPRINT.md#L2090)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2091|[Retry.](../BLUEPRINT.md#L2091)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2092|[Regenerate.](../BLUEPRINT.md#L2092)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2093|[Copy response.](../BLUEPRINT.md#L2093)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2094|[Source references.](../BLUEPRINT.md#L2094)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2095|[Code blocks.](../BLUEPRINT.md#L2095)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2096|[Clear failure states.](../BLUEPRINT.md#L2096)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2098|[The assistant must answer using the selected project's actual evidence.](../BLUEPRINT.md#L2098)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2100|[Do not invent project details.](../BLUEPRINT.md#L2100)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O09-2102|[Do not expose repair execution actions.](../BLUEPRINT.md#L2102)|src/components/screens/AskAiScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2106|[Display exactly three primary report cards.](../BLUEPRINT.md#L2106)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2110|[Report title.](../BLUEPRINT.md#L2110)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2111|[Generation status.](../BLUEPRINT.md#L2111)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2112|[Analysis run.](../BLUEPRINT.md#L2112)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2113|[Generation date.](../BLUEPRINT.md#L2113)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2114|[File size.](../BLUEPRINT.md#L2114)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2115|[Download action.](../BLUEPRINT.md#L2115)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2116|[Regenerate action.](../BLUEPRINT.md#L2116)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2117|[Report summary.](../BLUEPRINT.md#L2117)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2119|[Provide a complete prompt viewer for Document 01 and Document 02.](../BLUEPRINT.md#L2119)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2121|[Allow copying prompts without truncation.](../BLUEPRINT.md#L2121)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2123|[Provide Download All Reports.](../BLUEPRINT.md#L2123)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O10-2125|[Disable unavailable downloads with a clear reason.](../BLUEPRINT.md#L2125)|src/components/screens/ReportsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2131|[AI provider configuration.](../BLUEPRINT.md#L2131)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2132|[Model availability.](../BLUEPRINT.md#L2132)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2133|[Connection testing.](../BLUEPRINT.md#L2133)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2134|[Model selection.](../BLUEPRINT.md#L2134)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2135|[Actual latency.](../BLUEPRINT.md#L2135)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2136|[Free-quota information where available.](../BLUEPRINT.md#L2136)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2137|[Analysis preferences.](../BLUEPRINT.md#L2137)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2138|[Storage information.](../BLUEPRINT.md#L2138)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2139|[Privacy controls.](../BLUEPRINT.md#L2139)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2140|[Theme preferences.](../BLUEPRINT.md#L2140)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2141|[Application diagnostics.](../BLUEPRINT.md#L2141)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2143|[Do not expose credentials after saving.](../BLUEPRINT.md#L2143)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|O11-2145|[Do not show invented provider status.](../BLUEPRINT.md#L2145)|src/components/screens/SettingsScreen.tsx|PARTIAL|Section context only|Exercise all actions and error states|
|P01-2153|[Use Recharts and React Flow.](../BLUEPRINT.md#L2153)|src/components/screens/OverviewScreen.tsx|VERIFIED|tests/acceptance.py|Retain regression|
|P01-2157|[CH01 — Issue severity distribution.](../BLUEPRINT.md#L2157)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2159|[CH02 — Findings by engineering category.](../BLUEPRINT.md#L2159)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2161|[CH03 — Finding confidence distribution.](../BLUEPRINT.md#L2161)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2163|[CH04 — File composition.](../BLUEPRINT.md#L2163)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2165|[CH05 — Technology distribution.](../BLUEPRINT.md#L2165)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2167|[CH06 — Engineering capability coverage.](../BLUEPRINT.md#L2167)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2169|[CH07 — Missing capability priorities.](../BLUEPRINT.md#L2169)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2171|[CH08 — Analysis coverage.](../BLUEPRINT.md#L2171)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2173|[CH09 — Subsystem findings distribution.](../BLUEPRINT.md#L2173)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2175|[CH10 — AI generation latency.](../BLUEPRINT.md#L2175)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2177|[CH11 — Report generation status.](../BLUEPRINT.md#L2177)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P01-2179|[CH12 — Architecture dependency graph.](../BLUEPRINT.md#L2179)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2185|[Actual data source.](../BLUEPRINT.md#L2185)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2186|[Project scope.](../BLUEPRINT.md#L2186)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2187|[Snapshot scope.](../BLUEPRINT.md#L2187)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2188|[Analysis run scope.](../BLUEPRINT.md#L2188)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2189|[Calculation.](../BLUEPRINT.md#L2189)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2190|[Denominator where relevant.](../BLUEPRINT.md#L2190)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2191|[Empty state.](../BLUEPRINT.md#L2191)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2192|[Error state.](../BLUEPRINT.md#L2192)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2193|[Accessible labels.](../BLUEPRINT.md#L2193)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2195|[Do not invent historical trends for a project with one analysis run.](../BLUEPRINT.md#L2195)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2197|[Do not display percentages without a meaningful denominator.](../BLUEPRINT.md#L2197)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2199|[Allow drill-down where applicable.](../BLUEPRINT.md#L2199)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|P02-2201|[Use actual findings and capability records.](../BLUEPRINT.md#L2201)|src/components/screens/OverviewScreen.tsx|PARTIAL|Section context only|Check drill-down and partial data cases|
|Q01-2209|[Support bounded processing.](../BLUEPRINT.md#L2209)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2213|[Streaming archive inspection where practical.](../BLUEPRINT.md#L2213)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2214|[File size limits.](../BLUEPRINT.md#L2214)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2215|[Incremental indexing.](../BLUEPRINT.md#L2215)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2216|[Batch parsing.](../BLUEPRINT.md#L2216)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2217|[Bounded graph traversal.](../BLUEPRINT.md#L2217)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2218|[Paginated file lists.](../BLUEPRINT.md#L2218)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2219|[Virtualized large tables where necessary.](../BLUEPRINT.md#L2219)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2220|[Context budgets.](../BLUEPRINT.md#L2220)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2221|[Deduplicated model requests.](../BLUEPRINT.md#L2221)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2222|[Persistent intermediate results.](../BLUEPRINT.md#L2222)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2224|[Do not load entire large repositories into browser memory.](../BLUEPRINT.md#L2224)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q01-2226|[Do not send every file to every AI responsibility.](../BLUEPRINT.md#L2226)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2232|[Upload duration.](../BLUEPRINT.md#L2232)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2233|[Extraction duration.](../BLUEPRINT.md#L2233)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2234|[Indexing duration.](../BLUEPRINT.md#L2234)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2235|[Analysis duration.](../BLUEPRINT.md#L2235)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2236|[Model time to first token where available.](../BLUEPRINT.md#L2236)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2237|[Model response duration.](../BLUEPRINT.md#L2237)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2238|[Report generation duration.](../BLUEPRINT.md#L2238)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2239|[API response latency.](../BLUEPRINT.md#L2239)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2240|[Memory usage where supported.](../BLUEPRINT.md#L2240)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|Q02-2242|[Do not fabricate benchmarks.](../BLUEPRINT.md#L2242)|server/jobs/jobOrchestrator.ts|PARTIAL|Section context only|Profile large full pipelines|
|R01-2252|[Healthy static website.](../BLUEPRINT.md#L2252)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2253|[Broken frontend project.](../BLUEPRINT.md#L2253)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2254|[React and Node.js full-stack project.](../BLUEPRINT.md#L2254)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2255|[Python backend project.](../BLUEPRINT.md#L2255)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2256|[Framework-convention project.](../BLUEPRINT.md#L2256)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2257|[Monorepo.](../BLUEPRINT.md#L2257)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2258|[Project with unused code.](../BLUEPRINT.md#L2258)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2259|[Project with dynamic references.](../BLUEPRINT.md#L2259)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2260|[Project with missing engineering capabilities.](../BLUEPRINT.md#L2260)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2261|[Project containing sensitive configuration.](../BLUEPRINT.md#L2261)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2262|[Malformed archive.](../BLUEPRINT.md#L2262)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2263|[Unsafe archive paths.](../BLUEPRINT.md#L2263)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R01-2265|[Fixtures must remain outside production project lists.](../BLUEPRINT.md#L2265)|tests/fixtures/syntheticProjects.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2271|[Accurate framework detection.](../BLUEPRINT.md#L2271)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2272|[Correct file classification.](../BLUEPRINT.md#L2272)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2273|[Valid dependency relationships.](../BLUEPRINT.md#L2273)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2274|[Known defect detection.](../BLUEPRINT.md#L2274)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2275|[Dead-code confidence handling.](../BLUEPRINT.md#L2275)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2276|[Healthy project false-positive control.](../BLUEPRINT.md#L2276)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2277|[Missing capability applicability.](../BLUEPRINT.md#L2277)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2278|[Valid evidence references.](../BLUEPRINT.md#L2278)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2279|[Large project coverage.](../BLUEPRINT.md#L2279)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R02-2280|[Unsupported framework handling.](../BLUEPRINT.md#L2280)|tests/aegis.test.ts|NOT_STARTED|—|Extend acceptance fixtures|
|R03-2286|[Real provider connectivity.](../BLUEPRINT.md#L2286)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2287|[Valid model responses.](../BLUEPRINT.md#L2287)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2288|[Structured output validation.](../BLUEPRINT.md#L2288)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2289|[Timeout handling.](../BLUEPRINT.md#L2289)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2290|[Cancellation.](../BLUEPRINT.md#L2290)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2291|[Rate-limit handling.](../BLUEPRINT.md#L2291)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2292|[Invalid evidence rejection.](../BLUEPRINT.md#L2292)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2293|[Secret redaction.](../BLUEPRINT.md#L2293)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2294|[Prompt injection resistance.](../BLUEPRINT.md#L2294)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2295|[Complete prompt generation.](../BLUEPRINT.md#L2295)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2297|[Mocks may be used for deterministic tests.](../BLUEPRINT.md#L2297)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R03-2299|[At least one real authorized inference test is required before claiming live AI integration.](../BLUEPRINT.md#L2299)|tests/corrections.test.ts|BLOCKED|—|Live Gemini access unavailable|
|R04-2305|[All three documents generate.](../BLUEPRINT.md#L2305)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2306|[Valid DOCX structure.](../BLUEPRINT.md#L2306)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2307|[Required sections exist.](../BLUEPRINT.md#L2307)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R04-2308|[Correct project identity.](../BLUEPRINT.md#L2308)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2309|[Correct evidence references.](../BLUEPRINT.md#L2309)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R04-2310|[Complete remediation prompt.](../BLUEPRINT.md#L2310)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2311|[Complete upgrade prompt.](../BLUEPRINT.md#L2311)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2312|[Universal template attached unchanged.](../BLUEPRINT.md#L2312)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2313|[File inventory coverage.](../BLUEPRINT.md#L2313)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2314|[Actual downloads.](../BLUEPRINT.md#L2314)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2315|[Regeneration.](../BLUEPRINT.md#L2315)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R04-2316|[Persistence after restart.](../BLUEPRINT.md#L2316)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R05-2320|[Open every primary screen in the actual application.](../BLUEPRINT.md#L2320)|tests/browser.py|VERIFIED|tests/browser.py|Retain regression|
|R05-2324|[CSS.](../BLUEPRINT.md#L2324)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2325|[Icons.](../BLUEPRINT.md#L2325)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2326|[Navigation.](../BLUEPRINT.md#L2326)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2327|[Tables.](../BLUEPRINT.md#L2327)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2328|[Dialogs.](../BLUEPRINT.md#L2328)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2329|[Upload.](../BLUEPRINT.md#L2329)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2330|[Progress.](../BLUEPRINT.md#L2330)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2331|[Charts.](../BLUEPRINT.md#L2331)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2332|[Graphs.](../BLUEPRINT.md#L2332)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2333|[Source viewer.](../BLUEPRINT.md#L2333)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2334|[Conversations.](../BLUEPRINT.md#L2334)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2335|[Report downloads.](../BLUEPRINT.md#L2335)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2336|[Empty states.](../BLUEPRINT.md#L2336)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2337|[Error states.](../BLUEPRINT.md#L2337)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2338|[Desktop resizing.](../BLUEPRINT.md#L2338)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2339|[Keyboard accessibility.](../BLUEPRINT.md#L2339)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2341|[A successful build is not proof of correct rendering.](../BLUEPRINT.md#L2341)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R05-2343|[Capture actual screenshots where supported.](../BLUEPRINT.md#L2343)|tests/browser.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2349|[Upload a synthetic project ZIP.](../BLUEPRINT.md#L2349)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R06-2351|[Authorize analysis.](../BLUEPRINT.md#L2351)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R06-2353|[Safely extract and index files.](../BLUEPRINT.md#L2353)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R06-2355|[Detect the technology stack.](../BLUEPRINT.md#L2355)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2357|[Build architecture relationships.](../BLUEPRINT.md#L2357)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2359|[Find known existing issues.](../BLUEPRINT.md#L2359)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2361|[Identify applicable missing capabilities.](../BLUEPRINT.md#L2361)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2363|[Generate project-specific remediation instructions.](../BLUEPRINT.md#L2363)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2365|[Attach the universal restructuring template.](../BLUEPRINT.md#L2365)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2367|[Generate engineering upgrade instructions.](../BLUEPRINT.md#L2367)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2369|[Explain the actual project and files.](../BLUEPRINT.md#L2369)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2371|[Generate three valid DOCX reports.](../BLUEPRINT.md#L2371)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R06-2373|[Download all reports.](../BLUEPRINT.md#L2373)|tests/acceptance.py|VERIFIED|tests/acceptance.py|Retain regression|
|R06-2375|[Restart the application.](../BLUEPRINT.md#L2375)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2377|[Verify persisted results.](../BLUEPRINT.md#L2377)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2379|[Confirm that imported source remains unchanged.](../BLUEPRINT.md#L2379)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|R06-2381|[Do not mark the application complete until this journey is verified or remaining limitations are explicitly documented.](../BLUEPRINT.md#L2381)|tests/acceptance.py|NOT_STARTED|—|Extend acceptance fixtures|
|S01-2389|[Phase 00 — Environment inspection and architecture initialization.](../BLUEPRINT.md#L2389)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2391|[Phase 01 — Repository structure, shared contracts and configuration.](../BLUEPRINT.md#L2391)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2393|[Phase 02 — Backend, database and safe ZIP import.](../BLUEPRINT.md#L2393)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2395|[Phase 03 — Durable analysis orchestration.](../BLUEPRINT.md#L2395)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2397|[Phase 04 — File intelligence and framework detection.](../BLUEPRINT.md#L2397)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2399|[Phase 05 — Architecture and dependency mapping.](../BLUEPRINT.md#L2399)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2401|[Phase 06 — Existing issue investigation.](../BLUEPRINT.md#L2401)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2403|[Phase 07 — Engineering completeness assessment.](../BLUEPRINT.md#L2403)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2405|[Phase 08 — Legal and privacy applicability.](../BLUEPRINT.md#L2405)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2407|[Phase 09 — Actual AI provider integration.](../BLUEPRINT.md#L2407)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2409|[Phase 10 — Prompt generation.](../BLUEPRINT.md#L2409)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2411|[Phase 11 — DOCX generation.](../BLUEPRINT.md#L2411)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2413|[Phase 12 — Frontend shell and design system.](../BLUEPRINT.md#L2413)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2415|[Phase 13 — All primary frontend screens.](../BLUEPRINT.md#L2415)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2417|[Phase 14 — Real analytics and Ask AI.](../BLUEPRINT.md#L2417)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2419|[Phase 15 — Integration, debugging and acceptance testing.](../BLUEPRINT.md#L2419)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2421|[Do not build all frontend screens with mock data and postpone the backend indefinitely.](../BLUEPRINT.md#L2421)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2423|[Implement functional vertical slices.](../BLUEPRINT.md#L2423)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2427|[Real upload → Real backend record → Real file inventory → Real frontend display.](../BLUEPRINT.md#L2427)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S01-2429|[Then extend the same verified architecture.](../BLUEPRINT.md#L2429)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2435|[Inspect.](../BLUEPRINT.md#L2435)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2437|[Implement.](../BLUEPRINT.md#L2437)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2439|[Self-audit.](../BLUEPRINT.md#L2439)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2441|[Debug.](../BLUEPRINT.md#L2441)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2443|[Test.](../BLUEPRINT.md#L2443)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2445|[Integrate.](../BLUEPRINT.md#L2445)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2447|[Verify.](../BLUEPRINT.md#L2447)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2449|[Record.](../BLUEPRINT.md#L2449)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2451|[Continue.](../BLUEPRINT.md#L2451)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2453|[If a confirmed defect appears, investigate its root cause and correct it.](../BLUEPRINT.md#L2453)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2455|[Do not repeatedly perform identical unsuccessful operations.](../BLUEPRINT.md#L2455)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2457|[Use bounded correction loops.](../BLUEPRINT.md#L2457)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S02-2459|[Continue independent work when an external dependency is blocked.](../BLUEPRINT.md#L2459)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2465|[Requirement ID.](../BLUEPRINT.md#L2465)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2466|[Specification section.](../BLUEPRINT.md#L2466)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2467|[Implementation location.](../BLUEPRINT.md#L2467)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2468|[Status.](../BLUEPRINT.md#L2468)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2469|[Acceptance criteria.](../BLUEPRINT.md#L2469)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2470|[Tests.](../BLUEPRINT.md#L2470)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2471|[Evidence.](../BLUEPRINT.md#L2471)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2472|[Remaining work.](../BLUEPRINT.md#L2472)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2476|[NOT_STARTED.](../BLUEPRINT.md#L2476)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2478|[IN_PROGRESS.](../BLUEPRINT.md#L2478)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2480|[IMPLEMENTED_UNVERIFIED.](../BLUEPRINT.md#L2480)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2482|[VERIFIED.](../BLUEPRINT.md#L2482)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2484|[PARTIAL.](../BLUEPRINT.md#L2484)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2486|[BLOCKED.](../BLUEPRINT.md#L2486)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2488|[NOT_APPLICABLE.](../BLUEPRINT.md#L2488)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S03-2490|[Do not silently remove requirements.](../BLUEPRINT.md#L2490)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2494|[Maintain one canonical project state record.](../BLUEPRINT.md#L2494)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2498|[Completed requirements.](../BLUEPRINT.md#L2498)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2499|[Current phase.](../BLUEPRINT.md#L2499)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2500|[Actual verified functionality.](../BLUEPRINT.md#L2500)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2501|[Failed tests.](../BLUEPRINT.md#L2501)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2502|[Remaining blockers.](../BLUEPRINT.md#L2502)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2503|[Exact next implementation actions.](../BLUEPRINT.md#L2503)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2505|[Do not claim background execution.](../BLUEPRINT.md#L2505)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S04-2507|[Do not claim that all work is complete when execution has stopped.](../BLUEPRINT.md#L2507)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2513|[Actual repository structure.](../BLUEPRINT.md#L2513)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2514|[Installation instructions.](../BLUEPRINT.md#L2514)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2515|[Environment configuration.](../BLUEPRINT.md#L2515)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2516|[Launch commands.](../BLUEPRINT.md#L2516)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2517|[Implemented feature list.](../BLUEPRINT.md#L2517)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2518|[Actual test results.](../BLUEPRINT.md#L2518)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2519|[AI connection status.](../BLUEPRINT.md#L2519)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2520|[Analysis coverage limitations.](../BLUEPRINT.md#L2520)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2521|[DOCX generation evidence.](../BLUEPRINT.md#L2521)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2522|[Actual frontend verification.](../BLUEPRINT.md#L2522)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2523|[Known defects.](../BLUEPRINT.md#L2523)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2524|[Remaining blockers.](../BLUEPRINT.md#L2524)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|
|S05-2526|[Clearly distinguish verified functionality from incomplete functionality.](../BLUEPRINT.md#L2526)|docs/VERIFICATION.md|NOT_STARTED|—|Reconcile open items with delivery evidence|## Phase 2 acceptance criteria

| ID | Criterion | Status | Implementation and evidence |
|---|---|---|---|
| WP13.1 | Verify provider terms and API references | VERIFIED | Phase 2 verification record links the official references |
| WP13.2 | Qualify live model roles, latency, cancellation, streaming and rate limits | BLOCKED | Gemini API age eligibility. No live tests or billing changes |
| WP13.3 | Qualify optional providers | NOT_STARTED | No optional providers were activated or verified |
| WP14.1 | Ground local findings in cross-file source evidence | VERIFIED | issueInvestigator.ts and named-binding test |
| WP14.2 | Reject out-of-bounds source ranges and contradictory capability records | VERIFIED | jobOrchestrator.ts, parser tests and report matrix |
| WP14.3 | Implement and qualify all AI supervisor responsibilities | PARTIAL | Local consistency checks and existing supervisor. Live reasoning unverified |
| WP15.1 | Parse Python and identify real declaration positions | VERIFIED | structure.ts and Python grammar test |
| WP15.2 | Parse JS and TS imports, exports and symbols | VERIFIED | structure.ts and binding fixtures |
| WP15.3 | Verify framework routes and monorepo semantics | PARTIAL | Parameterized route fixture and mixed monorepo matrix. Full semantic analysis pending |
| WP16.1 | Expand versioned capabilities and applicability | PARTIAL | capabilityAssessor.ts and nine-fixture matrix. Coverage remains heuristic |
| WP16.2 | Provide relevant extension paths and uncertainty | VERIFIED | Capability path validation and applicable-gap prompt matrix |
| WP17.1 | Cover every confirmed defect and applicable missing or partial capability | VERIFIED | matrix.py checks exact IDs throughout all cases |
| WP17.2 | Preserve the exact canonical template and complete dynamic prompts | VERIFIED | acceptance.py and matrix.py |
| WP17.3 | Validate the browser prompt viewer and clipboard | VERIFIED | browser.py compares full strings |
| WP18.1 | Produce three reports for each requested fixture class | VERIFIED | matrix.py generated 27 DOCX files across nine fixtures |
| WP18.2 | Show partial status and include all meaningful files | VERIFIED | covers and handbook text comparisons in matrix.py |
| WP18.3 | Inspect content and Word page layout across the full matrix | PARTIAL | All fixtures inspected programmatically. Three monorepo reports inspected in Word |
| WP19.1 | Review primary screens and upgrade graph, pipeline and report navigation | VERIFIED | Before and after screenshots, browser.py and visual inspection |
| WP19.2 | Verify keyboard operation, zoom and access needs | PARTIAL | Keyboard navigation and CSS zoom passed. Native zoom and assistive technology pending |
| WP20.1 | Recover from process interruption during local stages | VERIFIED | recovery.py exercised five stages or intake phases |
| WP20.2 | Preserve cancellation and historical evidence | VERIFIED | recovery.py and acceptance.py |
| WP20.3 | Verify cloud interruption and provider revocation | BLOCKED | No live inference |
| WP21.1 | Record authoritative DPDP timing, date and uncertainty | VERIFIED | legalAssessor.ts and official references in the Phase 2 verification |
| WP21.2 | Map candidate data flows and update legal references | PARTIAL | Privacy fixture verifies source linkage. Automated updates and jurisdiction review pending |
| WP22.1 | Reduce entry JavaScript with deferred screens | VERIFIED | Build output records the before and after measurements |
| WP22.2 | Bound graph rendering and inventory pagination | VERIFIED | Browser graph, matrix page-size and matching file-intelligence validation |
| WP22.3 | Verify larger interactive performance and resolve dependency warnings | PARTIAL | One 321-file run measured. Third-party warnings and browser profiling remain open |
| WP23.1 | Repeat clean install, type checks, tests, production startup and local flow | VERIFIED | Phase 2 execution logs and browser acceptance |
| WP23.2 | Verify restart, unchanged source, consent and report delivery | VERIFIED | HTTP, browser, fixture matrix and interruption evidence |
| WP23.3 | Verify authorized live inference and measured usage | BLOCKED | No eligible live qualification performed |
