-- Lower the attachment limit from 25 MB to 4 MB, to match MAX_BYTES in routes/attachments.py.
-- Vercel rejects request bodies over 4.5 MB, and uploads go through the backend.
update storage.buckets
set file_size_limit = 4194304  -- 4 MB
where id = 'moment-attachments';
