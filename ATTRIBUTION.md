# Attribution

## Illustrated book and hunters

The four background paintings and six new costume turnarounds were generated
for C&S with OpenAI image generation. The atmospheric animation and the
skinned hunter meshes are built in this repository.

## Creature art

The mascot creature figures (`src/data/creatureArt.ts`, source SVGs in
`art-src/creatures/`) are derived from **[game-icons.net](https://game-icons.net)**
icons, licensed under **[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)**.
We recolour them per creature but the silhouettes are the artists' work.

| In-app creature | Icon | Author |
| --- | --- | --- |
| Reaper | grim-reaper | Lorc |
| Dark Angel | angel-outfit | Lorc |
| Demon | imp | Lorc |
| Knight | visored-helm | Lorc |
| Valkyrie | winged-sword | Lorc |
| Gargoyle | gargoyle | Delapouite |
| Wraith | spectre | Lorc |
| Sorcerer | wizard-staff | Lorc |
| Vampire | vampire-dracula | Delapouite |
| Berserker | barbarian | Delapouite |

Authors: **Lorc** (https://lorcblog.blogspot.com) and **Delapouite**
(https://delapouite.com). To regenerate the data after adding/replacing source
art: `node scripts/build-creature-art.mjs`.
