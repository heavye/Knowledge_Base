---
name: <ritual-name>
description: <When to invoke this. One line — it is what the agent matches on.>
---

# <Ritual name>

<One line on what this ships or changes, and the blast radius. If it touches
production, say so here.>

## 1. Gates (all must pass before anything else)

```bash
<command>     # exit 0
<command>     # all green
```
<Any baseline caveat for an already-noisy gate.>

## 2. <Ordering constraint that matters>

<The step whose ORDER is load-bearing — schema before code, asset before the
reference to it, migration before deploy. Say what breaks if reversed.>

## 3. Ship

```bash
<the commands, in order>
```

## 4. Verify

<The smoke checks, and what a healthy response looks like. "It deployed" is
not verification.>

## 5. Record

Update `CURRENT` in the handover; prepend a dated entry to the log.

<!-- Write a ritual the SECOND time you explain the same order of operations,
     not the first. Rituals rot fastest — they encode infrastructure. Re-read
     before trusting after any platform change. -->
