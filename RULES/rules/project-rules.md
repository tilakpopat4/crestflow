# PROJECT RULES

## 1. Color palette (strict)
Only these colors may be used anywhere. No other hex values, no default framework colors, no opacity or gradient tricks that create new colors.

| Token | Hex | Use |
|---|---|---|
| surface-900 | #1A1A1A | darkest background |
| surface-800 | #1E1E1E | page background |
| surface-700 | #212121 | cards, panels |
| surface-600 | #242424 | raised elements |
| surface-500 | #282828 | inputs, hover states |
| surface-400 | #333333 | borders, dividers, selected rows |
| text-muted | #666666 | hint text on LIGHT backgrounds only |
| text-secondary | #AAAAAA | secondary text on dark backgrounds |
| text-primary | #F1F1F1 | main text on dark; background for light sections |
| accent | #E1002D | primary buttons, active states, alerts |

- Define these once as CSS variables or theme tokens. Components reference tokens only. Never type a raw hex inside a component.
- If a design needs a color outside this palette, STOP and ask me.

### Text vs background (never the same, anywhere, anytime)
- Text color must never equal or nearly equal its background color.
- Dark grays (#1A1A1A to #333333) are never used as text on each other.
- On dark backgrounds: text = #F1F1F1 or #AAAAAA.
- On #F1F1F1 backgrounds: text = #1A1A1A, #333333, or #666666.
- On #E1002D backgrounds: text = #F1F1F1.
- #E1002D as text: dark backgrounds only, bold or large only.
- #666666 text: light backgrounds only.
- Applies to ALL states: default, hover, focus, active, disabled, placeholder, selected, icons, borders, SVG fill and stroke, toasts, modals, tooltips, and error messages.
- Before finishing, list every text/background pair you touched and confirm each is readable.

## 2. Usable interface only
- Every screen has one clear purpose and a visible way in and out (nav, back, or close).
- Every button, link, and input does something real. No dead controls, fake data, placeholder buttons, or "coming soon" UI unless I ask.
- One primary action per screen. Labels are plain and unambiguous.
- Anything that fetches data needs loading, empty, and error states.
- Forms show clear validation messages and a success state.
- Disabled or unavailable actions must explain why.
- Must work on mobile and desktop widths.
- If a request would produce a confusing or unusable interface, STOP and ask me.

## 3. No duplicates
- Before creating any page, component, hook, util, style, type, or API route, search the codebase for an existing one.
- If it exists, reuse or extend it. Never build a second version "for another place."
- If the existing one needs changes, edit it so every place benefits, and tell me which other places are affected.
- Never create names like Button2, NewHeader, Header_v2, copy, old, temp, or backup.
- One source of truth for each: routes, colors, API clients, types, constants.

## 4. Codebase cleanup (end of EVERY task)
1. Find files, exports, and dependencies my task made unused.
2. Verify each is truly unused: search imports, routes, dynamic references, configs, and worker bindings.
3. Show me the list and the reason for each.
4. Delete only the ones that pass verification.
5. Remove dead code, unused imports, commented-out code, and stray console.log in files you touched.

Never delete: config files, .env*, wrangler config, migrations, lockfiles, tests, docs, public assets referenced anywhere, or .agent files. When unsure, list under "Possibly unused" and let me decide.

## 5. End-of-task report (mandatory)
- ✅/❌ Palette followed (no raw hex, no same-color text/background)
- ✅/❌ Interface usable (no dead controls, states covered)
- ✅/❌ No duplicates (what existing code was reused)
- ✅/❌ Security checklist passed (see security-rules)
- ✅/❌ Build, lint, types, tests: <real results>
- Files changed: <list>
- Files deleted: <list> | Possibly unused: <list>
- Out-of-scope issues noticed: <list>