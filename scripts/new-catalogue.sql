-- ZANKYO: new catalogue (39 pieces of the new design).
-- Run once in Lovable Cloud -> SQL editor, right after the new design is live.
-- What it does: adds 8 categories and 39 products (price, sizes, stock, photos, size chart),
-- and moves every other active product to "Archived". Nothing is deleted: old orders stay correct,
-- and any old product can be switched back on in Admin -> Products.
-- Safe to run again: products that already exist are left exactly as they are.

BEGIN;

INSERT INTO public.categories (name, handle, position, image_url) VALUES
  ('Hoodies', 'hoodies', 0, NULL),
  ('Baggy Jeans', 'baggy-jeans', 1, NULL),
  ('Jackets', 'jackets', 2, NULL),
  ('Tees', 'tees', 3, NULL),
  ('Long Sleeves Tee', 'long-sleeves-tee', 4, NULL),
  ('Knits', 'knits', 5, NULL),
  ('Sweatpants', 'sweatpants', 6, NULL),
  ('Accessories', 'accessories', 7, NULL)
ON CONFLICT (handle) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position, image_url = NULL;

CREATE TEMP TABLE new_catalog ON COMMIT DROP AS SELECT * FROM (VALUES
  (0, 'inferno-script-zip-hoodie', 'Inferno Script Zip Hoodie', 'Hoodies', 5499, 7499, ARRAY['new', 'hot', 'shadows', 'ZK-001']::text[], '/products/inferno-script-zip-hoodie.webp', '/products/inferno-script-zip-hoodie-cut.webp', 'T', 'Heavy fleece hoodie with a boxy cut.'),
  (1, 'tribal-wash-baggy-denim', 'Tribal Wash Baggy Denim', 'Baggy Jeans', 4299, 5999, ARRAY['new', 'hot', 'genz', 'ZK-002']::text[], '/products/tribal-wash-baggy-denim.jpg', '/products/tribal-wash-baggy-denim-cut.webp', 'B', 'Wide-leg denim with a relaxed baggy fit.'),
  (2, 'oxblood-leather-jacket', 'Oxblood Leather Jacket', 'Jackets', 7999, 9999, ARRAY['new', 'hot', 'shadows', 'ZK-003']::text[], '/products/oxblood-leather-jacket.jpg', '/products/oxblood-leather-jacket-cut.webp', 'T', 'Statement outerwear built for layering.'),
  (3, 'rose-cross-back-tee', 'Rose Cross Back Tee', 'Tees', 1799, 2599, ARRAY['new', 'genz', 'ZK-004']::text[], '/products/rose-cross-back-tee.webp', '/products/rose-cross-back-tee-cut.webp', 'T', 'Heavy cotton tee with a relaxed drop shoulder.'),
  (4, 'red-stripe-layered-tee', 'Red Stripe Layered Tee', 'Long Sleeves Tee', 1899, 2699, ARRAY['new', 'genz', 'ZK-005']::text[], '/products/red-stripe-layered-tee.webp', '/products/red-stripe-layered-tee-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.'),
  (5, 'fade-knit-grey', 'Fade Knit Grey', 'Knits', 2999, 3999, ARRAY['new', 'ZK-006']::text[], '/products/fade-knit-grey.webp', '/products/fade-knit-grey-cut.webp', 'T', 'Soft knit with a faded, lived-in finish.'),
  (6, 'piped-wide-sweatpants-black', 'Piped Wide Sweatpants Black', 'Sweatpants', 2999, 3999, ARRAY['new', 'hot', 'shadows', 'ZK-007']::text[], '/products/piped-wide-sweatpants-black.webp', '/products/piped-wide-sweatpants-black-cut.webp', 'B', 'Wide-leg fleece pants with a drawcord waist.'),
  (7, 'ghost-town-zip-hoodie', 'Ghost Town Zip Hoodie', 'Hoodies', 5299, 6999, ARRAY['new', 'shadows', 'ZK-008']::text[], '/products/ghost-town-zip-hoodie.jpg', '/products/ghost-town-zip-hoodie-cut.webp', 'T', 'Heavy fleece hoodie with a boxy cut.'),
  (8, 'frost-print-baggy-denim', 'Frost Print Baggy Denim', 'Baggy Jeans', 4599, 6299, ARRAY['new', 'hot', 'shadows', 'ZK-009']::text[], '/products/frost-print-baggy-denim.jpg', '/products/frost-print-baggy-denim-cut.webp', 'B', 'Wide-leg denim with a relaxed baggy fit.'),
  (9, '99-track-jacket', '99 Track Jacket', 'Jackets', 4799, 5999, ARRAY['new', 'genz', 'ZK-010']::text[], '/products/99-track-jacket.webp', '/products/99-track-jacket-cut.webp', 'T', 'Statement outerwear built for layering.'),
  (10, 'new-orleans-ringer-tee', 'New Orleans Ringer Tee', 'Tees', 1499, 2299, ARRAY['new', 'genz', 'ZK-011']::text[], '/products/new-orleans-ringer-tee.webp', '/products/new-orleans-ringer-tee-cut.webp', 'T', 'Heavy cotton tee with a relaxed drop shoulder.'),
  (11, 'cross-studded-belts', 'Cross Studded Belts', 'Accessories', 1899, 2599, ARRAY['new', 'hot', 'ZK-012']::text[], '/products/cross-studded-belts.webp', '/products/cross-studded-belts-cut.webp', 'A', 'Statement accessory to finish the fit.'),
  (12, '83-raglan-camo-sleeve', '83 Raglan Camo Sleeve', 'Long Sleeves Tee', 2199, 2999, ARRAY['new', 'genz', 'ZK-013']::text[], '/products/83-raglan-camo-sleeve.webp', '/products/83-raglan-camo-sleeve-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.'),
  (13, 'wing-panel-zip-hoodie', 'Wing Panel Zip Hoodie', 'Hoodies', 5999, 7999, ARRAY['new', 'shadows', 'ZK-014']::text[], '/products/wing-panel-zip-hoodie.webp', '/products/wing-panel-zip-hoodie-cut.webp', 'T', 'Heavy fleece hoodie with a boxy cut.'),
  (14, 'moon-print-baggy-denim', 'Moon Print Baggy Denim', 'Baggy Jeans', 4599, 6299, ARRAY['hot', 'shadows', 'ZK-015']::text[], '/products/moon-print-baggy-denim.jpg', '/products/moon-print-baggy-denim-cut.webp', 'B', 'Wide-leg denim with a relaxed baggy fit.'),
  (15, 'clasp-front-hoodie', 'Clasp Front Hoodie', 'Hoodies', 4499, 5999, ARRAY['shadows', 'ZK-016']::text[], '/products/clasp-front-hoodie.webp', '/products/clasp-front-hoodie-cut.webp', 'T', 'Heavy fleece hoodie with a boxy cut.'),
  (16, 'carnage-print-hoodie', 'Carnage Print Hoodie', 'Hoodies', 4999, 6499, ARRAY['hot', 'shadows', 'ZK-017']::text[], '/products/carnage-print-hoodie.webp', '/products/carnage-print-hoodie-cut.webp', 'T', 'Heavy fleece hoodie with a boxy cut.'),
  (17, 'specter-zip-hoodie', 'Specter Zip Hoodie', 'Hoodies', 5199, 6999, ARRAY['shadows', 'ZK-018']::text[], '/products/specter-zip-hoodie.webp', '/products/specter-zip-hoodie-cut.webp', 'T', 'Heavy fleece hoodie with a boxy cut.'),
  (18, 'storm-wash-jacket', 'Storm Wash Jacket', 'Jackets', 6999, 8999, ARRAY['shadows', 'ZK-019']::text[], '/products/storm-wash-jacket.webp', '/products/storm-wash-jacket-cut.webp', 'T', 'Statement outerwear built for layering.'),
  (19, 'thorn-embroidered-jacket', 'Thorn Embroidered Jacket', 'Jackets', 6499, 8499, ARRAY['shadows', 'ZK-020']::text[], '/products/thorn-embroidered-jacket.webp', '/products/thorn-embroidered-jacket-cut.webp', 'T', 'Statement outerwear built for layering.'),
  (20, 'saint-ringer-tee', 'Saint Ringer Tee', 'Tees', 1499, 2299, ARRAY['genz', 'ZK-021']::text[], '/products/saint-ringer-tee.webp', '/products/saint-ringer-tee-cut.webp', 'T', 'Heavy cotton tee with a relaxed drop shoulder.'),
  (21, '83-raglan-green', '83 Raglan Green', 'Long Sleeves Tee', 2199, 2999, ARRAY['genz', 'vault', 'ZK-022']::text[], '/products/83-raglan-green.webp', '/products/83-raglan-green-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.'),
  (22, '83-raglan-grey', '83 Raglan Grey', 'Long Sleeves Tee', 2199, 2999, ARRAY['genz', 'vault', 'ZK-023']::text[], '/products/83-raglan-grey.webp', '/products/83-raglan-grey-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.'),
  (23, 'mono-stripe-layered-tee', 'Mono Stripe Layered Tee', 'Long Sleeves Tee', 1899, 2699, ARRAY['genz', 'ZK-024']::text[], '/products/mono-stripe-layered-tee.webp', '/products/mono-stripe-layered-tee-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.'),
  (24, 'sky-stripe-layered-tee', 'Sky Stripe Layered Tee', 'Long Sleeves Tee', 1899, 2699, ARRAY['genz', 'ZK-025']::text[], '/products/sky-stripe-layered-tee.webp', '/products/sky-stripe-layered-tee-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.'),
  (25, 'rust-fade-knit', 'Rust Fade Knit', 'Knits', 2999, 3999, ARRAY['vault', 'ZK-026']::text[], '/products/rust-fade-knit.webp', '/products/rust-fade-knit-cut.webp', 'T', 'Soft knit with a faded, lived-in finish.'),
  (26, 'sand-fade-knit', 'Sand Fade Knit', 'Knits', 2999, 3999, ARRAY['genz', 'ZK-027']::text[], '/products/sand-fade-knit.webp', '/products/sand-fade-knit-cut.webp', 'T', 'Soft knit with a faded, lived-in finish.'),
  (27, 'midnight-fade-knit', 'Midnight Fade Knit', 'Knits', 2999, 3999, ARRAY['shadows', 'ZK-028']::text[], '/products/midnight-fade-knit.webp', '/products/midnight-fade-knit-cut.webp', 'T', 'Soft knit with a faded, lived-in finish.'),
  (28, 'rust-camo-baggy-denim', 'Rust Camo Baggy Denim', 'Baggy Jeans', 4399, 5999, ARRAY['genz', 'ZK-029']::text[], '/products/rust-camo-baggy-denim.jpg', '/products/rust-camo-baggy-denim-cut.webp', 'B', 'Wide-leg denim with a relaxed baggy fit.'),
  (29, 'landscape-print-baggy-denim', 'Landscape Print Baggy Denim', 'Baggy Jeans', 4599, 6299, ARRAY['shadows', 'vault', 'ZK-030']::text[], '/products/landscape-print-baggy-denim.webp', '/products/landscape-print-baggy-denim-cut.webp', 'B', 'Wide-leg denim with a relaxed baggy fit.'),
  (30, 'camo-knee-jeans', 'Camo Knee Jeans', 'Baggy Jeans', 4199, 5499, ARRAY['genz', 'vault', 'ZK-031']::text[], '/products/camo-knee-jeans.webp', '/products/camo-knee-jeans-cut.webp', 'B', 'Wide-leg denim with a relaxed baggy fit.'),
  (31, 'studded-black-jeans', 'Studded Black Jeans', 'Baggy Jeans', 3899, 4999, ARRAY['shadows', 'ZK-032']::text[], '/products/studded-black-jeans.webp', '/products/studded-black-jeans-cut.webp', 'B', 'Wide-leg denim with a relaxed baggy fit.'),
  (32, 'piped-wide-sweatpants-brown', 'Piped Wide Sweatpants Brown', 'Sweatpants', 2999, 3999, ARRAY['genz', 'ZK-033']::text[], '/products/piped-wide-sweatpants-brown.webp', '/products/piped-wide-sweatpants-brown-cut.webp', 'B', 'Wide-leg fleece pants with a drawcord waist.'),
  (33, 'piped-wide-sweatpants-grey', 'Piped Wide Sweatpants Grey', 'Sweatpants', 2999, 3999, ARRAY['genz', 'ZK-034']::text[], '/products/piped-wide-sweatpants-grey.webp', '/products/piped-wide-sweatpants-grey-cut.webp', 'B', 'Wide-leg fleece pants with a drawcord waist.'),
  (34, 'piped-wide-sweatpants-beige', 'Piped Wide Sweatpants Beige', 'Sweatpants', 2999, 3999, ARRAY['genz', 'ZK-035']::text[], '/products/piped-wide-sweatpants-beige.webp', '/products/piped-wide-sweatpants-beige-cut.webp', 'B', 'Wide-leg fleece pants with a drawcord waist.'),
  (35, 'snap-button-sweatpants', 'Snap Button Sweatpants', 'Sweatpants', 3199, 4199, ARRAY['shadows', 'ZK-036']::text[], '/products/snap-button-sweatpants.webp', '/products/snap-button-sweatpants-cut.webp', 'B', 'Wide-leg fleece pants with a drawcord waist.'),
  (36, 'script-blue-sweatpants', 'Script Blue Sweatpants', 'Sweatpants', 2799, 3699, ARRAY['genz', 'ZK-037']::text[], '/products/script-blue-sweatpants.webp', '/products/script-blue-sweatpants-cut.webp', 'B', 'Wide-leg fleece pants with a drawcord waist.'),
  (37, 'brown-graphic-sweatshirt', 'Brown Graphic Sweatshirt', 'Long Sleeves Tee', 2499, 3299, ARRAY['vault', 'ZK-038']::text[], '/products/brown-graphic-sweatshirt.webp', '/products/brown-graphic-sweatshirt-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.'),
  (38, 'midnight-crew-sweatshirt', 'Midnight Crew Sweatshirt', 'Long Sleeves Tee', 2299, 2999, ARRAY['shadows', 'ZK-039']::text[], '/products/midnight-crew-sweatshirt.webp', '/products/midnight-crew-sweatshirt-cut.webp', 'T', 'Layered long sleeve with a relaxed fit.')
) AS t(n, handle, title, cat, price, was, tags, img, cut, grp, descr);

