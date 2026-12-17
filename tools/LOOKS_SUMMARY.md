# Ready-made looks: Bria vs FLUX test (spreadsheet "Image Presets")

Each of the 29 looks was run on its model photo with the spreadsheet instruction (column M) on both Bria (edit) and FLUX 3.1 (quality, 2K, edit). I compared faces, number of people, clothing, text (2027) and framing, then kept the better one as the site thumbnail. Two extra checks: Magical Princess on a boy and Magical Prince on a girl (both worked).

**Result: FLUX 23, Bria 6.** Flux usually gives larger faces, more detail and 2x resolution. It loses when it zooms out (faces get tiny) or adds people that are not in the photo.

| Look | Model photo | Winner | Why |
|---|---|---|---|
| Royal Christmas Palace | fam | **FLUX** | Richer detail, faces larger. Bare feet on the girl in both. |
| Santa’s Workshop Elves | fam | **FLUX** | Faces closer to the photo; Bria changed the mother's face under the hat. |
| Winter Fairytale | fam | **FLUX** | Sharper, tiaras and wings clear. |
| Snow Globe | fam | **FLUX** | Faces fill the globe, closest to the design. |
| Santa’s Sleigh Ride | fam | **FLUX** | Faces larger, reindeer and moon match the design. |
| Gingerbread Wonderland | fam | **FLUX** | Bria left the family barefoot on the biscuit path; Flux has boots and shoes. |
| Superhero Kids | base-kids | **FLUX** | Closest likeness; star emblems, no logos. |
| Royal Kids | base-kids | **FLUX** | Richer garden and gowns; both good. |
| Magical Princess | base-girl | **FLUX** | Recognizable face, fuller dress; also works on a boy photo. |
| Magical Prince | base-boy | **BRIA** | Bria: close-up like the design, face and hair match. Flux zoomed out and aged the boy. Also works on a girl photo. |
| Space Adventure | base-kids | **FLUX** | Matches the design (waving pose); both OK. |
| Pirate Adventure | base-kids | **FLUX** | Closer to the design; both OK. |
| Superhero Family | fam | **FLUX** | Flux has no New York landmark look-alike and a heart emblem; Bria drew an Empire State look-alike. |
| Royal Portrait | fam | **FLUX** | Bria rearranged the family; Flux keeps all four with clear faces. |
| Storybook Castle | fam | **BRIA** | Bria: faces large and clear. Flux zoomed out so faces were tiny. |
| Safari Adventure | fam | **FLUX** | Faces larger and sharper. |
| Rooftop Fireworks | fam | **BRIA** | Bria: faces large, 2027 spelled right. Flux zoomed out. Both spell 2027 correctly. |
| Gold & Glitter Party | fam | **FLUX** | Flux: shoes on, balloons spelled 2027; Bria had the kids barefoot. |
| Masquerade Ball | base-couple | **FLUX** | Flux: faces large, both masks held correctly, 2027 right. |
| Time Travelers 2027 | fam | **FLUX** | Flux: larger faces and clear 2027. |
| Times Square Midnight | base-couple | **BRIA** | Bria: closer likeness (the man) and cleaner signs. Flux has small invented letters on signs. |
| Royal Majesty | base-pets | **FLUX** | Richer throne, dog large and sharp. |
| Superhero Pet | base-pets | **FLUX** | Flux dog posed like the photo. Both skylines look like New York (no brand). |
| Chef / Baker Pet | base-pets | **FLUX** | Flux dog closer to the photo; both flour bags are plain (no text). |
| Coastal Drive | base-pets | **BRIA** | Flux ADDED two people in the car (the photo has only the dog), so Bria. |
| Icon | base-pets | **FLUX** | Flux has better detail and the sunglasses sit right. |
| Aristocrat | base-pets | **FLUX** | Flux closer to the design (monocle). |
| Vacation Mode | base-pets | **FLUX** | Dog large, detailed water. |
| Cozy Close-Up | base-pets | **BRIA** | Flux ADDED a woman (the photo has only the dog), so Bria. |

## Important
- Customers' live edits still run on **Bria** (the Worker calls Bria for looks). A thumbnail made with Flux therefore shows slightly better quality than a customer will get today. To make them match, the Worker edit step must move to Flux (a separate Worker change; the same instructions work).
- Flux added people to pet looks that mention owners (Coastal Drive, Cozy Close-Up) even when the photo has no person. This is a prompt problem to fix before moving edits to Flux.

Files: `tools/ab_sheet.mjs` (the A/B run), `tools/gen_sheet_final.mjs` (writes thumbnails), `tools/sheet_picks.json` (the winners), `tools/out/ab4/` (all results, local only).
