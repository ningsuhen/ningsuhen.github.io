# SDLC doc: rules for agents

`arta sdlc upgrade` rewrites this file; do not edit it.

## Write
- Shortest wording that is not vague; keep facts, decisions, constraints, gates. One fact in one place; cite ids (`W-3`, `D-2`), never copy their text.
- A page holds project content only. `arta sdlc explain PAGE` says what the template asks of it.
- Replace or delete each `<Example>` block and lorem text. A page that does not apply keeps `status: na`.
- State words are bare and lowercase (`done`, not `Done ✅`); `check` lists them.
- Agent-only prose goes in `<Agents title="...">`.
- Budgets (warn): title 80 chars, done_when 200, work body 600, decision body 1200.

## Read and edit
- `show ID`, `find TEXT`, `brief W-n`, `status --since REF`: never Read `records/*.md` whole or `rg` it.
- `set ID FIELD VALUE` edits one field and validates it; do not hand-edit records.
- Never read `pages/*.html` or `inputs/`. Run `check` before every commit; fix each ERROR as it says.

## Gates (`check` and `done` enforce them)
- Finding `bad`/`warn`: `arta sdlc prove "title" "cmd"` or `--judgment "why, at path:line"`; or cite a done W-, accepted D- or brainstorm. Commit `proofs.jsonl`.
- Decision `one_way: true`: a rejected option or a resolving brainstorm link.
- `tags: [bug]` needs `repro:`; claim records its failure, `done` needs it to pass.
- `done` refuses when `verify`, `done_when` or `repro` changed after the claim, until `log W-n --changed FIELD "why"`.
- Requirement `verified`: a done W- covers it. Risk `mitigated`/`closed`: cites a done W-; `accepted`: `accepted_by: D-n`; `seen:` at two and open: cite a filed W-.
- `claim` refuses a `where` that meets a live claim (`--force` is logged). A work item not done and not `run_by: person` needs a `verify` that proves something; empty or `true`/`echo` is an ERROR.
- Risk or decision `applies: "glob"`: `brief` lists it for a `where` that meets it.

<!-- template-content: 5 -->

## Page guides
`arta sdlc explain PAGE` prints each page's guide (the section for it in `guides.md`).