-- Only the pieces that are not in the store yet
CREATE TEMP TABLE added ON COMMIT DROP AS SELECT c.* FROM new_catalog c WHERE NOT EXISTS (SELECT 1 FROM public.products p WHERE p.handle = c.handle);

INSERT INTO public.products (handle, title, description, category_id, product_type, price, compare_at_price, option_name, tags, status, size_chart, created_at)
SELECT a.handle, a.title, a.descr, g.id, a.cat, a.price, a.was, 'Size', a.tags, 'active',
  CASE a.grp
    WHEN 'T' THEN '{"unit": "in", "columns": ["Chest", "Length"], "rows": [{"size": "S", "values": [38, 26]}, {"size": "M", "values": [40, 27]}, {"size": "L", "values": [42, 28]}, {"size": "XL", "values": [44, 29]}], "note": ""}'::jsonb
    WHEN 'B' THEN '{"unit": "in", "columns": ["Length"], "rows": [{"size": "28", "values": [40]}, {"size": "30", "values": [41]}, {"size": "32", "values": [42]}, {"size": "34", "values": [43]}, {"size": "36", "values": [44]}], "note": ""}'::jsonb
    WHEN 'A' THEN '{"unit": "in", "columns": ["Waist from", "Waist to"], "rows": [{"size": "S/M", "values": [28, 34]}, {"size": "L/XL", "values": [34, 40]}], "note": ""}'::jsonb
  END,
  now() - a.n * interval '1 minute'
