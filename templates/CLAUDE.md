# <Project> — working agreement for AI collaborators

<One paragraph: what this is, the stack, and who reads the output. If a
collaborator can infer it from package.json, leave it out.>

Keep this file SHORT. It holds only what cannot be inferred by reading the
code. If it grows past ~100 lines it has become documentation, and it will
be skimmed instead of read.

**The codebase is the source of truth** — docs and session memories can be
stale; verify before acting on them.

## Never rename / never touch

<Identifiers that must live forever, each with the breakage renaming causes.
Typical members: the mobile app id, auth/storage keys, the database name and
user, published image or package names, webhook paths a third party calls.>

- `<identifier>` — <what breaks if this changes>

## Twin files (edit BOTH or neither)

<Deliberate duplication. To a reader this is indistinguishable from a bug,
so label it. Say what diverging silently produces.>

- `<path/a>` ≡ `<path/b>` — <what they are; what divergence causes>

## Chokepoints (route new work through these, don't fork them)

<THE most valuable section. One line per kind of work: what kind, the single
entry point, and what the alternative breaks. Write this first.>

- <kind of work> → `<the one entry point>`. <What forking it breaks.>

## Data & money safety

<Invariants that are expensive to violate: locks, atomic guards, ownership
scoping, migration ordering, anything that silently no-ops. Delete if not
applicable.>

## Verification gates before any ship

<The exact commands, with expected results. Then any baseline caveat for
gates that are already noisy — without it, the gate gets abandoned the first
time it produces unrelated errors.>

```bash
<typecheck command>      # exit 0
<test command>           # all green
```
<`<app>`'s bare <gate> has ~N pre-existing failures — diff against baseline,
don't chase.>

Report failures plainly; never mark work done that isn't verified.

## Session limits

<Reversible work only when tired; irreversible work waits for a fresh
session. Written here rather than left to judgment in the moment, because
judgment is the thing that has degraded.>

No <deploys / schema changes / force-pushes / opportunistic refactors> late
in a long session. A tired session's job is to write a clean handover, not
to ship.

## Operating docs

- `<docs/HANDOVER.md>` — session state and the append-only log
- `<docs/…>` — <what it answers>
