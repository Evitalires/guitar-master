# Mock Loop diagnostic audit · 2026-12-14

**Handoff if interrupted.** Diagnosis complete on the stacked Styleguide at `/uistyleguide#sg-mock-loop`. Phase 2 visual approval is still open. No runtime changes were requested or made. Start any corrective work with the repeated E in Ode to Joy and the reduced-motion split below. Retain a single clock, stacked views, stable five-line pitch reference, and optional aids. Check the latest working tree before editing. [Design criteria](phase-0/player-lab.md) · [Timing contract](phase-0/contracts.md) · [Phase boundaries](phase-0/roadmap.md)

## What a student sees

At 80 BPM the first two E notes are 750 ms apart on the same open high string. The staff shows two attacks. TAB draws both zeros, but the green badge and ball cover the current one. The neck shows one persistent degree 3 marker. On the second E it gives no fresh attack cue. A learner can reasonably read this as a held E.

[Staff + TAB at the second E](mock-loop-evidence/ode-repeat-tab.png) · [Same instant in Staff + Fret, scrolled to see the neck](mock-loop-evidence/ode-repeat-fret.png)

## Highest priority

1. **Repeated notes lose their attack and sometimes their harmonic function.** The neck stores the first beat and degree for each string/fret. Later occurrences have no entry to activate. The first marker stays exposed, with an active outline only in the first quarter of a beat. In Ode to Joy, G over C at q=3 is degree 5. The same G over G at q=4 should display 1 in chord-relative mode, but still shows 5. Keep the physical cell, resolve each occurrence by event and lap, update its harmonic context and distinguish a repeated attack from a sustain. [Neck construction and frame loop](../src/ui/components/SongFretboard.svelte#L76)
2. **Reduced motion separates the views.** In Edge, toggle reduced motion while Staff + TAB plays. In 91 sampled animation callbacks the canvas went from 91 redraws to zero, while the staff moved about 34 px in both runs. The clock continues, so the highway can jump when motion returns. The neck still uses 140 ms opacity and scale transitions. Choose a synchronized reduced-motion presentation, such as stationary cues updated on attack. Suppress decorative movement consistently. [Canvas](../src/ui/components/HighwayCanvas.svelte#L169) · [Staff](../src/ui/components/RhythmNotationView.svelte#L694) · [Neck](../src/ui/components/SongFretboard.svelte#L290)
3. **The paired modes do not fit the anchored landscape layout.** On the two smaller landscape screens even the span from the top of the transport to the bottom of Staff + Fret exceeds the viewport by 82 and 53 px respectively. Scrolling to expose the bottom strings removes Pause from view. The sticky Styleguide toolbar overlaps the Mock Loop heading by about 10 px at 844 and in the 1152 paired views. Reserve space for transport and the complete instrument first. Move optional diagnostics out of the playing area and measure the visible edges again. [Composition](../src/ui/StyleguideView.svelte#L1798)
4. **The demo implies an assessment.** The constant “ON TIME · +4ms” is a preset, including while paused. Green outlines and the sinking effect are driven by proximity, regardless of input. At 80 BPM in the 16-quarter Ode loop the highlight begins about 277 ms before the actual attack and extends about as long after it. It can straddle successive eighth notes. Label simulation where it appears, keep timing feedback off by default, and move it away from the note. [Preset](../src/renderer/highway-primitives.ts#L165) · [Press window](../src/renderer/highway-primitives.ts#L689) · [Amazing Grace overlap](mock-loop-evidence/grace-dense.png)

## Timing, geometry and animation

- **Different visual timelines.** At 844 × 390 in Staff + TAB, Ode's F is due in 1.5 s at playback start. Its staff head is 66.88 px ahead of a playhead at screen x≈106. Its high-string pill is 165.01 px ahead of a projected hit at x≈207. Both arrive on time. The two cues are difficult to pair because their origins and distances differ. Perspective also shifts the hit x by string. The staff alone uses 52 px per quarter versus 33.43 in the pair. Switching can visibly move a stationary future note even while paused. Keep a consistent time axis or explicit correspondence around the hit, and decouple staff height from horizontal time scale. [Score scale](../src/ui/components/RhythmNotationView.svelte#L156) · [Projection](../src/renderer/highway-projection.ts#L155)
- **The score runs out before the loop returns.** At 11.25 s in Ode, q=15, there are zero upcoming staff heads. Staff lines stop near x=148 in a region ending near x=758. TAB already shows the next lap. At 12 s the opening score snaps into place. The finite SVG translates as one strip, including clef and meter. Keep five stable lines and preview the next occurrence through the seam, with a clear loop boundary. [Return screenshot](mock-loop-evidence/seam.png) · [Staff strip](../src/ui/components/RhythmNotationView.svelte#L975) · [Wrapped scene](../src/renderer/highway-mock.ts#L179)
- **Timing is sampled twice on canvas.** The animation callback computes scroll using its timestamp. The drawing function replaces it using a later performance.now() reading. The staff and neck use the callback timestamp. Long frames can cause intra-frame skew. Use a single timestamp per rendered frame. This is a code-level risk. The controlled samples below showed no accumulated drift. [Canvas draw](../src/ui/components/HighwayCanvas.svelte#L132)
- **Abrupt switches and lost choices.** Changing mode remounts the score. Turn off Chords in Staff + TAB and switch to Staff. Its pressed state returns to true. Chart height, target position and available space also change immediately. Preserve optional layers across views. For the planned Phase 5 transition, keep upcoming attacks stable as six physical strings dissolve into five pitch lines. Avoid treating one string as one staff line. [Branches](../src/ui/StyleguideView.svelte#L1824) · [Layer state](../src/ui/components/RhythmNotationView.svelte#L172)

## Information and interaction

- **Color can teach the wrong degree.** The highway maps semitones to four families. For example, F over C uses the fifth color even though it is degree 4. The neck uses seven families with flat labels and freezes the first context. The sticky root and color-mode choices are absent from the song projection inputs. Make the reference explicit and share the degree calculation. [Mapping](../src/renderer/highway-songs.ts#L186) · [Degree helper](../src/ui/components/degree-colors.ts#L15)
- **The hierarchy favors diagnostics.** At 844 × 390 the 117 px combined score has only 10 px between the outer staff lines and roughly 5 px lyric boxes. The full specimen scales down with its whitespace. The fixed status badge and jump ball overlap the attack label. The page also gives global controls more prominence than the song. Prioritize the current note, next attack, meter, tempo unit and Pause. Reflow optional lyrics, counts, chord hints and legend around a readable staff. [Desktop comparison](mock-loop-evidence/audit-1152standard-tab.png)
- **Some controls describe a different mode.** Staff + TAB draws at a 25% horizon while the readout shows the independent 18% value. Moving the combined slider to 35% leaves the readout at 18%. Generic and combined sliders coexist even in Staff. “Fingers” clears all five Ode neck labels. Show relevant controls and effective values, and label unavailable fingering explicitly. [Controls](../src/ui/StyleguideView.svelte#L1902) · [Label mapping](../src/ui/StyleguideView.svelte#L181)
- **Tempo and guidance are ambiguous.** In 6/8, “3 beats/bar” describes quarter-note duration, while the chart counts six eighths and the main grouping is two dotted quarters. The small header shows bare BPM. Strum arrows come from integer versus fractional quarter positions. They are inferred suggestions, including on single-note melodies. State the tempo unit and 3+3 grouping, and make inferred picking cues identifiable. “Straight” and “Swing” are display spans styled like choices. [Chart](../src/renderer/rhythm-chart.ts#L86) · [Score header](../src/ui/components/RhythmNotationView.svelte#L775)
- **Playback starts offscreen.** The shared clock starts when the Styleguide mounts. By the time the user reaches the example, the first note can be gone. There is no direct restart in the transport. The same-song selection returns early. A predictable start and replay action would make practice and verification easier. [Transport](../src/ui/StyleguideView.svelte#L211)

## Evidence and reproduction

Run `bun run dev` and open `/uistyleguide#sg-mock-loop`. The measurements used headless Edge 159 at device scale 1. The screen matrix used six modes × five songs × four sizes, with auxiliary panels closed and the sandbox scrolled to its anchor. Values are CSS pixels by which the **music stage bottom** exceeded the viewport, before the readout and settings. Zero means it fit vertically in that check.

| Viewport | TAB, Notes, TAB + Notes | Staff | Staff + TAB | Staff + Fret |
| --- | ---: | ---: | ---: | ---: |
| 844 × 390 | 0 | 0 | 44 | 173 |
| 667 × 375 | 0 | 0 | 54 | 144 |
| 1152 × 720 | 0 | 0 | 9 | 40 |
| 390 × 844 | 0 | 0 | 107–132 | 0 |

The transport wrapped to 134 px high in portrait. The measured stages had no horizontal overflow. At 844 × 390, Staff + TAB alone can fit after repositioning the page, but the default anchor and sticky header interfere.

For the attack sweep, inject the same millisecond time into performance.now and animation callbacks in an isolated test tab. Reset by changing songs. At each source onset, advance to start + beat × 60000 / BPM and allow two paints. Compare the corresponding SVG head center to the playhead, the canvas fret label draw coordinates to the string's projected hit, and the number of active neck markers. Count a stale degree when the first cell's chord-relative degree differs from the current attack. Count a color mismatch when the highway family differs from the natural number of that degree. The latter two columns overlap.

| Song | Scheduled | Active neck cues | Stale degrees | Highway color mismatches |
| --- | ---: | ---: | ---: | ---: |
| Ode to Joy | 15 | 5 | 6 | 4 |
| Amazing Grace | 9 | 5 | 2 | 1 |
| Row, Row, Row Your Boat | 10 | 5 | 0 | 3 |
| Jingle Bells | 11 | 4 | 0 | 1 |
| Greensleeves | 15 | 8 | 6 | 6 |
| Total | 60 | 27 | 14 | 15 |

All 60 staff centers fell within 0.04 CSS px of their playhead in the controlled samples. All 60 corresponding string/fret labels were drawn at their projected hit (x tolerance 0.1 px, y tolerance 4 px). Drawing a label does not guarantee visibility under the badge. Pausing at q=3, cycling all six modes and returning to Staff preserved q=3. Resuming for 750 ms reached q=4. Changing 80 to 120 BPM and advancing 500 ms reached q=5. Changing to Amazing Grace while paused returned to q=0.

In the separate live reduced-motion experiment, count clearRect calls on the Mock Loop canvas and sample the score transform over 91 animation callbacks before and after changing the preference. The normal sample had 91 redraws and a median callback interval of 8.34 ms. The reduced sample had zero redraws and the score moved 33.84 px. Both samples were short desktop runs. Sustained performance, physical-device readability and audio latency remain unverified. The Styleguide uses simulated playback. Count-in, seeking, speed controls, A/B rehearsal, animated transformations and real audio have later integration milestones.

**Verification order for a fix.** Require a fresh cue at every one of the 60 attacks, including repeats and lap zero crossings. Recheck reduced motion, a paused layer change, the 1.5 s target and the last second of each song. Repeat the viewport matrix with controls and all strings visible. Request physical landscape approval only after these checks pass.
