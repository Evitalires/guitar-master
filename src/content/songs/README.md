# Guitar Master song authoring

Give another model this guide, [the 1.3 JSON Schema](../song.schema.json), the supplied score, title and musical root. The schema describes structure. The compiler checks timing, references and playability.

## Copyable prompt

> Convert only the supplied TAB into a Guitar Master 1.3 song following the attached schema and guide. Read strings, fret numbers, simultaneous attacks, rests, ties, techniques and rhythmic subdivisions measure by measure. Check overlapping screenshots by measure number. Never fill gaps from memory. If anything is missing, conflicting or unsupported, list the affected measures and ask for clarification before returning a file. Otherwise return one valid JSON file named <id>.json, without commentary. Check all tick totals and repeat references before responding.

## Example

~~~json
{
  "version": "1.3",
  "id": "compound-example",
  "title": "Compound example",
  "bpm": 80,
  "meter": [6, 8],
  "root": "E",
  "shapes": {"pair":"0----0"},
  "rhythms": {"six":[3,3,3,3,3,3]},
  "marks": {"ring":"let ring"},
  "bars": [
    {"chord":"Em","rhythm":"six","tab":[
      {"shape":"pair","holds":{"6":18},"direction":"up","mark":"ring"},
      "----0-","-----0","----0-","-----0","----0-"
    ]},
    1
  ]
}
~~~

- Use a unique lowercase ID starting with a letter or digit. Hyphens and underscores are allowed. The local- prefix is reserved. Supply title, optional subtitle, quarter-note BPM (30–240), meter and root A–G with optional accidental. Convert dotted-quarter BPM by multiplying by 1.5. Session tempo can override the source.
- Six ticks per quarter. Totals for 2/4, 3/4, 4/4 and 6/8 are 12, 18, 24 and 18. In 6/8 group two dotted quarters. Eighth, sixteenth and beamed thirty-second notes take 3, 1.5 and 0.75. Three consecutive t8, t16 or t32 tokens take 6, 3 or 1.5 total. Use complete groups in one voice. Version 1.2 also supports isolated 32nds and 32nd rests (0.75 ticks each). Optional feel defaults to straight. For swing specify performed 4+2 tick eighths and set feel to swing.
- Each bar has a rhythm array or alias, and one tab item per duration. Optional chord labels apply to the bar or individual attack. An integer copies an earlier bar by number starting at 1.
- Read each shape low E to high e (strings 6 to 1), opposite the displayed TAB rows. Use - for omitted, 0 for open, brackets for 10–24, e.g. ---[12]--. Simultaneous strings share one shape. Use rest for silence. Aliases reference shapes. Avoid aliases identical to literal shapes or rest.
- An object with shape can specify hold in ticks including the attack, or holds by string number overriding that default. A sustain may extend through the next bar, with no overlapping attack on that string. Each side of a tie must be a supported figure. A mark references a label in marks. Labels alone do not sustain sound.
- Multiple strings sound together unless you specify `direction` as `down` (thick to thin, ↑ on TAB) or `up` (↓). A directed sweep staggers strings by 9 ms within the duration. Use `{"shape":"dead","direction":"down"}` for a damped rake after releasing all strings. Reserve the name dead. Use `palmMute: true` on a pitched shape for short damping (130 ms maximum).
- For one string use `"gesture":{"articulation":"hammer","targetFret":5}`. Hammer and bend go higher, pull lower. Slide, tap and trill take a different destination. Vibrato, harmonic and palm-mute omit the target. Use the sounding pitch for harmonic. A bend returns, a trill alternates and a slide glides. Inline targets use the midpoint cue without another attack. For separately timed adjacent single notes on the same string put `"gesture":{"articulation":"pull","fromPrevious":true}` on the destination instead. Also available for hammer, tap and slide. This plays a softer arrival. Use only one gesture per note.
- Each pitched attack accepts `dynamic` (pp, p, mp, mf, f, ff, default mf), `accent: true` for extra emphasis and `releaseMs` (3–120) for the final fade inside the written hold, capped at one third of remaining time. These apply to every sounding string in the shape. Keep independent ends with holds. A rest leaves previously held strings ringing until their ends.
- Transcribe one reading of the supplied TAB. Preserve visible markings, flag obscured ones and leave unspecified directions unset. Never substitute generated suggestions for source markings.

