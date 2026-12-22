# Character looks and themes — 1 December 2026

Members choose Chess Evolution, Chess Gym, or PQ Stickman. Elite Chess has been removed; existing saved Elite Chess choices migrate to Chess Evolution without changing rank, score, or exercises. Supabase persists live member choices; the interactive demo persists choices on-device.

Each family has six ranks with three distinct artwork stages. Chess Evolution and PQ Stickman now use 36 newly generated transparent sprites with different body builds and exercise poses, based on the supplied references. Chess Gym retains its existing 18 distinct poses. The progression page shows all three stages for every rank. Preview buttons at 185, 520 and 880 PQ and Play/Pause controls animate the stage sequence; Return to my live character exits preview. Preview does not write scores or unlock ranks. Animation is a sprite transition with ambient movement, not skeletal exercise animation.

Live PQ selects Foundation (0–299), Momentum (300–699), or Elite (700–1000). Verified exercises independently select Pawn 0–200, Knight 201–500, Bishop 501–1500, Rook 1501–2500, Minister 2501–3500, and King 3501+. The member home, profile, and authorized staff rosters use the member's saved family.

Four existing palettes remain: Obsidian Gold, Bio-Teal, Graphite Violet, and Warm Ivory. Theme choice stays on-device.

Validation: demo tests cover all three choices, self-only updates, rank independence, signup, and persistence. Browser checks decoded every image in each family (22 rendered images per selection) and found no failures. At 390px mobile width, page scroll width was also 390px. TypeScript, web export and iOS export are checked before deployment. Live Supabase migration changes only preferences/default/allowed styles; existing row security remains in place.
