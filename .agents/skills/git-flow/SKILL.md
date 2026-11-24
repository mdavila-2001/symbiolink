---
name: git-flow
description: Standard Git Flow protocol for SymbioLink. Use when creating, developing, publishing, or integrating branches. Mandates branching from dev, naming feat/<nombre-de-la-feature> or fix/<nombre-de-la-feature>, dedicated remote tracking branch, and PR integration to dev.
---

# Git Flow & Branch Management (SymbioLink)

Every developer, assistant, or automated agent creating or modifying features in SymbioLink must follow this standardized Git Flow workflow.

---

## 1. Golden Rules of Git Flow in SymbioLink

1. **Base Branch is ALWAYS `dev`**:
   - All feature and fix branches must branch from the latest state of `dev`.
   - Direct commits or pushes to `dev` or `main` are **STRICTLY FORBIDDEN**.
2. **Mandatory Naming Nomenclature**:
   - `feat/<nombre-de-la-feature>` for new features, modules, endpoints, or UI views.
   - `fix/<nombre-de-la-feature>` for bugfixes, security patches, or defect corrections.
   - Use lowercase `kebab-case` for `<nombre-de-la-feature>` (e.g., `feat/profile-blocks-tree`, `fix/jti-blacklist-ttl`).
3. **Dedicated Remote Branch ("Remoto Propio")**:
   - Every active branch must be published and tracked on origin with its own remote branch:
     `git push -u origin <branch-name>`
   - Isolated tracking protects unmerged work and triggers isolated CI/CD pipelines.
4. **Integration via Pull Request (PR)**:
   - Changes are merged into `dev` exclusively via Pull Requests once all Quality Gates pass.

---

## 2. Step-by-Step Workflow

### Step 1: Synchronize and Branch off `dev`
```bash
# Ensure local dev is up-to-date
git checkout dev
git pull origin dev

# Create and checkout feature or fix branch
git checkout -b feat/<nombre-de-la-feature>
# or
git checkout -b fix/<nombre-de-la-feature>
```

### Step 2: Develop and Commit with Conventional Commits
All commits must strictly follow Conventional Commits:
`<type>(<scope>): <imperative present-tense description>`

Allowed types: `feat`, `fix`, `refactor`, `test`, `docs`, `infra`.

```bash
git add <files>
git commit -m "feat(profile): implement composite tree block parser"
```

### Step 3: Publish to Dedicated Remote Branch ("Remoto Propio")
```bash
git push -u origin feat/<nombre-de-la-feature>
```

### Step 4: Run Verification & Quality Gates
Before creating or requesting PR review:
```bash
# Check infrastructure guardrails
node infra/scripts/check-infra-guardrails.mjs

# Execute tests for the touched ecosystem (Angular / Java / Python / NestJS)
# e.g.:
npm --prefix apps/symbiolink-web-client run test -- --watch=false
```

### Step 5: Integration & Cleanup
- Open a Pull Request from `feat/<nombre-de-la-feature>` into `dev`.
- After PR is approved and merged into `dev`:
```bash
git checkout dev
git pull origin dev
git branch -d feat/<nombre-de-la-feature>
git push origin --delete feat/<nombre-de-la-feature>
```

