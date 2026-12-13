---
name: git-conventional-commit
description: >-
  Write commit messages as Conventional Commits, subject only, never a body. Use when committing or
  asked for a commit message — "commit this", "amend the message".
---

Use Conventional Commits, subject only: `<type>(<scope>): <description>`. Do not add a body.

These are project conventions, not Conventional Commits defaults:

- `docs(skills): ...`: when only skill changes
- `docs(agents): ...`: when only AGENTS.md changes
- `chore(...): ...`: when only dependency, script and configuration changes