FROM added a JOIN public.categories g ON g.handle = replace(lower(a.cat), ' ', '-');

INSERT INTO public.product_images (product_id, url, alt, position)
SELECT p.id, a.img, a.title, 0 FROM added a JOIN public.products p ON p.handle = a.handle
UNION ALL
SELECT p.id, a.cut, 'cutout', 1 FROM added a JOIN public.products p ON p.handle = a.handle WHERE a.cut IS NOT NULL;

INSERT INTO public.product_variants (product_id, title, sku, stock, position)
SELECT p.id, s.size, (SELECT t FROM unnest(a.tags) t WHERE t LIKE 'ZK-%' LIMIT 1) || '-' || s.size, s.stock, s.pos
FROM added a JOIN public.products p ON p.handle = a.handle
JOIN (VALUES
  ('T', 'S', 5, 0),
  ('T', 'M', 5, 1),
  ('T', 'L', 5, 2),
  ('T', 'XL', 5, 3),
  ('B', '28', 4, 0),
  ('B', '30', 4, 1),
  ('B', '32', 4, 2),
  ('B', '34', 4, 3),
  ('B', '36', 4, 4),
  ('A', 'S/M', 10, 0),
  ('A', 'L/XL', 10, 1)
) AS s(grp, size, stock, pos) ON s.grp = a.grp;

