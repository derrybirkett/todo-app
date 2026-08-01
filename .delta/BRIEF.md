# Feature Brief: Undo Last Delete

**Date:** 2026-08-01
**Priority:** High
**Estimated complexity:** Medium

## What to build
Deleting a todo is currently instant and irreversible — one stray `d` press and the item is gone forever. Give the user a way to take it back: after a delete, an unobtrusive inline "Deleted '<title>' — Undo" notice appears, and pressing `u` restores the most recently deleted todo. The restored todo comes back with its original title and completed state, so an accidental keystroke costs nothing.

## Acceptance criteria
- [ ] After deleting a todo (via `d` or the delete button), an inline notice appears showing the deleted todo's title and an Undo control
- [ ] Pressing `u` (when not typing in an input/textarea/select/contenteditable and the help overlay is closed) restores the most recently deleted todo
- [ ] Activating the Undo control with mouse/touch, or with the keyboard via Tab + Enter, restores the same todo
- [ ] The restored todo reappears in the list with its original title and its original completed state, and persists across a page reload
- [ ] Only the single most recent delete is undoable; after a successful undo the notice disappears and pressing `u` again does nothing
- [ ] The notice auto-dismisses after a short delay, and a second delete replaces the notice rather than stacking a new one
- [ ] Pressing `u` when nothing has been deleted (or after the notice dismissed) is a no-op — no errors, no console noise
- [ ] The `u` / undo shortcut is documented in the keyboard cheatsheet overlay
- [ ] The notice is mobile responsive — fits within the viewport with no horizontal overflow, long titles truncate, tap target is at least 44px
- [ ] Unit tests cover: undo via `u`, undo via the control, no-op when nothing was deleted, and suppression while typing in an input

## Constraints
- Stack: Next.js, Tailwind + shadcn, Prisma + SQLite (local) / Neon Postgres (prod), Vitest + Playwright
- Read the relevant guide in `node_modules/next/dist/docs/` before writing code — this Next.js has breaking changes
- Keyboard-first: the whole flow must be completable without a mouse
- Speed-first: the notice appears immediately on delete, no waiting on a round trip
- Minimal UI: a single quiet line, not a heavy modal or floating chrome stack
- Mobile responsive required
- Use only the allowed dependencies in `config.yml` — no new toast/notification library
- Honour the `avoid:` list — no auth, no sharing, no push notifications, no drag-and-drop
- Reuse the existing `isTypingTarget` guard and the single window keydown handler in `todo-list-client.tsx`

## Out of scope
- An undo *stack* / multi-level undo history — only the last delete
- Undo for edits, toggles, or creates
- A trash / archive view or soft-delete UI
- Persisting the undo buffer across page reloads or between browser tabs
- Preserving the deleted todo's original database id or list position
- Installing a third-party toast library
- Drag-and-drop or reordering
