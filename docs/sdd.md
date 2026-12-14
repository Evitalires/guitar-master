# Software Design Document: Guitar Practice Lab (MVP v1.2)

> Para el nuevo ciclo, consultar la [consolidación de producto](phase-0/README.md) y la [auditoría de compatibilidad](phase-0/audit.md). Este documento conserva la especificación del MVP.

> **Nota de alineación:** Este documento recoge el SDD v1.2 original adaptado a las decisiones técnicas validadas en [docs/decisions.md](decisions.md) (Svelte 5 + TS estricto, `AudioWorklet` + Web Worker, y alcance por fases).

---

## 1. Executive Summary & Platform Vision

Guitar Practice Lab is a browser-based, cross-platform web application designed to help guitarists master scales, chords, intervals, and musical phrases through real-time acoustic feedback. Running natively in modern web browsers via responsive web technologies and the Web Audio API, the user can seamlessly practice on a desktop PC (using an audio interface or microphone) or on a smartphone (using the built-in device microphone) without installing native apps.

The application bridges music theory and physical execution by treating the guitar as a structured, logical system. It renders color-coded exercises and chord diagrams on screen, listens to the player's instrument in real time, grades pitch and timing accuracy, and dynamically adapts the practice queue based on learner performance and user-selected musical goals.

---

## 2. Core Objectives

- **Cross-Device Web Architecture:** Fully responsive dark-mode layout supporting landscape/portrait mobile screens and wide desktop monitors with low-latency audio processing.
- **Adaptive Practice Session Builder:** Dual-mode curriculum engine combining an automated Practice Queue (spaced repetition for weak concepts) with User Electives (on-demand genre, technique, and ear-training templates).
- **Visual Music Theory & Fretboard Integration:** Dynamic ROY G BIV scale-degree color-coding, movable CAGED chord diagrams, and 6-fret position shift indicators that update in real time over backing progressions.
- **Real-Time Acoustic Evaluation:** Capture live guitar audio via microphone/interface to verify correct pitch (monophonic/polyphonic) and rhythmic timing against the scrolling hit-line.
- **Full Transport & Authoring Controls:** Songsterr-inspired player dock with speed scaling, A–B looping, multi-track mixing, and inline exercise editing.

---

## 3. System Architecture & Tech Stack (Aligned)

- **Runtime, Package Manager & Tests:** Bun (`bun install`, `bun test`) + Vite (`runes: true`).
- **Frontend & UI:** Svelte 5 (Runes) + TypeScript estricto (`strict: true`, `noUncheckedIndexedAccess: true`), CSS Grid/Flexbox for responsive PC/Mobile layouts.
- **Rendering Engine:** Híbrido — Canvas 2D a 60fps para el timeline en movimiento (notas, bloques ROY G BIV, hit-line, curva de pitch) + SVG/DOM estático para diagramas CAGED de referencia, marcadores A–B y controles.
- **Audio Synthesis & Timing:** Native Web Audio API (`AudioContext` con `latencyHint: 'interactive'`) usando un lookahead scheduler de precisión por muestra para clics de metrónomo, count-ins y síntesis de referencia (*Fase 1*); SoundFonts multi-instrumento y drum grooves (*Fase 2+*).
- **Pitch & Audio Analysis (Off-Main-Thread):**
  - Captura mediante `AudioWorklet` + `SharedArrayBuffer` / Ring Buffer hacia un **Web Worker** dedicado (sin polling de `AnalyserNode` en el hilo principal).
  - **Monophonic Detection (Scales/Intervals):** McLeod Pitch Method (MPM / Pitchy) sobre buffers de tiempo en el Worker.
  - **Polyphonic Detection (Chords):** Fast Fourier Transform (FFT) frequency bin energy matching para verificar raíz, tercera, quinta y séptima simultáneamente.
- **Spaced Repetition & Session Engine:** Client-side scheduling algorithm tracking accuracy scores, timing drift, and last-practiced timestamps to auto-populate due items in the Practice Queue.
- **Data Persistence & Export:**
  - *Fase 1:* `IndexedDB` (`idb`) para estado de cola, favoritos, calibración, ediciones custom e historial de progreso + exportación/importación `.json`.
  - *Fase 2+:* Grabación de buffer de audio para autoevaluación y exportadores `.gp`, MIDI y PDF imprimible.

---

## 4. Data Model (Exercise, Queue & Session Schema)

All exercises, scales, chords, and session queues are stored in a standardized JSON schema supporting ROY G BIV functional coloring, CAGED forms, and spaced-repetition metadata. `timeSignature` is typed as `[number, number]` (e.g., `[4, 4]`).

