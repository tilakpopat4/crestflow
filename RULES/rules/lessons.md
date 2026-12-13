# LESSONS LEARNED (append-only; newest at the bottom)

How to use: whenever I correct you or you repeat a mistake, add one line here
in the format: [date] Mistake -> Correct behavior. Read this file before every task.
Never delete entries. If two entries conflict, ask me.

- [start] Used a color outside the palette -> Use only palette tokens; ask me if a new color is needed.
- [start] Put dark gray text on a dark gray background -> Check every text/background pair before finishing.
- [start] Built a second version of an existing page or component -> Search first and reuse the existing one.
- [start] Left unused files behind -> Verify and clean up at the end of every task.
- [start] Built UI with buttons that do nothing -> Every control must work or not exist.
- [start] Trusted a value sent by the client (price, plan, user ID) -> Decide it on the server.
- [start] Added an endpoint without authentication -> Deny by default; require auth and ownership checks.
- [start] Put a secret key where the browser can see it -> Secrets stay in the worker only.
- [2026-12-13] Swept graphify-out/, .agents/, .cursor/, .claude/, .codex/, and .github/skills via blind 'git add -A', hitting 1,442 tracked files and breaking 1,000-file imports -> Keep tooling/cache folders in .gitignore, inspect 'git status --short' before staging, and pass 'npm run check:repo' (<= 950 files) in CI/CD before every push.
