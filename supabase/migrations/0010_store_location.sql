-- 0010: verified store address and map coordinates for CitiHardware Iligan - Tibanga
-- Coordinates cross-checked against OpenStreetMap (Citi Hardware, Andres Bonifacio Ave)
-- and Wikimapia (8 deg 14' 01" N, 124 deg 14' 30" E); both sources agree within ~30 m.

insert into public.settings (key, value, description) values
  ('store_address', 'CitiHardware Iligan - Tibanga, Andres Bonifacio Ave, Iligan City, 9200 Lanao del Norte', 'Verified store address.'),
  ('store_latitude', '8.2338621', 'Verified latitude (Citi Hardware, Andres Bonifacio Ave, Tibanga).'),
  ('store_longitude', '124.2417299', 'Verified longitude (Citi Hardware, Andres Bonifacio Ave, Tibanga).')
on conflict (key) do update set
  value = excluded.value,
  description = excluded.description,
  updated_at = now();
