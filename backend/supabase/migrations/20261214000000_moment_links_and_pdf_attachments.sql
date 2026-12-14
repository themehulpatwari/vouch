-- Supporting links and PDF attachments on moments, so the professor sees everything
-- the student adds. Both used to be kept only in the student's browser.

begin;

-- Up to 5 http(s) links per moment. The backend checks each link too (routes/moments.py).
alter table public.moments
  add column links text[] not null default '{}'
    check (cardinality(links) <= 5);

-- Let the attachments bucket take PDFs (EXTENSIONS in routes/attachments.py)
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'video/mp4', 'application/pdf']
where id = 'moment-attachments';

commit;
