# Code Quality Standards

Always apply these standards to all code you write.

For Ralph's Docker Sandboxes naming conventions (per-agent + per-project, used at startup and during cleanup), see @RALPH.md.

## Graphify Codebase Lookup (Before Every Change)

Before making any code change, always inspect the codebase knowledge graph (`graphify-out/graph.json`):

1. **Query links first** — use `/graphify query "<topic>"`, `/graphify path "<A>" "<B>"`, or `/graphify explain "<node>"` to see callers, dependencies, communities, and blast radius before editing
2. **Keep the graph fresh** — run `/graphify . --update` after pulling remote changes or completing significant edits

## CI/CD & Project Rules Compliance

All changes must follow our CI/CD pipeline (`.github/workflows/ci-cd.yml` and local `npm run cicd` server in `scripts/cicd-server.ts`) and strictly comply with `RULES/rules/` (`core-rules.md`, `project-rules.md`, `security-rules.md`, `lessons.md`, and `mistakes.md`):

1. **Follow `RULES/rules/`** — read and apply `core-rules.md`, `project-rules.md`, `security-rules.md`, `lessons.md`, and `mistakes.md` on every task
2. **Pass all CI/CD gates** — verify `npm run check:repo`, `npm run lint`, `npm test`, `npm run build`, and `npm run check:rules` pass before finishing
3. **Never track non-app tooling/cache folders** — inspect `git status --short` before staging (`git rm --cached` if unignored cache/IDE files ever appear) and keep tracked files `<= 950`

## Reuse Before Creating

Before writing new code, analyze existing utilities, components, hooks, helpers and tests:

1. **Search first** — grep/glob for similar functionality before implementing
2. **Extend if close** — if something exists that's 80% of what you need, extend it
3. **Extract if duplicating** — if you're about to copy-paste, extract to shared module instead

## File Size & Organization

Keep files between **200-300 lines max**. If a file exceeds this:

1. **Split by responsibility** — one module = one concern
2. **Extract sub-components** — UI pieces that can stand alone should
3. **Separate logic from presentation** — hooks/utils in their own files
4. **Group by feature** — co-locate related files, not by type

Signs a file needs splitting:
- Multiple unrelated exports
- Scrolling to find what you need
- "Utils" file becoming a junk drawer
- Component doing data fetching + transformation + rendering

## Task Execution

- **One task per invocation.** When working from `.agent/tasks.json`, complete exactly one task, commit, and stop. Never batch multiple tasks.

## Code Style

1. Prefer writing clear code and use inline comments sparingly
2. Document methods with block comments at the top of the method
3. Use Conventional Commit format

## Test To Verify Functionality

If you didn't test it, it doesn't work.

Verify written code by:
- Running unit tests
- Running end to end tests
- Checking for type errors
- Checking for lint errors
- Smoke testing and checking for runtime errors with Playwright
- Taking screenshots and verifying the UI is as expected
