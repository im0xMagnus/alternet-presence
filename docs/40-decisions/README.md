# Decisions

One file per judgement call that a later reader could reasonably have made differently. Named
`YYYY-MM-DD-short-title.md`, one page, four sections:

```
## Question      what had to be decided
## Options       each option and its cost
## Chosen        the option taken
## Blast radius  what this commits us to, incl. in-place data
```

Behaviour that changes accepted inputs, stored rows, ordering, or a credential's lifetime gets
a file here before the code. Platform limits from [`../10-platform/limits.md`](../10-platform/limits.md)
are not decisions — work within them or record why we can't.

No files yet; nothing is built.
