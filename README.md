# SWAT Kats: Turbokat

A 3D action game that runs in the browser, built with Bun, TypeScript and Three.js. T-Bone, the pilot,
and Razor, the missile operator, protect Megakat City with the Turbokat jet, the Cyclotron motorcycle,
the Hovertron hovercraft and the Turbomole digger. The story is "The Night the Light Went Out", in nine chapters.

    bun install
    bun run dev      # http://localhost:3000
    bun run build    # static site in dist/
    bun run check    # type-check

`vercel.json` holds the settings for Vercel: it builds with Bun and serves `dist/`.

## Chapters

1. Nobody's Scrap: motorcycle, collect parts across the city
2. First Wings: jet, test flight and first battle
3. The Paper Fox: motorcycle, chase Pleat, who vanishes, multiplies, shrinks and grows
4. Lantern Marsh: hovercraft, rescue the crews and sink Baron Sedge's gunboat
5. Volcanic Panic: jet, 19 km out to Emberwake Island, choose whom to save first, then stop the giant Volcana before it feeds on the city's nuclear plant
6. Under the Streets: Turbomole, silence Dr. Thrum's resonators and outrun the hot springs
7. The Candlemaker: jet, into the past and a burnt future with Old Tallow
8. The Long Dark: jet, the Great Candle and the flight home
9. The Thirst: jet, stop the alien Badsurat stealing the sea, then chase him into space and free the ship he stole

"Explore Megakat City" is free roam by jet, motorcycle, hovercraft or Turbomole. The Turbomole can drive (and drill) through the city, dig freely underneath it, or fight waves of borers. Whatever the jet or the Turbomole hits, breaks: buildings, trains, planes, ships, cars and trees (not the heroes' own junkyard). The city is whole again on the next visit. The jet can go supersonic (B) and, in
free roam, fold out four space engines (N) to orbit Earth, visit the Moon and planets, and return.
Chapters open one after another. To play any chapter, and visit the Watch Tower, whenever you like, turn on "Play any level" in the main menu. Chapters won ahead of the story keep their score but unlock nothing.

Finishing chapter 9 adds the Watch Tower, a space station in orbit: dock with G, walk about and meet its crew.

Missiles: SEEKER for fast fliers, HAMMER for armour, HAIL for swarms, HUSH for shields. V takes
Razor's suggestion. The jet also has the Nova Lance (L): lock on to one target, press F, and one hit destroys it.

## Code

- `src/story.ts` chapters, cutscenes and dialogue; `cine.ts` plays the cutscenes
- `src/wreck.ts` what happens when the jet shoots the city: damage, collapses, crashes, fire and rubble
- `src/heroes.ts` T-Bone and Razor in flight gear, and Chance and Jake, who they are off duty
- `src/sculpt.ts` smooth sculpted bodies, painted colour, flat cartoon shading and ink outlines
- `src/city.ts` the city; `moods.ts` skies and light
- `src/airport.ts` the airport's ground, terminals, fence and ground crew; `airliners.ts` the passenger jets; `timetable.ts` gates, taxi routes and the 15-minute flight schedule
- `src/island.ts` Emberwake Island, its volcano and people; `volcana.ts` the giant (the mission itself is in `air.ts`)
- `src/stage.ts` missiles, enemies, damage and HUD shared by every chapter
- `src/nova.ts` the Nova Lance: targeting, flight, blast and its HUD
- `src/air.ts` jet: flying, hovering, landing, both takeoffs, diving and flying in and out of the hangar; `ride.ts` motorcycle and hovercraft, `dig.ts` Turbomole
- `src/space.ts` space mode: flight, orbit, asteroids, raiders and re-entry; `heavens.ts` stars, Earth and planets; `spacecraft.ts` satellites, station and ships
- `src/hunt.ts` the space half of chapter 9 (the city half is in `air.ts`); `aliens.ts` the star-ark, minions, shuttle and Watch Tower models; `tower.ts` inside the Watch Tower
- `src/rush.ts` supersonic and re-entry effects and sound
- `src/jet.ts` what the jet can do (exhaust, moving parts, wheels); `turbokat.ts` its hull and paint
- `src/sea.ts` the seabed, coral, kelp, wreck and sea animals
- `src/machines.ts` the Cyclotron motorcycle, Hovertron hovercraft and Turbomole, with their crews
- `src/base.ts` the junkyard: house, garage, sliding doors, runway and underground hangar
- `src/craft.ts` city traffic, enemies and bosses; `cast.ts` characters; `score.ts` music
- `src/main.ts` menus and game flow
- `src/core/` the engine underneath: `engine.ts` rendering and input, `world.ts` sky, sea and weather, `fx.ts` particles and bolts, `models.ts` shape-building tools and the heroes, `audio.ts` sound, `hud.ts` radio and on-screen drawing

There are no image, model or audio files: everything is generated in code.
Add `#debug` to the address for the test hooks on `window.game`.
# swat-kats
