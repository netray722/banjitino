-- Keep the seasonal grants and approved appearance. Retire pick-only designs
-- in the published look and each of the four possible saved looks.
UPDATE members SET card_rewards=json_remove(card_rewards,'$.picked')
WHERE json_type(card_rewards,'$.picked') IS NOT NULL;

UPDATE members SET appearance=json_set(appearance,'$.design.border','Steel')
WHERE json_extract(appearance,'$.design.border') IN ('Lagoon','Orchid','Sunset');
UPDATE members SET appearance=json_set(appearance,'$.design.finish','Satin')
WHERE json_extract(appearance,'$.design.finish') IN ('Stardust','Halftone','Sunburst');

UPDATE members SET appearance=json_set(appearance,'$.saved[0].design.border','Steel')
WHERE json_extract(appearance,'$.saved[0].design.border') IN ('Lagoon','Orchid','Sunset');
UPDATE members SET appearance=json_set(appearance,'$.saved[0].design.finish','Satin')
WHERE json_extract(appearance,'$.saved[0].design.finish') IN ('Stardust','Halftone','Sunburst');

UPDATE members SET appearance=json_set(appearance,'$.saved[1].design.border','Steel')
WHERE json_extract(appearance,'$.saved[1].design.border') IN ('Lagoon','Orchid','Sunset');
UPDATE members SET appearance=json_set(appearance,'$.saved[1].design.finish','Satin')
WHERE json_extract(appearance,'$.saved[1].design.finish') IN ('Stardust','Halftone','Sunburst');

UPDATE members SET appearance=json_set(appearance,'$.saved[2].design.border','Steel')
WHERE json_extract(appearance,'$.saved[2].design.border') IN ('Lagoon','Orchid','Sunset');
UPDATE members SET appearance=json_set(appearance,'$.saved[2].design.finish','Satin')
WHERE json_extract(appearance,'$.saved[2].design.finish') IN ('Stardust','Halftone','Sunburst');

UPDATE members SET appearance=json_set(appearance,'$.saved[3].design.border','Steel')
WHERE json_extract(appearance,'$.saved[3].design.border') IN ('Lagoon','Orchid','Sunset');
UPDATE members SET appearance=json_set(appearance,'$.saved[3].design.finish','Satin')
WHERE json_extract(appearance,'$.saved[3].design.finish') IN ('Stardust','Halftone','Sunburst');
