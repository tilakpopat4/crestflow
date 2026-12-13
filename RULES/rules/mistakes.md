# MISTAKES REGISTRY (Hard Guardrails — Never Repeat)

Every entry here documents a real incident in this repository, why it happened, and the automated CI/CD check that blocks it permanently. Read alongside `core-rules.md` and `lessons.md` before any commit or push.

---

## Mistake #1 — Committing Non-App Tooling, IDE Skills, & Cache Folders (`git add -A` Bloat)
- **Incident:** Commits `f9bca5c` (2026-10-13) and `f90d075` / `fd43b8f` (2026-12-12) swept local Graphify caches (`graphify-out/`), IDE/agent skill folders (`.agents/`, `.cursor/`, `.claude/`, `.codex/`, `.github/agents|hooks|skills/`), `.testmuai/`, and transient E2E outputs (`tests/e2e/output-*`) into Git. Tracked files ballooned to **1,442**, exceeding the **1,000-file workspace import cap** and cutting off `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/index.css`, `src/shared/`, `src/hooks/`, `src/lib/`, and `src/context/`.
- **Why it happened:**
  1. `.gitignore` omitted local agent/IDE/cache paths (`graphify-out/`, `.agents/`, `.cursor/`, `.claude/`, `.codex/`, `.github/skills/`, `.github/agents/`, `.github/hooks/`, `.testmuai/`, `tests/e2e/output-*/`).
  2. Blanket `git add -A` was executed without inspecting `git status --short` or running a tracked-file count gate before pushing.
- **Permanent Rules (Zero Exceptions):**
  1. **Never track non-app tooling/cache folders in Git:** `graphify-out/`, `.agents/`, `.cursor/`, `.claude/`, `.codex/`, `.agent/`, `.github/agents/`, `.github/hooks/`, `.github/skills/`, `.testmuai/`, `.impeccable`, `.impeccable.md`, and `tests/e2e/output-*/` must remain ignored in `.gitignore`. Keep only `.github/workflows/` inside `.github/`.
  2. **Never run blind `git add -A` without reviewing `git status --short`:** Always inspect newly untracked paths first, or stage explicit paths (`git add <file...>`).
  3. **Hard Tracked-File Budget (`<= 950`):** Total tracked files in `git ls-files` must stay **strictly `<= 950`** (leaving safety headroom below 1,000).
  4. **Mandatory CI/CD Gate:** Both local verification and GitHub CI run `npm run check:repo` and `npm run check:rules` (which fails on any forbidden tracked path, missing `.gitignore` exclusion, or count `> 950`).
- **Recovery command if ever tripped locally:**
  `git rm -r --cached <forbidden-folder>` followed by `npm run check:repo`.
