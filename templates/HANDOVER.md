# <Project> — Session Handover

Rolling handover passed **session-to-session** so context is never lost and the
history stays traceable.

## Maintenance protocol (read + follow every session)

1. **At the START of a session:** read `CURRENT` below (+ the fact files it
   names). Treat any `file:line` claim as point-in-time — verify against the
   code before asserting it as fact.
2. **At the END of a session:**
   - **Rewrite** `CURRENT` to reflect the new state + the next intended task
     (keep it concise — it is the prompt for the next session).
   - **PREPEND** a dated entry to `SESSION LOG` (newest first). This log is
     **append-only** — never edit or delete past entries; that is the audit trail.
   - Commit.
3. Keep secrets OUT of this file. Reference where they live; don't paste values.

---

## CURRENT

**State as of <YYYY-MM-DD>:** <Two or three sentences. What is true right now,
what just landed, what is deployed where. Not a changelog — a snapshot.>

**Read first (ground truth):** <the fact files that matter for the next task>

**NEXT INTENDED TASK:** <one task, specific enough to start on. If there are
several, rank them and name the top one.>

**END CONDITION FOR THIS SESSION:** <written BEFORE the first edit — "ship
the auth fix, then stop". Open-ended sessions are the ones that run six
hours and produce work the next session reverts.>

**Known-unstable / do not trust:** <anything mid-migration, any claim you
could not verify this session>

---

## SESSION LOG

<!-- Append-only. Newest first. Never edit a past entry. -->

### <YYYY-MM-DD> — <short title of what shipped>
- **Shipped:** <what landed, with commit refs>
- **Decided:** <a decision and, more importantly, what was rejected and why>
- **Learned:** <anything that should become a durable fact — then write it as one>
- **Rework:** <anything reverted from a previous session, and why. Two or
  three of these in a row means sessions are outlasting judgment — treat it
  as a structural signal, not a discipline one.>
- **Left open:** <what the next session inherits>
