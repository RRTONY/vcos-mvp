-- M33: run once in the Supabase SQL editor (needs Chit's OK, live database).
-- The original check constraint only allowed 6 collections, so saving a
-- check-in ("No" on Questions for Tony) or a reminder-log row was rejected.
alter table briefing_docs drop constraint if exists briefing_docs_collection_check;
alter table briefing_docs add constraint briefing_docs_collection_check
  check (collection in ('meetings', 'entries', 'audit', 'log', 'waiting', 'questions', 'checkins', 'reminderLog'));
