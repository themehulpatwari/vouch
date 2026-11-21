-- The requests table (recommendation requests from a student to a professor) was
-- never used and has already been dropped from the live database, along with the
-- Requests pages in the frontend. This records that so the migrations match it.
-- "if exists" makes it safe to run on a database that no longer has the table.

drop table if exists public.requests;