```json
{
  "sessionState": {
    "activeTab": "queue",
    "dueCount": 5,
    "queue": [
      {
        "queueId": "q_101",
        "exerciseId": "c-major-scale-pos1",
        "category": "Scale",
        "title": "C Major (Ionian)",
        "source": "spaced_repetition",
        "masteryScore": 0.68,
        "dueDate": "2026-12-02T19:00:00Z",
        "order": 1
      },
      {
        "queueId": "q_102",
        "exerciseId": "blues-in-a-12bar",
        "category": "Chord Progression",
        "title": "Blues in A (A7-D7-E7)",
        "source": "user_elective",
        "masteryScore": 0.45,
        "dueDate": "2026-12-02T19:00:00Z",
        "order": 2
      }
    ]
  },
  "exercise": {
    "id": "blues-in-a-12bar",
    "title": "A7 - D7 - E7 12-Bar Blues",
    "category": "Chord Progression",
    "tags": ["Blues", "Chords", "Jam Along"],
    "isFavorite": true,
    "lastModified": "2026-12-02",
    "revisionNotes": "Added movable dominant 7th chord diagrams and modal scale overlays.",
    "tempo": 68,
    "transposeSemitones": 0,
    "tuning": ["E2", "A2", "D3", "G3", "B3", "E4"],
    "timeSignature": [4, 4],
    "keyCenter": "A",
    "tracks": [
      {
        "trackId": "guitar-1",
        "name": "Clean Electric Guitar",
        "instrumentProgram": 27,
        "volume": 1.0,
        "isMuted": false,
        "isSolo": false,
        "events": [
          {
            "id": "evt_1",
            "kind": "chord",
            "beat": 0.0,
            "duration": 4.0,
            "name": "A7",
            "romanNumeral": "I7",
            "cagedForm": "E",
            "activeModeOverlay": "A Mixolydian",
            "mutedStrings": [],
            "notes": [
              { "string": 6, "fret": 5, "pitch": "A2", "frequency": 110.00, "degree": "1", "colorHex": "#EF4444" },
              { "string": 4, "fret": 5, "pitch": "G3", "frequency": 196.00, "degree": "b7", "colorHex": "#8B5CF6" },
              { "string": 3, "fret": 6, "pitch": "C#4", "frequency": 277.18, "degree": "3", "colorHex": "#EAB308" },
              { "string": 2, "fret": 5, "pitch": "E4", "frequency": 329.63, "degree": "5", "colorHex": "#3B82F6" }
            ]
          },
          {
            "id": "evt_2",
            "kind": "note",
            "beat": 4.0,
            "duration": 1.0,
            "string": 6,
            "fret": 8,
            "pitch": "C3",
            "frequency": 130.81,
            "finger": 1,
            "shiftType": "none",
            "pickDirection": "down",
            "degree": "1",
            "solfege": "Do",
            "colorHex": "#EF4444"
          }
        ]
      }
    ]
  }
}
```

---

## 5. User Interface & Control Architecture

### 5.1 Top Header & Quick Mode Selector
- **Play / Loop / Reset Cluster:** Primary transport triggers alongside an unrestricted Playback Speed Slider (25% to 150%) that time-stretches audio without altering pitch.
- **Exercise Quick-Picker:** Instant dropdown filters for Scale / Chords, Root Key (C through B), Mode / Quality (Ionian, Dorian, Mixolydian, etc.), and a Random generator button.
- **Session Performance Metrics:** Displays star mastery rating, real-time Accuracy %, and personal Best score.

### 5.2 Practice Session Builder (Queue & User Electives)
Positioned directly beneath the top bar, this collapsible module structures the user's practice routine:
- **Practice Queue Tab (with DUE Badge):**
  - Displays horizontal, drag-and-drop reorderable Session Cards.
  - Automatically registers concepts where the user scored below threshold (< 85% accuracy or high timing drift) for spaced-repetition review.
  - Each card includes a drag handle, a Skip button, and a remove trigger.
  - Completing an item automatically advances the timeline to the NEXT UP preview banner.
- **User Elective Tab & + Add from Electives Drawer:**
  - Opens a searchable catalog drawer categorized by Genres (Blues, Jazz, Rock), Techniques (Picking, Legato, Chords, Chords in Pairs), and Ear Training (Interval Quizzes, Blind Triads).
  - Clicking any elective chip injects a curated routine or backing track directly into the active session queue.

### 5.3 Visual Theory & Timeline Controls
- **Progressive Scaffolding Modes:**
  1. **Root anchors:** Displays only the red root notes (`1`) across the fretboard to build spatial orientation.
  2. **First appearance:** Highlights initial octave positions and 6-fret box shifts.
  3. **Full scale:** Renders the complete pattern.
- **Label & Color Toggles:**
  - **Labels:** Switches note pill text between Fret numbers, Letters (`C, D, E`), Intervals (`1, 2, b3`), Solfège (`Do, Re, Mi`), or Hide (for blind ear-training recall).
  - **Color:** Toggles between Scale degree (**ROY G BIV**: `1`=Red, `2`=Orange, `3`=Yellow, `4`=Green, `5`=Blue, `6`=Indigo, `7`=Violet) and Fret position (finger assignment).
- **Central Scrolling Practice Lane:**
  - 6-string horizontal fretboard lane (`e, B, G, D, A, E`) with a vertical green Hit-Line and parabolic jump arcs indicating string skips or position shifts.
  - Displays inline Fretboard Chord Diagrams (`A7, D7, E7`) directly above the strings at chord change boundaries, highlighting root notes and muted strings (`X`).

### 5.4 Bottom Floating Player Dock
A collapsible transport dock that minimizes during active play on mobile/desktop:
- **Navigation & Input:** Skip step button and Mic live audio input toggle/calibration trigger.
- **Session Playback:** Restart, Play along (live grading mode), Count-in (1–2 bar pre-roll), Click (metronome / drum groove toggle), and Hear it (reference synthesis playback).

---

## 6. Core Pedagogical Practice Modes

1. **Interactive Mode Jam:** Loops two-chord vamps (`I–IV`, `I–V`, `I–vi`) or 12-Bar Blues progressions while dynamically shifting the ROY G BIV degree colors on the fretboard to visualize modal function over each chord change.
2. **Chords in Pairs Subdivision Trainer:** Drills transitions between two selected chords over a 5-minute cycle, stepping automatically from Whole notes → Half notes → Quarter notes → Eighth notes → Sixteenth notes at a steady BPM.
3. **Blind Ear-Training & Vocal Prompt Mode:** Hides visual fret numbers, plays a reference root plus a mystery interval or triad, and grades the user's ability to locate and play it back by ear.
4. **Post-Run Self-Evaluation Checklist (Fase 2+):** Upon finishing a full pass without stopping, prompts the learner to review their recorded audio buffer across six pillars: Pitch, Rhythm, Timbre, Dynamics, Technique, and Notation.
