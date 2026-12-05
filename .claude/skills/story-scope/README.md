# story-scope

An agent skill for drafting, revising, line-editing, and auditing fiction, narrative nonfiction, and essays. It starts from the intended reader and the writer's voice, checks story structure before wording, and line-edits specific spans against seven fixed categories.

## Origin

The skill is named after and adapted from this paper:

> Jenna Russell, Rishanth Rajendhran, Chau Minh Pham, Mohit Iyyer, and John Wieting. *StoryScope: Investigating idiosyncrasies in AI fiction*. COLM 2026. arXiv:2604.03136. [Abstract and versions](https://arxiv.org/abs/2604.03136), [PDF](https://arxiv.org/pdf/2604.03136), [authors' repository](https://github.com/jenna-russell/storyscope).

The paper extracts 304 narrative features from human and AI short stories and reports which structural choices distinguish the two corpora. The skill's narrative checklist adapts the 30 core features from Appendix I of the paper into craft decisions. The section and table numbers cited in the references refer to version 6 of the paper, dated 2026-08-10. The core-feature figures were recomputed from the feature data the authors released and reproduce the paper's table; the sources reference records the check and the taxonomy id of each feature.

The skill is not the authors' work, classifier, or benchmark. The paper discovers discriminative features; it does not test whether reversing them improves writing. The craft guidance here is an editorial adaptation, not a validated formula for quality, and it makes no claim about authorship detection or undetectability.

Nine further sources supply the line-editing categories and over-represented constructions, narrative vocabulary, discourse and position checks, nonfiction review, and diversity guidance. Their citations, evidence, limits, and known discrepancies are recorded in [references/sources.md](references/sources.md).

## Files

- `SKILL.md`: the workflow and completion criteria.
- `references/narrative.md`: fiction and narrative scenes, with the adapted core-feature checklist.
- `references/nonfiction.md`: essays, correspondence, articles, and explanations.
- `references/line-editing.md`: the seven line-editing categories.
- `references/recurring-habits.md`: comparing choices across a series or portfolio, and two drafts of one piece.
- `references/sources.md`: citations, evidence, and limits for every source.
- `agents/openai.yaml`: display metadata for Codex.

Behavioral evals for this skill live at the repository root under `evals/story-scope/` and run with `claude plugin eval`; they are not installed with the skill.