## Additional 1.2 notation

- Use five consecutive `q16`, six `s16` or seven `sept16` tokens for equal sixteenths in the time of four. Each group takes one quarter and stays within one bar in a single voice. Include rests in the count. Use two groups of three `t16` for two separate triplets. Avoid holds and dead rakes in these groups.
- Use `{"shape":"-----7","graceFret":5}` for a short slashed approach on the same string. The lead-in takes the first 20% of the written duration, capped at 65 ms. There is one evaluated target. Staff uses a grace pitch label. Do not combine this field with a gesture on the same note.
- Use `{"shape":"0----5","holds":{"6":12},"gestures":{"1":{"articulation":"hammer","targetFret":7}}}` for an independent ornament over ringing bass. Keys are sounding guitar strings 1–6. Each accepts one inline gesture without fromPrevious. The primary rhythm shows the shortest attack. Extra green figures below it represent distinct concurrent durations. A strummed Highway chord retains its diagram. Read member ornaments in Classic TAB.

## Version 1.3 · advanced techniques

See [Advanced techniques](advanced-techniques.json). Existing 1, 1.1 and 1.2 songs retain their defaults. Use these optional fields only when the source specifies the effect.

- On inline hammer, pull, tap, bend and slide gestures, `arrival` is a fraction strictly between 0 and 1 of the sounding duration. The default is halfway for shaped gestures. Slide and bend accept `start` before arrival. Use `vibratoAt` at or after arrival for combined vibrato. Linked notes use their own timestamps.
- The bend target is the equivalent higher fret (one fret for a half step, two for a whole step). A shaped bend holds unless `release` gives the fraction where the return starts. Use `preBend: true` without start or arrival for a raised starting pitch. Release must follow arrival and vibrato onset. A bend without any timing fields retains the original rise and return.
- `harmonicKind` on harmonic accepts natural, artificial or pinch. Write the sounding pitch. These are filtered timbres, not recordings of individual harmonic techniques.
- `tremolo` on a single straight note expands to 2, 4, 8 or 16 alternating strokes inside its duration. Each must be a quarter through 32nd, undotted. Only the first receives the accent. No extra hold, grace or gesture on that slot.
- Use `{"shape":"dead","percussion":"body"}` or `slap` without direction. Both are unpitched. The compiler requires previously held strings to be released. The audio uses synthesized transients.
- Classic TAB uses bend arrows and separate vibrato waves following the [Hal Leonard legend](https://www.halleonard.com/bin/GuitarNotationLegend.pdf). Percussion labels describe the action. Staff preserves one figure with a technique label when an exact split cannot be written.

## Author review

Run `bun scripts/validate-song.ts path/to/<id>.json --suggest` to locate unspecified sweeps, text-only marks and possible same-string transitions. Suggestions are questions for manual comparison with the screenshot. The command never applies them.
To replace one complete TAB item use `bun scripts/validate-song.ts input/demo.json --replace 2 3 '{"shape":"-----5","dynamic":"p"}' output/demo.json`. Count bars and slots from 1, including rests. Use an existing output directory and an unused filename matching the song ID. This exports 1.3 after validation, isolating repeats. Review legacy implicit directions when upgrading. Older 1.1 files retain default down arrows.

## Validate and add

Run `bun scripts/validate-song.ts path/to/<id>.json` from the repository root. Then place the file in src/content/songs/ and run `bun run verify`. Practice Lab discovers songs automatically. No catalog code edits are needed. Existing numeric version 1 files retain their original format, including [Autumn Leaves](autumn-leaves-paul-davids.json).
