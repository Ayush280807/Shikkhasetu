-- Two more roles. A new value can only be used after the file that adds it has been completed, so
-- the rules for them follow in the next one.
alter type public.app_role add value if not exists 'reviewer';
alter type public.app_role add value if not exists 'owner';