-- Old pieces leave the store (kept in Admin as Archived)
UPDATE public.products SET status = 'archived' WHERE status = 'active' AND handle NOT IN (
  'inferno-script-zip-hoodie', 'tribal-wash-baggy-denim', 'oxblood-leather-jacket', 'rose-cross-back-tee', 'red-stripe-layered-tee', 'fade-knit-grey', 'piped-wide-sweatpants-black', 'ghost-town-zip-hoodie', 'frost-print-baggy-denim', '99-track-jacket', 'new-orleans-ringer-tee', 'cross-studded-belts', '83-raglan-camo-sleeve', 'wing-panel-zip-hoodie', 'moon-print-baggy-denim', 'clasp-front-hoodie', 'carnage-print-hoodie', 'specter-zip-hoodie', 'storm-wash-jacket', 'thorn-embroidered-jacket', 'saint-ringer-tee', '83-raglan-green', '83-raglan-grey', 'mono-stripe-layered-tee', 'sky-stripe-layered-tee', 'rust-fade-knit', 'sand-fade-knit', 'midnight-fade-knit', 'rust-camo-baggy-denim', 'landscape-print-baggy-denim', 'camo-knee-jeans', 'studded-black-jeans', 'piped-wide-sweatpants-brown', 'piped-wide-sweatpants-grey', 'piped-wide-sweatpants-beige', 'snap-button-sweatpants', 'script-blue-sweatpants', 'brown-graphic-sweatshirt', 'midnight-crew-sweatshirt'
);

SELECT status, count(*) AS products FROM public.products GROUP BY status;

COMMIT;
