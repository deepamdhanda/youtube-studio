# How a video is written: one file, `video.json`

A video is data. Write `channels/<folder>/videos/<video>/video.json`, then run the two checks until both pass:

    node studio/tools/validate.mjs <folder> <video>
    node studio/tools/facts.mjs <folder> <video>

```jsonc
{
  "lang": "hi", "minutes": 10, "mood": "curious",        // mood of the music: curious | tense | epic | warm | fast
  "topic": "one line", "idea": "the exact line of IDEAS.md this came from, or empty",
  "titles": ["…","…","…"], "bestTitle": 0, "titleWhy": "why this one",
  "description": "200-3500 characters. First 2 lines sell the video. Chapters, sources and credits are added for you.",
  "tags": ["8 to 25"], 
  "thumbs": [{ "text": "2-4 *words*", "tag": "optional 1 word", "layout": "left|right|top|split", "color": "#ffc93c", "scene": { "place": "city", "time": "day", "things": [ … ], "camera": { "yaw": 20, "pitch": 12, "zoom": 1 } } }], "bestThumb": 0,   // exactly 3, different ideas
  "sources": [{ "id": "s1", "title": "…", "url": "https://…" }],                     // 5 or more, pages you opened
  "claims": [{ "text": "the fact as you use it", "source": "s1", "find": "exact words copied from that page" }],
  "clips": [{ "from": "scene-id", "to": "scene-id", "title": "short title", "caption": "…" }], // 2 or 3, each 20-50 s, each makes sense alone
  "scenes": [ { "id": "open", "chapter": "only where a chapter starts", "say": "what the voice says", "pause": 0.35, "visual": { "type": "…" } } ]
}
```

## Scenes
- One scene = one thought = one picture, 4 to 10 seconds (about 55 to 135 letters of `say`). A 10-minute video has about 80 to 100 scenes.
- `say` is read aloud by a machine: plain sentences, numbers in words, no symbols, no brackets. For Hindi write **Devanagari** (English words as they sound: "इंजीनियर"). Text on screen is short and may be Hinglish or Devanagari.
- Never put the whole sentence on screen. Show the thing, the number or 2 to 6 words.
- Timing follows the voice. Put `"cue": "words from say"` on any item, thing or scene and it appears when those words are spoken. Also `labelCue`, `captionCue`, `untilCue` (goes away), and inside `move` or `camera` steps `cue` / `cue2` (start / end). Cues must be copied exactly from `say`.
- `*word*` in on-screen text is drawn in the accent colour.

## Picture types
`headline` {text, sub} · `number` {value (plain number), prefix, suffix, over, label, from, worked:true if you calculated it on screen} · `bars` {title, unit, items:[{label,value,hi,cue}]} up to 7 · `line` {title, unit, points:[{x,y}]} · `timeline` {title, items:[{when,text,cue}]} up to 6 · `compare` {title, left:{title,points:[],cue}, right:{…}, verdict, cue} · `steps` {title, items:[{text,icon,cue}], check:true} · `quote` {text, who, where} (a real quote with a source) · `flow` {title, nodes:[{icon,text,cue}]} up to 5 · `myth` {mythLabel, factLabel, myth, fact, cue (when the truth lands)} · `question` {text, options:[2-4], answer:index, cue (when it is revealed)} · `chat` {title, messages:[{from:"me"|"you",text,cue}]} · `photo` {search:["simple English words","second try"], caption, fit:"cover"|"contain"} (a free Wikimedia Commons photo is found and credited for you; use it for real places, people, machines) · `icons` {title, items:[{icon (emoji),text,cue}]} up to 6 · `equation` {title, parts:[{value,label,op,cue}], result, cue} · `table` {title, columns:[], rows:[[…]]} up to 6 rows · `chapter` {title, kicker} (needs no `say`; at most one per chapter) · `end` {text, next} (always last; 18 s of room for YouTube's end screen, say the next question here).
All flat types also take `bg`: waves | grid | rays | glow | dots | bars. Leave it out and it changes by itself.

## 3D scenes (use them for at least 40 % of the video)
```jsonc
{ "type": "3d", "place": "city", "time": "day", "headline": "optional 2-5 words", "caption": "optional line at the bottom",
  "things": [ { "id": "t", "kind": "truck", "at": [x, y, z], "ry": 90, "s": 1, "color": "#…", "label": "Truck", "cue": "ट्रक", "move": { "to": [8,0,0], "cue": "चलता", "cue2": "रुक" } } ],
  "camera": { "move": "push", "yaw": 20, "pitch": 14, "zoom": 1 } }
```
- **Places:** studio (plain brand background, best for explaining one object) field city village desert mountains snow factory room sea underground space. **Times:** day morning sunset night storm.
- **Units are metres.** x is right, y is up, z comes toward the camera. A person is 1.8 tall, a car 4 long, a truck 7, a house 5 high. The camera finds everything by itself, so keep things near [0,0,0] and close together. For tiny things (a coin, a chip) draw them big: scale is up to you.
- **Things:** person {color, top, woman, turban, walk:true} · worker · walker · soldier · car auto bus truck coach engine ship plane rocket · building house temple tower wall bridge windmill pylon solar lamp · tree palm rock hill · horse elephant chariot · crate container barrel tank pipe · coin note phone book bulb battery magnet gear wheel arrow · globe moon sun fire smoke flag · water {size:[w,d]} · bar {value (height), color} for 3D charts.
- **Your own shapes:** box/plate/cylinder/sphere/cone/ring with `size` (box [w,h,d]; cylinder [radius top, height, radius bottom]; sphere [radius]; cone [radius, height]; ring [radius, thickness]). Every thing stands on its `at`: `y` is its bottom, not its middle. `beam` {from:[x,y,z], to:[x,y,z], width} is a straight bar between two points: cables, ropes, struts. `arrow` points with `dir`: up down left right in out. Build anything with `{ "kind": "group", "parts": [ … ] }`. This is how you show a machine from inside.
- **Many of one thing:** `count` up to 1500 with `layout`: grid {cols, gap} · row · ring {radius} · stack {cols} · scatter {spread}. `over`: seconds they take to arrive.
- **Moves:** `to` (goes there; `arc` for a jump), `spin` (turns a second) with `axis` "x|y|z", `turn` (degrees, once), `orbit` (radius) with `speed`, `bob` (floats up and down), `rock` (degrees, tilts back and forth around `axis`, growing: a swing, a shaking bridge), `sway` (metres, slides side to side along `swayAxis`, growing); `speed` sets how fast. `rot:[x,y,z]` in degrees tilts a thing.
- **Camera:** push pull orbit crane pan rise static. Give a list to cut inside a scene: `[{ "move":"push" }, { "cue":"words", "follow":"t", "yaw":60, "zoom":1.3 }]`. `follow` looks at one thing.
- Show cause and effect: something must move, arrive, fall, fill or break in every 3D scene. Two 3D scenes in a row should differ in place, angle or distance.
- If the shapes can't do it, write `custom/Name.tsx` (default export, gets `{ v }`, uses `useS()` from `../ui`) and use `{ "type":"custom", "name":"Name" }`. Rarely needed.
