---
layout: guide
title: "Context as a build artifact"
subtitle: "The four-layer system that stops an AI collaborator from confidently rebuilding what you already have"
description: "A maintained-context system for working with AI coding agents: four artifact layers with different lifetimes, a session handover protocol, chokepoint doctrine, and verification gates — with copyable templates."
permalink: /guides/context-as-a-build-artifact/
updated: 2026-08-18
tags: [ai, agents, workflow, documentation, process]
stack: "Any codebase · Claude Code, Cursor, Copilot, Codex"
mermaid: true
---

> **What this is:** a working system for collaborating with AI coding agents over months, not
> minutes. Not prompt tips — four **maintained artifacts** with different lifetimes, a session
> protocol that survives context loss, and gates that stop "done" from being a claim.
>
> It comes from daily use on a multi-app TypeScript monorepo (API, web, admin, mobile) shipped
> to production. Every excerpt is real text from files that are still in use, with anything
> project-specific replaced by placeholders.
>
> Copyable starters: [`templates/`](https://github.com/heavye/Knowledge_Base/tree/main/templates).

---

## 1. Why maintained context beats better prompting

The common diagnosis is that the model forgets. It's the wrong diagnosis, and it sends you
looking for a bigger context window instead of a fix.

The actual failure mode is this: **an agent that cannot see your existing path will
confidently build a second one beside it.** Not badly — often quite well. You get a second
function that formats prices, a second place that sends notifications, a second permission
check with subtly different rules. Nothing looks broken in the diff. Six weeks later two of
them disagree and the bug is unfindable, because the bug is *architectural*.

That reframes the job. You're not writing prompts. You're maintaining the artifacts that
answer, before work starts: what exists, what must never change, what path new work routes
through, and what "finished" means.

| | Ad-hoc prompting | Maintained context artifacts |
|---|---|---|
| Where knowledge lives | In the conversation, lost at session end | In files, versioned with the code |
| New session starts by | Re-explaining the project | Reading four files in a fixed order |
| Guards against duplication | Your memory, if you happen to notice in review | A written chokepoint list the agent reads first |
| "Done" means | The agent said it worked | A named gate ran and its output was shown |
| Cost | Zero up front, compounding tax per session | Minutes per session, compounding *credit* |
| Fails when | Always, gradually | Docs drift from code — which is why staleness is a written rule |

The point isn't ceremony. It's that four small files eliminate whole categories of failure that
no amount of prompt craft touches.

---

## 2. The mechanism

Four layers, each with a **different update cadence**. Conflating them is the usual mistake —
a single sprawling instructions file gets stale because the parts that change hourly and the
parts that change quarterly live in the same document.

| Layer | Artifact | Changes | Owns | Missing it means |
|---|---|---|---|---|
| **Doctrine** | `CLAUDE.md` (or `.cursorrules`, `AGENTS.md`) | Quarterly | Constraints, invariants, chokepoints, gates | Duplicate paths; renamed things that must never rename |
| **Session state** | `HANDOVER.md` | Every session | What just shipped, what's next, the audit trail | Every session re-derives yesterday's decisions |
| **Facts** | One file per fact + an index | When learned | Durable specifics not visible in code | The same question, answered from scratch, forever |
| **Rituals** | `skills/<name>/SKILL.md` | When a process stabilizes | Multi-step procedures with an order that matters | Step 3 gets skipped on the deploy that matters |

The session loop that ties them together:

```mermaid
flowchart TD
    A([Session starts]) --> B[Read doctrine]
    B --> C[Read session state: CURRENT block]
    C --> D[Read the named fact files]
    D --> E{Every claim<br/>verified against code?}
    E -- stale --> F[Correct or discard the claim]
    F --> G[Do the work]
    E -- verified --> G
    G --> H{Named gates pass?}
    H -- no --> G
    H -- yes --> I[Rewrite CURRENT to the new state]
    I --> J[Prepend dated entry to the append-only log]
    J --> K[Write any new durable fact]
    K --> L([Commit])
```

Two arrows carry most of the value. The **stale branch** is what keeps the system honest: every
artifact is treated as a point-in-time claim, never as truth. The **gate loop** is what makes
"done" mean something.

---

## 3. Reference layout

```
CLAUDE.md                       ← doctrine. Short. Constraints, not description.
docs/
  HANDOVER.md                   ← session state + append-only log
  NEXT-SESSION.md               ← the ranked open-work board (optional but load-bearing)
.claude/skills/
  deploy/SKILL.md               ← one ritual per directory
  add-translation-key/SKILL.md
  release-mobile/SKILL.md
<agent-memory>/
  MEMORY.md                     ← index: one line per fact, loaded every session
  <fact-slug>.md                ← one fact per file, typed, cross-linked
```

Sizes from the live system, as a calibration: doctrine **64 lines**, three skills at **~44
lines each**, 63 fact files, and a handover that has grown to ~900 lines because its log is
append-only. If your doctrine file is 400 lines, it isn't doctrine — it's documentation, and
the agent will skim it.

---

## 4. Build it

### Step 1 — Write doctrine as constraints, not description

The instinct is to describe the architecture. Don't: the code already describes the
architecture, and your description will be wrong within a month. Doctrine should contain only
what an agent **cannot infer** by reading the code — the things where the correct action is
counter-intuitive or where being wrong is expensive.

Concretely, four kinds of entry earn their place:

```markdown
## Never rename / never touch
IDs that must stay forever: the mobile app id, the auth storage key, the
database name and user. Renaming any of them silently breaks installed
clients or live infrastructure.

## Twin files (edit BOTH or neither)
`apps/web/lib/<builder>.ts` ≡ `apps/mobile/lib/<builder>.ts` — the same URL
builder, duplicated per platform. Editing one and not the other produces
output that differs by platform and passes every test.
```

The never-rename register exists because a broad rename is exactly the kind of task an agent
does thoroughly and mechanically — including the three identifiers that can never change. The
twin-file rule exists because duplication that is *deliberate* looks identical, to a reader, to
duplication that is a bug.

### Step 2 — Name your chokepoints

This is the highest-leverage section in the file, and the one almost nobody writes.

A chokepoint is the single function or module that new work of a given kind must route
through. Writing them down converts "please don't duplicate things" — advice no agent can act
on — into a lookup table it can.

```markdown
## Chokepoints (route new work through these, don't fork them)
- Outbound email/push → `lib/notify.ts`. Never call the provider SDK directly.
- Any list of items rendered to a user → `decorateItems()`. It is the ONLY
  way badges and permissions reach a card, which is what keeps the list and
  the detail page consistent.
- Background jobs → `withJobLock()` + the job registry, so every job appears
  in the admin observability panel.
- Money mutations → the balance-lock helper. Never write a balance directly.
```

Note the shape: each line says *what kind of work*, *the one entry point*, and *why the
alternative breaks something*. That third clause is what makes it stick — a rule with a stated
consequence survives contact with an agent looking for a shortcut; a bare prohibition doesn't.

### Step 3 — Make staleness an explicit rule

Every artifact here will eventually lie. Say so, in the doctrine, in one line:

```markdown
**The codebase is the source of truth** — docs and session memories can be
stale; verify before acting on them.
```

That sentence is in the live file because of an incident: work was done on the strength of a
remembered fact that had since changed. The rule doesn't prevent staleness — nothing does. It
changes what an agent does when a memory and the code disagree, which is the moment that
actually matters.

### Step 4 — Run a session handover protocol

Context ends. The fix is a file whose job is to be the *next* session's opening prompt. Two
parts, and the split is the whole trick:

- **`CURRENT`** — rewritten every session. Where things stand, what's next. Kept short.
- **`SESSION LOG`** — append-only, newest first, never edited. The audit trail.

The protocol block, as it actually reads in the live file:

```markdown
## Maintenance protocol (read + follow every session)

1. At the START of a session: read `CURRENT HANDOVER` below (+ the memory
   files it names). Treat any `file:line` claim as point-in-time — verify
   against the code before asserting it as fact.
2. At the END of a session:
   - Rewrite the `CURRENT HANDOVER` section to reflect the new state + the
     next intended task (keep it concise — it's the prompt for the next
     session).
   - PREPEND a dated entry to the `SESSION LOG` (newest first). This log is
     append-only — never edit or delete past entries; that's the audit trail.
   - Commit + push.
3. Keep secrets OUT of this file. Reference where they live; don't paste values.
```

Why append-only matters more than it sounds: a rewritable log gets tidied, and tidying is how
you lose the record of the decision you're about to reverse. The append-only half is your
history; the rewritable half is your prompt. Different jobs, one file.

### Step 5 — One fact per file, typed and indexed

Fact storage fails in two opposite ways: one enormous notes file nobody reads, or a hundred
files nobody can find. The shape that works:

- **One fact per file.** Atomic, so it can be corrected or deleted without collateral damage.
- **Typed.** Who the user is · guidance they've given · project state · external references.
  Type tells you whether a fact expires.
- **Indexed.** A one-line pointer per fact in an index file that loads every session. The index
  carries the hook; the file carries the detail.
- **Cross-linked.** Facts reference each other, so pulling one pulls its neighbours.
- **Absolute dates.** "Last week" is a lie by the next session. Write the date.

The discipline that keeps it useful is deletion. A fact that turns out to be wrong gets
removed, not amended into vagueness. An index of 60 sharp facts beats 200 hedged ones.

### Step 6 — Encode a ritual only once it stabilizes

Multi-step procedures with a load-bearing order — deploys, releases, schema changes — belong in
their own file, invocable by name. Don't write these on day one; write them the second time you
notice yourself explaining the same order of operations.

```markdown
---
name: deploy
description: Ship to production with the schema-before-code ritual and
  post-deploy verification.
---

## 1. Gates (all must pass before any push)
<the exact commands, with expected exit codes>

## 2. Schema first (only if the schema changed)
Apply the change to the database BEFORE the code that reads it ships.
Additive and nullable only. Never point a schema-sync tool at production —
it drops objects it doesn't own.

## 3. Ship
<the push commands, in order>

## 4. Verify
<the smoke checks, and what a healthy response looks like>

## 5. Record
Update the handover, log the entry.
```

The reason this works is that it inverts the failure. A prose deploy description invites
improvisation; a numbered ritual with gates at step 1 and verification at step 4 makes skipping
a step a visible act rather than an oversight.

### Step 7 — Define "done" as a gate that ran

The single highest-value sentence you can put in doctrine:

```markdown
## Verification gates before any ship
`npx tsc --noEmit` in the touched app(s), the root test suite, and the
translation-key checker when catalogs changed.
Report failures plainly; never mark work done that isn't verified.
```

Then handle the real-world case where a gate is *already* noisy, because otherwise the rule
gets quietly abandoned the first time it produces 650 pre-existing errors:

```markdown
(the api's bare tsc has ~650 pre-existing errors — diff against baseline,
don't chase)
```

That parenthetical is doing serious work. Without it, an agent facing a wall of unrelated
errors either burns the session fixing them or learns to ignore the gate. With it, the gate
survives in a codebase that isn't clean — which is every codebase.

---

## 5. How to tell whether it's working

Not by asking the agent. By watching for these:

**Working:**
- A fresh session's first move is to read, not to ask.
- It routes new work through an existing chokepoint without being told to.
- It says "the memory claims X, the code says Y" — the staleness rule is live.
- It refuses to call something done because a gate hasn't run.
- You can hand a task to a session that has no memory of last week and get continuity.

**Drifting:**
- Doctrine grew past ~100 lines and now reads like documentation. Cut it back to constraints.
- The handover `CURRENT` block describes three sessions ago. It's being appended to instead of
  rewritten.
- Facts contradict each other. Two files cover the same thing; merge and delete.
- A skill's commands no longer match reality. Rituals rot fastest because they encode
  infrastructure.
- You're re-explaining something for the third time. That's not a prompting problem — it's a
  missing artifact, and the fix is to write it down once.

---

## 6. Pacing — the layer that isn't a file

Four artifacts cover what the agent needs to know. There's a fifth input the whole system runs
on and no file can hold: **how well you are currently thinking.** It belongs in this guide
rather than a wellness aside, because AI collaboration attacks it in a specific and measurable
way.

Writing code by hand is self-limiting. It's slow, it's physical, and fatigue shows up as typos
long before it shows up as bad architecture. Reviewing generated code is neither of those
things. It's fast, it feels effortless, and there is always a next thing already proposed. So
sessions run for hours past the point where your judgment is still worth having, and nothing in
the loop mentions it. I've finished sessions with a headache and no idea how long I'd been
sitting there.

**The cost isn't the tiredness, it's the rework.** The pattern is consistent: decisions made
deep in a long session get reverted at the start of the next one. The code was fine. The
*direction* was wrong. You pay for that ground twice, and the second payment includes unpicking
the first.

There's a reason this bites harder here than ordinary overwork. **An agent implements a bad
decision faithfully, immediately, and at scale.** Your judgment is the only bottleneck left in
the loop, and velocity multiplies whatever that judgment produces — including the wrong call.
Tired, fast, and well-assisted is how you end up with four hundred confident lines pointed in
the wrong direction.

So treat it the way this guide treats everything else: make it a gate, not willpower.

**Declare the end before you start.** A session gets a scope and an end condition written into
`CURRENT` *before* the first edit — "ship the auth fix, then stop" — not an open-ended intention
to work until something feels finished. Open-ended is what runs six hours.

**Use the handover as a sobriety test.** This is the useful trick, and it's free: if you can't
write a coherent `CURRENT` block — a clear statement of where things stand and what's next — you
are too tired to be making decisions, and the honest move is to stop mid-task and let the log
say so. A handover you can't write is data, not an inconvenience.

**Put irreversible actions behind an alertness rule, in doctrine:**

```markdown
## Session limits
No deploys, schema changes, force-pushes, or opportunistic refactors late in
a long session. Reversible work only when tired; the irreversible kind waits
for a fresh session. A tired session's job is to write a clean handover,
not to ship.
```

**Treat rework as a metric.** When you revert yesterday's direction, log it as rework in the
session entry. Two or three of those in a row is not a discipline problem — it's evidence your
sessions are longer than your judgment lasts, and the fix is structural.

**Believe the physical signal.** A headache is a gate that fired. Ignoring it is the same
failure mode as ignoring a test suite that's always red: the signal is real, you just trained
yourself to read it as noise.

None of this is about working less. It's that the artifacts in this guide exist to stop
expensive mistakes, and by a wide margin the most expensive ones I've made were made at hour
six.

---

## 7. Ship checklist

- [ ] Doctrine is **constraints, not description** — and short enough to be read, not skimmed
- [ ] A never-rename register exists, with the consequence of renaming each item stated
- [ ] Chokepoints are named, each with the breakage its bypass causes
- [ ] Deliberate duplication (twin files) is labelled as deliberate
- [ ] Staleness is a written rule: **code wins over docs and memory**
- [ ] Handover splits a rewritable `CURRENT` from an append-only log
- [ ] Facts are one-per-file, typed, indexed, cross-linked, with absolute dates
- [ ] Wrong facts get deleted, not softened
- [ ] Rituals live in their own files, with gates first and verification last
- [ ] "Done" is defined as a named gate that ran, with its output shown
- [ ] Noisy gates have a baseline rule so they don't get abandoned
- [ ] No secrets in any of these files — reference where they live
- [ ] Everything is committed with the code, so it versions alongside what it describes
- [ ] Sessions have a **declared end condition**, written before the first edit
- [ ] Irreversible actions — deploys, schema changes, force-pushes — are gated on being alert,
      written into doctrine rather than left to judgment at hour six

---

## 8. Limits

Stated plainly, because the genre is full of overclaiming.

- **This is a solo-plus-one-agent system.** One person owns every artifact. On a team you'd need
  ownership rules and review for doctrine changes, and the append-only log would want to be per
  workstream. I haven't run it that way and won't pretend to know how it behaves.
- **It costs minutes per session, forever.** Rewriting the handover and pruning facts is real
  upkeep. It pays for itself, but the bill never stops arriving.
- **It assumes an operator in reasonable shape.** Every artifact here is a decision aid, and
  decision aids don't help a decision-maker who is past their useful hours. See §6 — this was
  the most expensive lesson of the lot.
- **It does not replace review.** The system prevents architectural drift and unverified claims.
  It does nothing about a subtly wrong algorithm that passes every gate.
- **Rituals rot fastest.** They encode infrastructure, and infrastructure changes without asking.
  Re-read a skill before trusting it after any platform change.
- **Publishing your own doctrine leaks architecture.** A chokepoint list is, by construction, a
  map of what matters most in your system. Mine isn't reproduced here for that reason — the
  examples above are analogous, and that's the right way to share this.

---

## What I'd do differently

**Write the chokepoint list first.** It was the last section to appear and would have prevented
the most rework. Everything else can be reconstructed; a duplicated path has to be found before
it can be fixed.

**Cap the doctrine file from day one.** It drifted toward description twice and needed cutting
back both times. A hard line limit would have forced the question "is this a constraint?" at
write time.

**Separate the board from the handover earlier.** Mixing "what's next" into the narrative state
made both harder to read. A ranked open-work board as its own file fixed it.

**Log decisions, not just changes.** The append-only log records what shipped. What I actually
reach for months later is *why a path was rejected* — and that was recorded inconsistently at
first.

---

## Templates

Copyable starters for all four layers — an annotated doctrine skeleton, the handover with its
protocol block, a fact-file shape with its index, and a ritual skill:

**[templates/](https://github.com/heavye/Knowledge_Base/tree/main/templates)**

They're deliberately sparse. Fill the constraints in from your own scars, not from mine — a
borrowed rule with no incident behind it is the first one to get ignored.
