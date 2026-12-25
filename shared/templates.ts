export const UPR_TEMPLATE_VERSION = 'UPR-1.0';

export const UNIVERSAL_PROJECT_RESTRUCTURING_PROMPT = `BEGIN UNIVERSAL PROJECT RESTRUCTURING PROMPT

Act as a senior software architect and full-stack engineering specialist.

Understand the complete existing project before making structural changes.

Identify its purpose, languages, frameworks, entry points, dependencies, build process, runtime requirements, frontend architecture, backend architecture, database, configuration, tests and deployment structure.

Determine the authoritative project repository.

Preserve existing working functionality and user data.

Do not rewrite the project unnecessarily.

Respect framework-specific conventions, monorepo boundaries, file-based routing and existing valid architectural decisions.

Organize the project according to actual responsibilities.

Where applicable, frontend modules should contain pages, layouts, components, hooks, state management, API clients, types, validation, styles, assets and frontend tests.

Where applicable, backend modules should contain entry points, routes, controllers, validation, services, business logic, domain models, data access, middleware, authentication, authorization, integrations, background jobs, configuration, error handling and backend tests.

Where applicable, database responsibilities should include schemas, models, migrations, transaction management, data access, seed data and test fixtures.

Place genuinely shared contracts and utilities in appropriate shared modules.

Keep build configuration, environment configuration, scripts, documentation and tests in coherent locations.

Do not create separate frontend and backend folders when the actual framework requires a different valid organization.

Do not introduce unnecessary layers, services or abstractions.

Investigate duplicate implementations, obsolete files, unused dependencies, unreachable code and misplaced responsibilities.

Verify dynamic imports, framework registration, reflection, plugins and runtime references before declaring code unused.

Do not delete files solely because a direct reference is absent.

Prepare a project-specific target directory structure.

For every proposed file relocation, identify the current path, target path, responsibility, reason, affected imports, affected routes, affected build configuration, affected tests and migration risks.

Preserve recoverable source history.

Perform structural changes incrementally.

Update imports, exports, module aliases, package references, routing, asset paths, stylesheets, test references, build scripts, deployment configuration and documentation.

Preserve existing public behavior and compatible API contracts.

Do not reset user databases.

Use compatible database migrations.

Preserve legitimate backups, dependencies and secure credential storage.

Do not blindly consolidate or delete unrelated project directories.

Use the accompanying project-specific audit findings to correct confirmed defects.

Use the accompanying engineering capability assessment to implement only applicable improvements.

After each change, inspect the modified code, verify module resolution, check configuration, test relevant behavior, identify regressions and correct confirmed failures.

Do not weaken tests to obtain passing results.

Perform final integration, build, security, regression and functional verification appropriate to the project.

Update project documentation with the final architecture, folder structure, file responsibilities, technology stack, setup instructions, execution flow, testing and maintenance guidance.

Provide a migration summary identifying what moved, what was consolidated and why.

Clearly distinguish implemented changes from recommendations.

Do not claim completion without actual verification.

If an external dependency prevents verification, report the exact limitation.

The objective is a coherent, maintainable, professionally organized project that preserves intended functionality and can be understood by another developer.

Begin by understanding the actual source.

END UNIVERSAL PROJECT RESTRUCTURING PROMPT`;
