# Sources and evidence boundaries

Sources checked on 2026-09-07; four discourse and syntax sources added and the StoryScope figures verified against the authors' released data on 2026-10-19. The foundation is the supplied paper's current PDF, **arXiv:2604.03136v6**, dated 2026-08-10. Earlier HTML versions have different pagination and some different wording. Section and table numbers below refer to v6.

The ten papers below were selected for complementary contributions to narrative construction, editing, discourse, position, quality, and diversity. This is a bounded reading of relevant primary sources, not a claim to have reviewed every citation recursively. Benchmark infrastructure, classifier training recipes, model release notes, and the legal discussion are not writing rules.

## StoryScope

Jenna Russell, Rishanth Rajendhran, Chau Minh Pham, Mohit Iyyer, and John Wieting. *StoryScope: Investigating idiosyncrasies in AI fiction*. COLM 2026. [Versioned PDF](https://arxiv.org/pdf/2604.03136v6), [record and version history](https://arxiv.org/abs/2604.03136), [authors' repository](https://github.com/jenna-russell/storyscope).

**Read for:** §2's structural abstraction, §4's five finding groups and editing experiment, §5's source-specific habits, §6's related work, and Appendices A–J. Appendix I, Tables 14–16, supplies the complete core-feature checklist; Table 17 supplies the compact fingerprint summary. Appendix J's extraction schema informs the structural outline.

**Finding:** the paper reports 304 features over 61,608 nominal human/AI story instances from 10,272 prompts and five model families. Narrative-only classification reaches 93.2% macro-F1 on the study's binary task. On the 278-story Gemini editing experiment, narrative detection changes from 95.5% to 93.9% after LAMP edits (§4.2). Surface editing therefore leaves much of this measured structural signal intact in that experiment.

**Adaptation:** inspect architecture before wording; consider every core dimension while preserving genre, authorial purpose, and editorial scope. The paper discovers discriminative features. It does not test whether reversing those features improves writing.

**Limits:** corpus-level associations are not reliable verdicts on an individual passage. The stories derive from Books3 and reverse-engineered prompts; model versions, generation conditions, source selection, and LLM feature extraction constrain generalization. Human validation covers 12 stories and 240 story-feature items per annotator, not every feature on the full corpus. Appendix E finds neither a sufficient nor an indispensable single narrative dimension. The rarity measure is distance within an extracted feature space, not a direct measure of literary merit or legal originality. Human and AI rarity distributions overlap.

**Verification against the released data (2026-10-19):** the authors' repository at commit `b82d935` (2026-09-28) ships `data/storyscope_features.parquet`, 61,575 stories with all 304 feature values, human rows included even though human text is withheld. Recomputing the 30 core features from it, with the AI column pooled over the five models' rows, reproduces every Table 16 figure within rounding. The check also settles the one discrepancy the earlier reading could not: Table 16's ordinal values are means over integer codes starting at 0, so fourth-wall permeability 0.67 vs 0.39 is 1.67 vs 1.39 on the 1–4 scale and direct reader address 0.28 vs 0.07 is 1.28 vs 1.07 on never / occasional / frequent; spatial granularity, opening spatial grounding, and location variety are 0-indexed in the same way. §4.1 reads the two reader rows as percentages. For reader address that is a fair approximation, because frequent address is rare: any address to the reader occurs in 23% of human stories and 6% of AI stories (occasional asides 18% vs 6%, frequent 5% vs 1%). For fourth-wall permeability it overstates: any gesture beyond none occurs in 57% vs 37%, and occasional or stronger acknowledgement in 9% vs 2%. The directions hold either way.

**Source discrepancies to preserve:** §3 and Appendix D report different split counts. The 20 AI and 13 human directional rows represent 30 distinct features because three appear with different categorical values on both sides. Table 17's importance scores identify discriminative features; they do not alone establish which category is more frequent. The latest abstract concerns GPT's gossip, not the dream-sequence claim in v1.

**Full taxonomy:** for an advanced audit of a dimension beyond the core checklist, inspect the authors' [304-feature taxonomy](https://github.com/jenna-russell/storyscope/blob/main/data/taxonomy.json) and [data documentation](https://github.com/jenna-russell/storyscope/blob/main/data/README.md). Each feature carries an id, the question the annotator answered, and its allowed values; the ids in the table below are the lookup keys. The repository also holds the per-dimension extraction prompt and the trained classifiers. These are evolving upstream artifacts. They define analytical axes, not 304 validated writing commands; ordinary use of this skill does not require downloading or running the classifier, and a reading-based audit is not that classifier.

### Core feature evidence

The [narrative checklist](narrative.md) covers all 30 distinct core features in v6, Appendix I, Tables 14–16. The mapping below preserves their reported directions for evidence inspection and gives each feature's id in the authors' taxonomy, where its exact question and allowed values can be read. These are corpus associations; craft decisions depend on the brief and the passage.

| Core feature | Taxonomy id | Observed tendency |
| --- | --- | --- |
| Thematic explicitness and moralizing | SIT_MET_303 | Higher in AI |
| Moral/philosophical weighting | SIT_GEN_010 | Higher in AI |
| Thematic unity | PLT_THM_008 | Higher in AI |
| Narratorial thematic commentary | SIT_MET_501 | More common in AI |
| Dialogue function: philosophical debate | PER_DIA_003 | More common in AI |
| Reference explicitness | SIT_MET_008 | AI favors diffuse echoes; humans more often mix explicit and implicit references |
| Intertextual strategy: named references | SIT_MET_202 | More common in humans |
| Fourth-wall permeability | SIT_MET_004 | Higher in humans |
| Direct reader address | PER_POV_009 | Higher in humans |
| Dominant emotional expression | AGENT_EMO_009 | AI favors bodily metaphors; humans use direct emotion labels and behavior more often |
| Setting as psychological mirror | SET_ATM_022 | Higher in AI |
| Environmental/ecological emphasis | SET_LOC_014 | Higher in AI |
| Sensory modality: smell | SET_ATM_017 | More common in AI |
| Sensory density | SET_ATM_005 | Higher in AI |
| Depth of interior access | PER_FOC_001 | Higher in AI |
| Spatial granularity | SET_LOC_002 | Higher in AI |
| Opening spatial grounding | SET_LOC_004 | Higher in AI |
| Location variety | SET_LOC_011 | Higher in humans |
| Continuity of the main causal chain | EVT_CAU_002 | Higher in AI |
| Agency in resolution | PLT_CON_007 | AI more often resolves through the protagonist's choice |
| Character introduction | AGENT_ATTR_001 | AI favors external description; introduction in dialogue is almost exclusively human |
| Subplot integration | PLT_THM_009 | AI more often has no subplot; humans more often have thematic parallels |
| Resolution mode | EVT_SCH_004 | AI more often resolves through internal understanding; humans more often leave the outcome open or catastrophic |
| Pre-threat character investment | REV_SUS_007 | Higher in AI |
| Dialogue-to-narration proportion | PER_DIA_001 | Higher in humans |
| Moral polarity toward the protagonist | PLT_MOR_002 | Humans more often use ambivalence |
| Recontextualization after surprise | REV_SUR_003 | Greater in humans |
| Chronological discontinuity | TMP_ORD_010 | Greater in humans |
| Anachrony intensity | TMP_ORD_002 | Greater in humans |
| Nonlinear framing for delayed disclosure | REV_DIS_003 | Greater in humans |

The per-model columns of the same recomputation show the five models within a few points of one another on almost every row; the exceptions are recorded under reported model habits.

### Reported model habits

StoryScope §5 describes version-specific habits, measured on Claude Sonnet 4.6, GPT-5.4, Gemini 3 Flash, DeepSeek V3.2, and Kimi K2.5: Claude's restrained escalation, uniform voice, epilogues, and infrequent dreams; GPT's gossip, retrospective frames, social ensembles, expectation subversion, and ambiguous reconciliation; DeepSeek's early context; Gemini's tidy, extended endings and bleak settings. Kimi is less distinctive overall, though its table includes action-led introductions. The released data adds two core-feature departures: Claude resolves through internal understanding in 59% of its stories against 43–44% for the other models and ends catastrophically in 6% against 14–28%; Gemini introduces the protagonist by external description in 67% against 40–60%. These are candidates for inspection when the user names the model that drafted a text, and across a body of work; they are not model-specific bans, and the skill never infers the model from the prose. Table 17's feature importance alone does not establish a preferred direction.

## Line-editing evidence

Tuhin Chakrabarty, Philippe Laban, and Chien-Sheng Wu. *Can AI writing be salvaged? Mitigating Idiosyncrasies and Improving Human-AI Alignment in the Writing Process through Edits*. CHI 2025. [Paper, v5](https://arxiv.org/html/2409.14509v5), [authors' materials](https://github.com/salesforce/creativity_eval/tree/main/Writing_Alignment).

**Read for:** §3's three design principles, §4.4's seven edit categories, and §§6–8's evaluation, practical observations, and limitations. The study contains 1,057 paragraphs edited by 18 professional writers, covering literary fiction and creative nonfiction. Expert edits were generally preferred to automatic edits, which were generally preferred to the originals.

**Adaptation:** diagnose concrete spans using the complete taxonomy; distinguish meaning-preserving edits from substantive changes; use the writer's preferences and concrete corrections to guide revision. Specificity sometimes calls for additions. Exposition and ornament sometimes call for cuts. The skill's workflow and new examples are adaptations, not reproductions of the study's prompts or an evaluated editing system.

The paper is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The category-based guidance in `line-editing.md` is paraphrased and adapted with attribution here. No study story excerpts are included.

Alex Reinhart, Ben Markey, Michael Laudenbach, Kachatad Pantusen, Ronald Yurko, Gordon Weinberg, and David West Brown. *Do LLMs write like humans? Variation in grammatical and rhetorical styles*. PNAS 2025. [Paper, v2](https://arxiv.org/html/2410.16107v2).

**Read for:** the parallel human and model continuations analyzed with Biber's grammatical and rhetorical features, and the instruction-tuned versus base comparison. All four instruction-tuned models prefer present participial clauses, "that" clauses as subject, nominalizations, and phrasal coordination; GPT-4o uses present participial clauses at 5.3 times the human rate, "that" clauses as subject 2.6 times, nominalizations 2.1 times, and phrasal coordination 1.9 times. The authors read these as markers of an informationally dense, noun-heavy style.

**Adaptation:** the shapes-to-inspect list in `line-editing.md` names these constructions as examples under the structure and word-choice categories. They are rates measured on continuations of nonfiction and fiction excerpts, not defects in any one sentence; a single participial clause is ordinary English. The list is an inspection aid, not a banned-construction list.

## Narrative framework

Sil Hamilton, Matthew Wilkens, and Andrew Piper. *NarraBench: A Comprehensive Framework for Narrative Benchmarking* (2025). [Paper](https://arxiv.org/html/2510.09869).

**Read for:** §§3–4, especially the distinction between events, their presentation, the narrator, and the telling's context. The framework separates agent, social network, event, plot, structure, setting, perspective, style, time, revelation, paratext, and motivation. It also distinguishes local and global judgments and factual from interpretive answers.

**Adaptation:** use the vocabulary to inspect scenes and whole-story choices at the appropriate scale. Separate the narrator from the perceiving character, chronology from presentation, and suspense from curiosity and surprise. NarraBench is a framework for assessing narrative understanding, not a recipe for an ideal story.

## Nonfiction evidence

Ramya Namuduri and colleagues. *QUDsim: Quantifying Discourse Similarities in LLM-Generated Text* (COLM 2025). [Paper](https://arxiv.org/html/2504.09373).

**Read for:** the question-under-discussion abstraction, comparisons of discourse progression, and limitations. The study finds repeated discourse patterns in LLM outputs even when content changes.

**Adaptation:** outline the questions answered by successive paragraphs and inspect habitual progression across drafts. This manual check is inspired by the paper; it does not calculate QUDsim. Reusing a useful structure is not inherently a defect. The paper's flat QUD representation also leaves richer hierarchical relations outside its metric.

Chantal Shaib, Tuhin Chakrabarty, Diego Garcia-Olano, and Byron C. Wallace. *Measuring AI “Slop” in Text*. [Paper](https://arxiv.org/html/2509.19163).

**Read for:** §§3–7's taxonomy, news/QA studies, and evaluation limitations. Its three axes cover information utility, information quality, and style quality. Human judgments vary, and automatic metrics and model judges incompletely capture them.

**Adaptation:** the seven-item nonfiction review retains all final categories and the finer structure/tone distinctions. It supports specific editorial diagnoses rather than a universal score or an authorship claim. The evidence is English-language and domain-dependent; adapting it to another language requires that language's own register and idiom.

## Discourse and position evidence

Nafis Irtiza Tripto and colleagues. *Beyond Checkmate: Exploring the Creative Choke Points for AI Generated Texts*. EMNLP 2025. [Paper, v3](https://arxiv.org/html/2501.19301v3).

**Read for:** the segment analysis across introduction, body, and conclusion, and the length-controlled comparison. Under matched lengths the body shows the highest human–AI divergence, token-level attribution in the detector concentrates in the middle segment, and human texts vary more in style across segments than model texts, which hold one register throughout. Measured on news articles, argumentative essays, and emails from four models; the authors note that creative writing does not always follow the introduction, body, conclusion shape they segment.

**Adaptation:** the middle-third and texture-variation checks in `narrative.md` and the matching note in `nonfiction.md`. Carrying the body finding into fiction is an editorial extension the study does not cover. The study measures where detectors and features diverge; it does not test whether revising the middle improves a piece.

Jenna Russell, Marzena Karpinska, and Mohit Iyyer. *People who frequently use ChatGPT for writing tasks are accurate and robust detectors of AI-generated text*. ACL 2025. [Paper, v2](https://arxiv.org/html/2501.15654v2).

**Read for:** the expert annotators' explanations and the paraphrase and humanization experiments on 300 nonfiction articles. Sentence-by-sentence paraphrase left expert accuracy almost unchanged; the clues that survived were structural and positional: scene-setting openings on a specific date or place, neat conclusions that summarize the article, uniform titles for every named person, and recurring invented names (63% of GPT-4o and 70% of Claude 3.5 Sonnet articles contained an Emily or a Sarah). Vocabulary was the most frequent clue overall, but it became less useful once texts were humanized.

**Adaptation:** the opening, ending, and naming checks in `narrative.md` and `nonfiction.md`. The study is English nonfiction and the clue list is what experts noticed, not a validated feature set; it establishes that position and structure survive rewording, not that any particular opening is wrong.

Weijia Xu, Nebojsa Jojic, Sudha Rao, Chris Brockett, and Bill Dolan. *Echoes in AI: Quantifying Lack of Plot Diversity in LLM Outputs*. PNAS 2025. [Paper, v2](https://arxiv.org/html/2501.00273v2).

**Read for:** the repeated-continuation experiment and the Sui Generis score. Given the opening of Kafka's *Give It Up*, 50 of 100 GPT-4 continuations have the policeman give directions to the second left and 18 to the second right; none reproduces Kafka's dismissal. The paper also links a high drop in the score after a peak to hasty pacing, with resolutions that arrive before the suspenseful elements are developed, where the human stories under the same prompts build more gradually and tie up threads.

**Adaptation:** the "turn that belongs to this piece" question in `narrative.md`: whether a turning point would reappear if the premise were regenerated many times. The score itself is a model-based measurement over 100 stories per source; the manual question is an editorial heuristic inspired by it.

## Collective diversity

Anil R. Doshi and Oliver P. Hauser. *Generative AI enhances individual creativity but reduces the collective diversity of novel content*. Science Advances 10(28), eadn5290 (2024). [Article](https://doi.org/10.1126/sciadv.adn5290), [open full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC11244532/).

**Read for:** the randomized short-story idea-assistance experiment, similarity analysis, and discussion. AI ideas improved evaluated individual story quality while making stories more similar to one another.

**Adaptation:** preserve the user's original material and compare structural choices across a set of outputs. Generating alternatives is a craft tactic, not a tested remedy established by this experiment. StoryScope's bibliography gives a different DOI and first name; the publisher record above supplies the corrected citation.

## How to interpret the resulting skill

The source-supported coverage is the full StoryScope core checklist, its reported qualitative patterns and model habits, the recomputed marginals from the released data, all seven LAMP edit categories and its editing principles, Reinhart's over-represented constructions, NarraBench's structural distinctions, QUDsim's discourse perspective, the body-segment and cross-segment findings, the expert-noticed positional clues, the repeated-continuation echoes, the complete final slop taxonomy, and the individual/collective diversity distinction. The short workflow, completion criteria, examples, genre routing, the first-sentence outline test, the audit evidence fields, the compare mode, and the severity ordering of line-editing categories are editorial synthesis.

Natural writing may be formal, plain, ornate, linear, nonlinear, morally direct, or ambiguous. A useful revision serves its reader and preserves its writer's commitments. None of these studies establishes a universal human style, a banned-word list, a preferred punctuation distribution, or a guarantee that applying this skill changes detector outcomes.
