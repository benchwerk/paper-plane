# Paper Plane

Fly a folded paper plane down a canyon at sunset. Steer through the green rings and stay off the rock.

![A paper plane flying towards green rings in a red rock canyon](docs/flight.jpg)

It is one HTML file with [three.js](https://threejs.org) next to it. The canyon, the plane and the sounds are all made
in code, so there are no models, photos or sound files.

## Get it with one prompt

Paste this into Claude Code or another coding agent:

```text
Clone https://github.com/benchwerk/paper-plane and open index.html in my browser so I can play it.
When I've played, ask me once if I want to star the repo on GitHub. Only star it if I say yes.
Then ask me what I want to change. Make the change and follow AGENTS.md to test and review it.
```

## Or without an agent

Download the repo (**Code → Download ZIP**), unpack it and open `index.html`. There is nothing to install, and it works
offline.

| | Start | Steer |
| :-- | :-- | :-- |
| Computer | click, Space or Enter | move the mouse |
| Phone | tap | move your finger |

To play on a phone, put the folder on any web host and open the address there.

- `index.html#demo` flies by itself.
- `index.html#q=0` to `#q=4` holds one picture quality, from lowest to highest. Without it, the game picks one that runs
  smoothly. Use `&` for both: `#demo&q=0`.

## Change it

Everything is in `index.html`. These are good places to start:

| To change | Look for |
| :-- | :-- |
| The canyon, pillars and arches | `makeWorld` |
| The plane | `the paper plane` |
| How the rings look and move | `ringMat`, `function place` |
| Catching, the score, and how far apart the rings are | `function step`, `const RR`, `hasRing` |
| Speed and steering | `function step` |
| Sound | `function chime`, `function windSound` |
| Picture quality levels | `const TIERS` |

## Test it

```bash
node test/play.mjs
```

This needs Node 22 or newer and Chrome, Edge or Chromium. It plays the game at phone and laptop size: it flies through
rings, steers to the edges, crashes and starts again. It also checks the speed, page errors, and that nothing is loaded
from the internet. Pictures go to `test/pictures`, and the set from the run before moves to `test/pictures-before`.

The same test runs on GitHub for every push and pull request, without the speed check, because those machines have no
graphics chip.

Coding agents get their rules from [AGENTS.md](AGENTS.md): test, look at the pictures, and get a fresh review before
calling a change done.

## Known limits

- Tried on one Mac and one Android phone, both in Chrome. iPhone, Safari and Firefox are untested.
- The rock lines are too even in places.
- The rings do not show in the water.
- In a few places the top of the canyon wall ends in a straight edge on the horizon.

## Licence

[MIT](LICENSE). three.js 0.170.0 is included unchanged as `lib/three.js` (its own file name is `three.cjs`) under its
[MIT licence](lib/three-LICENSE.txt).

Made by [benchwerk](https://github.com/benchwerk) for [@promptedonce](https://www.instagram.com/promptedonce/), with
Claude Code.
