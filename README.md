# Timer — Voice-Guided Workout PWA

**Live app:** https://pakhniushchyi-ui.github.io/Timer/consumer/?v=77
**Polish version:** https://pakhniushchyi-ui.github.io/Timer/consumer/pl/?v=4

Timer is a free, open-source, voice-guided workout timer that runs entirely in the browser as a Progressive Web App (PWA). No account, no installation from an app store, no tracking — open the link, add it to your home screen, and train.

It was created and is maintained by **Oleksii Pakhniushchyi** (Opole, Poland) as a personal rehabilitation and strength-training tool, and has been developed iteratively through **77 released versions** based on real daily use.

## Why it exists

After years of driving a taxi and a serious low-back episode, the maintainer needed a training tool that:

- speaks every instruction out loud, so there is no need to look at the phone mid-exercise;
- counts sets, reps and sides, signals rest periods, and announces the next exercise;
- progresses load gradually and safely (5 difficulty levels per programme, fine-grained adjustments);
- works on an ordinary phone at home with minimal equipment (dumbbells, EZ bar, pull-up bar, mat).

Commercial fitness apps were either paywalled, overloaded, or not adapted to back-friendly home training. Timer fills that gap — free and open.

## Programmes

- **Моя поясница (My Lower Back)** — a graded lumbar rehabilitation programme: bird-dog, heel touches, dead-bug heel taps, goblet squats, Romanian deadlift, glute bridge with leg lift, prone leg lifts, side plank, push-ups, plank. Five levels, exact per-side dosing.
- **Альфа (Alpha)** — chest, shoulders, triceps.
- **Бета (Beta)** — back, rear delts, biceps and forearms.
- **Гамма (Gamma)** — shoulders, triceps, forearms, calves.
- **Program rehabilitacyjny na odcinek lędźwiowy** — full Polish version (UI, voice and exercise artwork in Polish).

Each exercise has anatomical artwork (start/end positions, target muscle), a spoken technique briefing, and configurable weight, sets, reps, work time and rest.

## Features

- Russian and Polish voice coaching (SpeechSynthesis) with countdown beeps that never compete with the voice
- One effective configuration drives the card, settings, timer, voice and history — no desync
- −/+ steppers for every parameter; manual overrides survive updates
- Weight log with chart, year training calendar, workout history (uncapped)
- Backup export/import; data persists automatically across versions (localStorage)
- Custom workout constructor
- Dark, compact, one-hand mobile UI; installable PWA with its own icon

## Tech

Vanilla HTML/CSS/JavaScript, no build step, no dependencies. Timestamp-based timer engine, WebAudio signal channel, Wake Lock during workouts, GitHub Pages hosting.

## Maintainer

Oleksii Pakhniushchyi — primary and sole maintainer: product design, exercise programming, testing on a real device after every release, and all release decisions. Development is AI-assisted (pair-programming with AI coding agents), with the maintainer specifying, reviewing and verifying every change on his own phone before it ships.

## License

Free to use. Open an issue if you train with it and something breaks.
