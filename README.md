# Palm City Drift 🌴🏎️

A 3D coastal open-world street racing game built with **Three.js WebGL**, **Vite**, and **CrazyGames SDK v3**.

**[Play Live on GitHub Pages →](https://prerrna.github.io/palm-city-drift/)**

![Palm City Drift Cover](./crazygames-assets/cover-landscape.png)

## Game Modes
- **Free Roam:** Cruise palm-lined Ocean Drive, sandy beaches, and downtown avenues with live traffic, Speed Traps, Supply Airdrops, Power-Up Cubes, and Heat 1–5 police pursuits.
- **Street Race (2 Laps):** High-speed checkpoint loop against rival supercars with glowing sky beacon, directional nav arrow, and podium standings.
- **Royale Mode:** Outlast 6 rival supercars inside a shrinking electric Blue Zone using EMP shockwaves, Takedowns, and parachuting Supply Airdrops.
- **Online Live *(local / self-hosted)*:** Run `npm run server` alongside `npm run dev` to race real people in real time via WebSockets with shareable room codes.

## Features
- **10 Original Sculpted 3D Supercars** with spinning/steering wheels, clearcoat paint, reactive brake lights, and exhaust nitro flames.
- **Live 3D Garage Customizer:** 8 paint finishes, spoilers, rim finishes, neon underglow, window tint, headlights, exhaust flame colors, widebody kit, roof scoop, engine tune stages, and special gameplay perks (`Twin NOS Tank`, `Drift Pro Tires`, `Police Jammer`, `Armor Chassis`, `Bounty Boost`).
- **3 Lighting Moods (`T`):** `Palm Dusk`, `Heat Night` (with falling 3D rain), and `Palm Day`.
- **Procedural Web Audio Synth:** Car-specific engine tones, gear-shift backfire pops, tire screech, police sirens, and speed-reactive synthwave music.

## Controls
| Action | Keys |
| :--- | :--- |
| Drive / Brake / Reverse | `W` / `S` or `↑` / `↓` *(auto-adapts to AZERTY/ZQSD)* |
| Steer Left / Right | `A` / `D` or `←` / `→` |
| Handbrake Drift | `Space` |
| NOS Nitro Boost | `Shift` |
| EMP Shockwave Blast | `E` |
| Trigger Police Pursuit | `B` |
| Switch Camera (Chase / Wide / Hood) | `C` |
| Change Sky (Dusk / Night / Day) | `T` |
| Toggle 3D Rain | `G` |
| Car Horn | `H` |
| Toggle Audio | `M` |
| Pause | `P` (or click `⏸`) |
| Reset Car | `R` |

## Local Development
```bash
npm install
npm run dev       # Start game at http://localhost:3000
npm run server    # Optional: start WebSocket server for Online Live multiplayer
npm run build     # Production build -> dist/
npm test          # Run Vitest unit tests
```
