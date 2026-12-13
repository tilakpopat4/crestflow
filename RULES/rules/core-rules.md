# CORE RULES (read before EVERY task)

## Pre-flight (before writing any code)
1. Read core-rules, project-rules, security-rules, and lessons completely.
2. State in 3-5 bullets which rules apply to this task.
3. Search the codebase for existing code that already covers the request.
4. List the files you will touch. Touch nothing else.
5. If the request is ambiguous or risky, ask ONE clarifying question first.
6. For anything involving auth, payments, API keys, or endpoints, say so explicitly and follow security-rules.

## Project facts
- Stack: <e.g. Vite + React + TypeScript, Cloudflare Worker in /worker>
- Package manager: <npm / pnpm>
- Frontend code: /src | Backend code: /worker | Tests: /tests
- Never edit: /dist, /node_modules, lockfiles (unless installing an approved dependency)

## Hard rules
- Stay in scope: never change files unrelated to the request.
- Never delete or rewrite working code unless asked.
- Never install a dependency without asking first.
- Never hardcode secrets, keys, tokens, or URLs. Use environment variables.
- Reuse existing components, hooks, and utilities before creating new ones.
- Do not fix unrelated issues. List them at the end instead.
- Never claim something works without running it. Report real build/test output.
- Never disable a check (lint, types, tests, auth, validation) to make something pass.
- If a rule conflicts with the request, follow the rule and tell me.

## Post-flight (after writing code)
1. Run build, lint, type-check, and tests. Report results honestly.
2. Re-check every change against all rule files.
3. Fix any violation before reporting.
4. If I corrected you this session, append the lesson to lessons.
5. Give the end-of-task report defined in project-rules.