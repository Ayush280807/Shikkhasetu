-- How far a record has been checked. A new value can only be used after the file that adds it has
-- been completed.
--   verified    checked against the official source that is named in the record
--   approved    checked by a teacher or administrator
--   imported    taken from a source, and still waiting for a review
--   unverified  nobody has checked it
--   archived    out of date, and kept only for its history
alter type public.verification add value if not exists 'approved';
alter type public.verification add value if not exists 'imported';
alter type public.verification add value if not exists 'archived';
