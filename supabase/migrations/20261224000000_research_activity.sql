-- HUMANX: Research Lab activity in the learning record. Run after the four earlier migrations.
--
-- Adds five event kinds and the 'research' world to public.learning_events. Nothing is dropped
-- except the two check constraints being widened; no rows are changed. Every existing row already
-- satisfies the new constraints, so adding them is safe for existing users. Row Level Security
-- policies, the append-only grants, the per-user insert limit and the foreign key are untouched.
--
-- What is stored: the HUMANX paper id (pmid-…, pmc-…, ppr-…, nbk-…, or 2–4 of them joined with '+'
-- for a comparison), an optional HUMANX topic, and a score for knowledge checks. Never a note's text,
-- a title, a DOI or anything the student typed. The app validates references before sending them
-- (features/progress/events.ts) and again when reading them back.


alter table public.learning_events drop constraint if exists learning_events_kind_check;
alter table public.learning_events add constraint learning_events_kind_check check (kind in (
  'explored', 'answered', 'quiz_completed', 'tour_completed', 'simulation_completed', 'guide_completed',
  'investigation_completed', 'pathology_tour_completed', 'tutor_question', 'revision_completed',
  'paper_opened',                       -- a paper opened in the Research Lab (activity)
  'abstract_reviewed',                  -- the abstract kept open for 45 s (activity)
  'research_notes_created',             -- a first note written on a saved paper (activity; text not stored)
  'paper_comparison_completed',         -- 2–4 papers studied side by side (activity)
  'research_knowledge_check_completed'  -- every reading exercise on a paper answered (score = fraction right)
));

alter table public.learning_events drop constraint if exists learning_events_world_check;
alter table public.learning_events add constraint learning_events_world_check
  check (world in ('hub', 'explorer', 'journey', 'living', 'dissection', 'pathology', 'arena', 'intelligence', 'immersive', 'learning', 'library', 'course', 'research'));

-- Research activity only happens in the Research Lab, and a knowledge check always has a score.
alter table public.learning_events add constraint learning_events_research_world_check check (
  kind not in ('paper_opened', 'abstract_reviewed', 'research_notes_created', 'paper_comparison_completed', 'research_knowledge_check_completed')
  or world = 'research'
);
alter table public.learning_events add constraint learning_events_research_ref_check check (
  kind not in ('paper_opened', 'abstract_reviewed', 'research_notes_created', 'research_knowledge_check_completed')
  or ref ~ '^(pmid-[1-9][0-9]{0,8}|ppr-PPR[0-9]{1,10}|pmc-PMC[0-9]{1,10}|nbk-NBK[0-9]{1,10})$'
);
alter table public.learning_events add constraint learning_events_research_score_check check (
  kind <> 'research_knowledge_check_completed' or score is not null
);

