# Write and maintain repository documentation

Read existing repository conventions and the relevant source before writing. This guide supplies
default document responsibilities; adapt destinations to the established repository layout.

## Choose the owner

| Document                | Question it answers                                     | Appropriate content                                                                          |
| ----------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| README                  | What is this and how do I use or develop it?            | Introduction, setup, commands, delivery pointers                                             |
| AGENTS                  | Where should a contributor look and what rules apply?   | Repository map, essential constraints, action-oriented doc pointers                          |
| Architecture            | What are the major parts and how do they work together? | System context, components, dependencies, boundaries, state/runtime ownership, key rationale |
| Current subsystem guide | How does this subsystem work today?                     | Detailed internal model, important flows and invariants, implementation entry points         |
| Engineering guide       | What conventions and guarantees must changes preserve?  | Applicable rules, rationale, enforcement, practical limits                                   |
| Testing guide           | How do I test a change, and what do the checks prove?   | Test environments and placement, conventions, commands, prerequisites and evidence limits    |
| Quality scorecard       | Where does quality stand and what needs attention?      | Grading rubric, current domain/layer grades, concise rationale, priority improvements        |
| Debt tracker            | What unresolved work needs follow-up?                   | Concrete gaps, impact, and actionable follow-up                                              |

Update the owner of a fact in place. Other docs should summarize only what helps their reader and
link to the owner for details. Existing content in the wrong file is a reason to relocate it within
an authorized documentation repair, not a reason to perpetuate the mismatch.

Create a guide only when existing documents cannot cover the subject coherently.

A testing guide such as `docs/TESTING.md` owns current testing practice. Follow the
[testing guidance](engineering.md#document-testing-practice) when writing or reviewing it. Keep
reliability requirements in their engineering owner, quality grades in the scorecard, unresolved
coverage work in the debt tracker and past run results in validation records. Link from AGENTS and
related guides, replacing duplicated testing detail within the authorized scope.

## Architecture and subsystem explanations

Start with the system context and major components. Explain how components communicate, who owns
runtime resources and authoritative state, what persists, and why important boundaries exist.
Use representative flows when they clarify the structure.

A process diagram alone does not describe the whole architecture. In an Electron client, for
example, explain both main/preload/renderer boundaries and the product subsystems within main and
renderer. Distinguish shared infrastructure from independently owned runtimes.

Keep directory listings and class names subordinate to this explanation. Link to source entry
points to help navigation. Keep detailed algorithms, settings defaults, and timing values in
the relevant subsystem guide. Build instructions belong with development guidance. Architecture
can explain build constraints that affect the system structure.

Document user-facing behavior in the README or the relevant guide. Describe what users can do,
what they should observe, and how they can recover from errors.

## Quality scorecards

`QUALITY_SCORE.md` is a concise, current scorecard of quality across product domains and
architectural layers. It owns the grading rubric, current grades and rationale, and priority
improvements. Use the [quality guidance](quality.md) to assess and maintain it. Detailed validation
results belong in CI or existing validation records. Track unresolved work in the debt tracker.

## Diagram defaults

When a repository has no diagram conventions, use Mermaid for relationships that are clearer
visually. Select the diagram from what needs explaining:

| Relationship                                             | Diagram                     |
| -------------------------------------------------------- | --------------------------- |
| Components, dependencies, domains, or process boundaries | Graph or block diagram      |
| Ordered interaction among several participants           | Sequence diagram            |
| Branches, decisions, or validation paths                 | Flowchart                   |
| Constrained lifecycle transitions                        | State diagram               |
| Entities and cardinality                                 | Entity-relationship diagram |
| Temporal phases, dependencies, or parallel work          | Gantt or timeline           |

Use tables for lookup/comparison, prose for rationale, numbered lists for short sequences, and code
blocks for signatures or examples. A diagram should express a meaningful relationship, use named
project concepts, be understandable with its nearby explanation, and avoid volatile implementation
detail. Check that labels and arrows agree with the actual design. Diagrams need the same factual
maintenance as prose.

## Evidence and maintenance

Verify current claims against source, configuration, tests, or an identified external source.
State the relevant behavior directly and distinguish requirements, proposals, implemented
guarantees, and known gaps. Routine verification does not need a narrated inspection history.

Keep evidence with the claim or decision it supports, using the form appropriate to the document:

| Document           | Evidence to include                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| Current guides     | Supporting links, relevant versions, and concise limitations or assumptions affecting current claims |
| Quality scorecards | Assessment date, concise grade rationale and relevant limits; supporting links when useful           |
| Validation records | Date, applicable version/revision, method or commands, results, and limits of what is proven         |

State the limits of the available evidence. Distinguish observations from prototypes, automated
checks, and human testing. Include versions or environment details when they affect the claim.
Use the [validation guidance](engineering.md#make-behavior-inspectable) when assessing coverage.

Keep updates focused. Remove duplicated assertions, keep index summaries accurate, and fix links
and plain path references when moving files. Follow the repository's heading and link conventions.

Use the [drift audit](engineering.md#reconcile-drift) for requested documentation maintenance.
