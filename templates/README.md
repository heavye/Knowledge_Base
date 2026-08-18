# Templates — the four context layers

Copyable starters for the system in
**[Context as a build artifact](https://heavye.github.io/Knowledge_Base/guides/context-as-a-build-artifact/)**.

| File | Layer | Goes where |
|---|---|---|
| [`CLAUDE.md`](./CLAUDE.md) | Doctrine | Repo root (rename to `.cursorrules` / `AGENTS.md` for other tools) |
| [`HANDOVER.md`](./HANDOVER.md) | Session state | `docs/HANDOVER.md` |
| [`MEMORY.md`](./MEMORY.md) + [`memory-entry.md`](./memory-entry.md) | Facts | Wherever your agent keeps memory |
| [`skills/example-ritual/SKILL.md`](./skills/example-ritual/SKILL.md) | Rituals | `.claude/skills/<name>/SKILL.md` |

## How to start

Don't fill all four in on day one. In order of payback:

1. **Doctrine, chokepoints section only.** Even three lines beats none — it's what stops a second
   parallel path from being built beside your existing one.
2. **The gates line.** Define "done" as a named check that ran. One sentence.
3. **Handover**, the first time a session ends with work half-finished.
4. **Facts**, the first time you answer the same question twice.
5. **A ritual**, the second time you explain the same order of operations.

Every `<angle-bracket>` is a placeholder. Delete any section you have nothing real to put in —
an empty heading teaches an agent that the file is decorative.

## The one rule that matters

Fill these from **your own** incidents. A constraint with a real consequence behind it
(`renaming this breaks every installed client`) gets respected. A borrowed best practice with no
scar behind it is the first line to get ignored.
