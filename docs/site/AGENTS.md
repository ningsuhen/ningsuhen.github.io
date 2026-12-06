# SDLC doc: rules for agents

Stored files are plain text for agents. The artifacts UI turns state words into icons and colors for humans. Never write emoji, icons or color names into records or front matter.

Layout: `sdlc.yaml` config and nav; `pages/*.mdx` prose; `records/*.md` R- requirements, D- decisions, K- risks, W- work, Q- owner questions, C- claims; `AGENTS.md` this file (`arta sdlc upgrade --to v2` refreshes it; do not edit).

## Write
- Shortest wording that is not vague. Skip what a model knows (coding, git, tools). Keep facts, decisions, constraints, gates.
- Every base page exists. One that does not apply keeps `status: na` in its front matter (hidden); never delete it.
- A page holds project content only. Run `arta sdlc explain PAGE` for what the template asks of it; never paste that text in.
- Budgets (warn): title 80 chars, done_when 200, work body 600, decision body 1200.
- One fact in one place; cite ids (`W-3`, `D-2`), never copy their text.

## Words
Lowercase, as stored; the UI adds icons.
- work state (derived from the ledger, never stored): ready in_progress blocked done open
- work priority: highest high medium low lowest; size: S M L
- requirement: proposed accepted verified dropped; priority: must should could
- decision: proposed accepted superseded
- risk: open mitigated accepted closed; likelihood, impact: low medium high
- question: open answered
- claim verified: yes secondary partial no; check result cells: pass fail skip na
- In tables a bare word in a Status, State, Priority, Level or Result column renders as a chip. Write `done`, never `Done ✅` or `**done**`.
- Agent-only prose goes in `<Agents title="...">`: collapsed for humans.

## Read
- `arta sdlc brief W-n`: one item and the records it cites. Prefer it to reading pages.
- `arta sdlc status --since REF`: record ids changed since REF.
- Never read `pages/*.html` (UI mocks) or `inputs/`; they are human evidence.
- `arta sdlc check` before every commit; fix each ERROR line as it says.
