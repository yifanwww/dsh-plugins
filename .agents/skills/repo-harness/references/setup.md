# Set up or repair the harness

## Choose the scope

- **Bootstrap** a repository with little guidance by establishing a minimal map, essential
  conventions, and a way to validate changes.
- **Adopt in an established repository** by mapping existing practices to the guidance below.
  Fill demonstrated gaps and preserve project-specific conventions, names, and layout.
- **Repair a specific problem** by using the [drift audit](engineering.md#reconcile-drift) on
  the affected area. Move or rewrite content only where needed to resolve the problem.

## Inspect before writing

Inspect applicable agent instructions and local skills for overlapping or conflicting guidance.
Identify one owner for each shared practice and link to it from other entry points. Keep reusable
procedures in skills and project-specific commands, constraints, and exceptions in repository
guidance. Preserve existing ownership where it works.

Within scope, read `README.md`, dependency/build manifests, runtime entry points, existing docs,
validation configuration, and architecture enforcement. Inspect data stores, deployment, and CI
configuration where present. Identify the repository's applications, services, libraries, tools,
and shared packages, their runtime/state owners, and project-specific operating constraints.

Read [documentation guidance](documentation.md) before drafting.

Assess enforcement and validation feedback using [engineering guidance](engineering.md). Include
the checks and feedback improvements required by the requested setup scope; creating docs alone
does not establish a complete engineering harness.

## Select the documentation set

Choose guides from the areas and engineering concerns found during inspection. The paths below
are defaults for missing documentation; reuse an existing equivalent when it already owns the
content. The set can include several areas, such as backend and frontend in a full-stack project.

| Project area                  | Default guides                                                          | Appropriate content                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Backend services and workers  | `docs/BACKEND.md`                                                       | Service boundaries, request/job handling, contract validation, data access, transactions/migrations, errors, retries, and idempotency |
| Client applications with a UI | `docs/FRONTEND.md`; `docs/DESIGN.md` for visual/interaction conventions | UI composition, state and data loading, runtime bridges, accessibility, and visual/interaction rules                                  |
| Libraries and SDKs            | `docs/LIBRARY.md`                                                       | Public API boundaries, compatibility/versioning, supported runtimes, extension points, and library testing conventions                |
| CLIs and developer tools      | `docs/CLI.md`                                                           | Command structure, configuration, input/output, exit/error behavior, and automation conventions                                       |
| Data processing               | `docs/DATA.md`                                                          | Repository-owned datasets, pipeline stages, schema changes, reproducibility, validation, and recovery                                 |
| Infrastructure and operations | `docs/OPERATIONS.md`                                                    | Environment ownership, provisioning, deployment, rollback, operational checks, and incident recovery                                  |

Create additional area or subsystem guides when distinct responsibilities need their own home.
Extend these examples to the project's actual areas. Keep a small project's related content
together when an existing guide provides a coherent home.

For a monorepo, keep shared rules in the root map and link to package/service guidance where
conventions differ. Keep validation commands and source paths scoped to their actual owner.

## Shared repository map and current knowledge

Combine the applicable shared documents below with the selected area guides. Create a dedicated
document when it has useful project-specific content to own; keep the set proportional to the
project's needs.

| Destination                         | Purpose                                                                                       |
| ----------------------------------- | --------------------------------------------------------------------------------------------- |
| `AGENTS.md`                         | Brief project orientation, operating rules, commands, and action-oriented pointers to docs    |
| `README.md`                         | Product introduction, getting started, development, and delivery instructions                 |
| `ARCHITECTURE.md`                   | System context, major components, relationships, boundaries, runtime and state ownership      |
| `docs/GOAL.md`                      | Product direction, scope, non-goals, and success criteria when these need a dedicated home    |
| `docs/PRODUCT_SENSE.md`             | User model and product decision principles when distinct from the goal                        |
| `docs/DOCUMENTATION_CONVENTIONS.md` | Repository-specific document ownership, writing, links, diagrams, and maintenance conventions |
| `docs/RELIABILITY.md`               | Reliability guarantees, recovery expectations, and acknowledged limits                        |
| `docs/TESTING.md`                   | Test placement, conventions, validation commands, prerequisites, and evidence limits          |
| `docs/SECURITY.md`                  | Trust boundaries, capabilities, threats, controls, and limits                                 |
| `docs/LOGGING.md`                   | Diagnostic ownership, delivery, and safe context, when a dedicated guide helps                |
| `docs/QUALITY_SCORE.md`             | Current domain/layer quality grades, rationale, and priority improvements                     |
| `docs/TECH_DEBT.md`                 | Concrete unresolved gaps, their impact, and actionable follow-up                              |
| `docs/<subsystem>/`                 | Current subsystem explanations when details would overwhelm the overview                      |

Use a [scorecard](quality.md) when comparing areas helps prioritize improvements. Reassess
affected grades when the evidence changes. Use a debt tracker for gaps that need follow-up
across tasks. Update or close entries as the work progresses. Reuse existing assessments and
issue trackers to avoid duplicate records.

Use the [testing guidance](engineering.md#document-testing-practice) for `TESTING.md` or its existing
equivalent; a small project's coherent development guide can own the same content.

Keep AGENTS concise enough to orient a new contributor. Commands and component indexes should
have a clear owner; link to detailed lists when the map becomes unwieldy.

### AGENTS defaults for a new repository

Use a short introduction, essential operating principles, a command table, the source-layout map,
and a key-doc table. Roughly 100 lines is a useful orientation target; adapt it to the repository's
real needs. Keep substantial procedures in linked docs rather than reproducing them in AGENTS.
Keep AGENTS as the repository map.

Use **File** and **When to Read** columns for doc pointers. Describe a task trigger rather than
restating a document title:

| Destination                  | Example reading trigger                                                      |
| ---------------------------- | ---------------------------------------------------------------------------- |
| Architecture                 | Changing ownership, boundaries, or architectural decisions                   |
| Product goals and principles | Understanding product direction or evaluating user-facing changes            |
| Documentation conventions    | Writing, moving, or correcting project docs                                  |
| Reliability and security     | Changing lifecycle, recovery, persistence, authentication, or capabilities   |
| Backend guidance             | Changing service contracts, request/job handling, data access, or migrations |
| Frontend and visual guidance | Changing UI state, accessibility, components, or presentation                |
| Logging                      | Changing diagnostics, failures, or recovery                                  |
| Testing                      | Adding tests, choosing validation commands, or assessing what checks prove   |
| Quality scorecard            | Assessing quality or identifying priority improvements                       |
| Debt tracker                 | Recording or following up on concrete unresolved work                        |

Include pointers for the documents that exist. Do not invent content or requirements merely to
populate a standard table.

Describe actual command behavior and preserve established authorization restrictions. Finite,
non-interactive validation commands are usually suitable for agents. Do not infer universal
human-only restrictions from a command name: inspect its effects and the repository's rules.
Do not run development servers, installers, packaging, deployment, or destructive commands as a
side effect of setting up documentation.

The commands table covers only commands the repository itself introduces: its own scripts, wrappers,
task-runner aliases, and documented workflows. Do not list generic ecosystem or tool commands that
any repository would use. Keep generic prerequisites, such as dependency installation, in the
getting-started documentation instead.

For new command guidance, use **Command**, **Purpose**, and **Agent access** columns. Use exactly
one of these three values for **Agent access**.

- `Safe` means an agent may run the command without human approval.
- `External write` means an agent needs prior human approval to change an external system,
  for example by publishing a package to a registry.
- `Human only` means only a human may run the command.

Inspect script bodies and side effects, including package hooks. Distinguish ordinary finite
validation from long-running or interactive sessions, destructive cleanup, native packaging,
and external writes. Inspect or clarify unresolved consequential effects before running the
command.

## Finish

Check facts against source and configuration, verify relative links and any indexes, and run
formatting checks. Explain what changed and what remains uncertain. Distinguish documented rules
from checks that actually run. Add mechanical checks only when requested or necessary for the
authorized setup scope.
