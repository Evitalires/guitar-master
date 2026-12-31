# Acoustic guitar sample sources

These are original recorded instrument samples, redistributed under CC0 1.0.
The repository keeps the recordings local; there are no runtime third-party requests.
The original steel and nylon banks are renamed to their original MIDI pitch centers, with no audio conversion.

- Steel-string — Jeff Learman, Martin HD28, Discord SFZ GM Bank.
  https://github.com/sfzinstruments/Discord-SFZ-GM-Bank/tree/7a9c478fe331f94f246d33332f0adedb25bbbe27/Discord%20GM/Melodic/026-Acoustic%20Guitar%20(steel)
  The source SFZ states CC0. 15 WAV files, MIDI roots 40–83.
- Nylon-string — Roberto, FreePats Spanish Classical Guitar (2019-06-18).
  https://github.com/freepats/spanish-classical-guitar/tree/6f4eb1b092acc88f5448cea1a0001bd07b971af8
  19 FLAC recordings selected from the source SFZ, MIDI roots 40–84.

CC0 dedication: https://creativecommons.org/publicdomain/zero/1.0/

The accompanying source SFZ files document their original pitch mappings and source filenames.
Playback uses nearest-root transposition, shared articulation contours and peak normalization.
The recordings retain their natural decay rather than substituting an oscillator for a long
written acoustic note. The legacy electric sample bank stays in ../freepats/.

## Archtop

Karoryfer Samples, Shinyguitar by D. Smolken, [source](https://github.com/sfzinstruments/karoryfer.shinyguitar/tree/57243cca85277dbcc120ce17c6178032f93c80f3), [CC0 1.0](https://github.com/sfzinstruments/karoryfer.shinyguitar/blob/57243cca85277dbcc120ce17c6178032f93c80f3/LICENSE).
The archtop folder contains individual electric notes named by MIDI root, original velocity layer (2 or 4) and take (1 or 2), plus mute_strings1–4 from acoustic and electric channels (rr1). Trimmed, peak scaled, faded and resampled to 24 kHz mono PCM16.

## Performance acoustic layers

- Steel uses the microphone channel of the pinned Shinyguitar source above. The 40 archtop/mic-ROOT-LAYER-TAKE.wav files use Samples/acoustic/NOTE_vlLAYER_rrTAKE_1.wav, layers 2 and 4, takes 1 and 2. MIDI 40, 45, 48, 54, 57, 63, 66, 72, 78, 84 correspond to e2, a2, c3, gb3, a3, eb4, gb4, c5, gb5, c6. Mono 24 kHz PCM16, peak scaled, onset trimmed, faded at 1.8 s. This is an archtop, distinct from the Martin base bank.
- Nylon uses [Meta Nylon Guitar](https://github.com/facebookincubator/Meta-open-sound/tree/a35af6ccc89efbb119778d41d12db03ecafb3889/systems/instruments/meta-nylon-guitar) under the included CC0 1.0 dedication. The 60 classical/ROOT-LAYER-TAKE.ogg files are unchanged mono Vorbis recordings verified against upstream SHA256SUMS. Layers 1–3 are Vel01Finger, Vel02Pick and Vel03Pick. The loader trims and peak scales up to 1.8 seconds for playback.
- Roots 40, 45, 48, 54, 57, 63, 66, 72, 77, 83 use LowE, A, A, D, G, B, HighE, HighE, HighE, HighE respectively. Alternate takes use the next lower string at the same pitch except at 40 and 83, where they use 41 and 82 on the same string with rate correction. These are alternate positions, not repeated takes at one position.
- The three banks keep the four recorded mute transients per bank. Missing optional layers fall back to the other take or the base instrument.
