# Gobble Escape — turkey-run-game-01 entry

An original Thanksgiving escape game. Pure static files, no network
requests, no external resources, no copied assets. All art is drawn in
canvas/CSS code; all sounds are synthesized with WebAudio.

## Play

Open `game/index.html` in desktop Chrome (double-click works, no server needed).

- **Move:** WASD / arrow keys
- **Dash / flap-jump:** Space (short burst, 1.6s cooldown)
- **Hide:** stand still inside a haystack or bush — the farmer loses you
- **Goal:** grab corn (+50), reach the green EXIT gate to clear each level
- **Mute:** M, or the Sound button

## The game

You are a turkey escaping Thanksgiving dinner. The farmer patrols, and
when he has line of sight he chases you; if he loses you he searches your
last seen spot, then gives up and patrols again. Walls block his sight.
Levels: **Farm → Barn → Kitchen**. Each level the farmer gets faster and
sees farther; the Barn adds falling knives, the Kitchen adds hot ovens
plus faster knives. 3 lives. Caught three times and you are dinner;
clear the Kitchen and you are free.

Juice: particles on pickup/hits, screen shake on damage, squash-and-stretch
on the turkey, a synthesized music loop with mute toggle, autumn palette
(orange / brown / cream), comedic tone throughout.

## Files (`game/` — 44 KiB total, `index.html` 3.7 KiB)

| File | Responsibility |
|---|---|
| `index.html` | Page, canvas, HUD, title/caught/win screens |
| `css/style.css` | All styling, autumn palette |
| `js/game.js` | Main loop, state machine, input, collisions, knives, HUD |
| `js/player.js` | Turkey movement, dash, hiding, squash & stretch |
| `js/farmer.js` | Farmer AI: patrol / chase / search, line of sight |
| `js/levels.js` | Level data: Farm, Barn, Kitchen (walls, hay, ovens, corn) |
| `js/render.js` | All canvas drawing: turkey, farmer, scenery, particles |
| `js/audio.js` | WebAudio synthesized SFX + music loop, no audio files |

## Tests run (2026-11-28)

- `node --check` on all six JS files: pass.
- Node DOM-stub logic test (`/tmp/gobble-test.js`, not shipped): 15/15 pass —
  farmer chases in sight, ignores hidden player, wall blocks sight, dash
  cooldown works, all render functions execute.
- Headless Chromium 154 screenshot on a test machine: title screen renders
  (cream card, red heading, 4,318 unique colors) and gameplay canvas renders
  (ground, walls, 6,713 unique colors); live DOM check reported
  `STATE: playing | LEVEL: Farm | SCORE: 0 | ERRORS: (none)`.
- Soak test: 2,000 frames (~32s) of random input, no exceptions, 2 corn
  collected (+100).
- Scripted playthrough: ran right then up to the exit — advanced
  Farm → Barn on the first attempt, score 300 (exit bonus + corn).

## Known limitations

- No touch controls; desktop keyboard + mouse only.
- Music is a simple synthesized loop, not a recorded track.
- Fixed 2026-11-28: the farmer could get pinned on a wall corner while
  patrolling (he would hug the corner and never reach the player). He now
  detects being stuck and sidesteps perpendicular to the blocked direction,
  then picks a new patrol waypoint.
