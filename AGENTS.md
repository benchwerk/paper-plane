# Rules for coding agents

The game is `index.html`, and `lib/three.js` is an unchanged library. There is no build step and nothing to install.

## Before you call a change done

Do all of this for every change to the game, without being asked.

Before you change anything, run `node test/play.mjs` once and copy `test/pictures` to a folder outside the repo. Those
are the pictures of the game as it was.

1. **Play test.** Run `node test/play.mjs`. It takes about 2 minutes, and 10 or more with `--no-gpu`, so don't cut it
   off. Every check must pass. If the speed check already failed before your change, tell the user the computer is too
   slow for it and give both numbers. On a machine without a graphics chip, add `--no-gpu` and tell the user that the
   speed was not checked.
2. **Look.** Open the new pictures in `test/pictures`, both phone and laptop, and compare them with the copy you made
   before your change. Passing checks don't show that it looks good.
3. **Fresh review.** Give the diff, the new pictures and the folder with the old ones to a new agent that has not seen
   your conversation. In Claude Code, use the `reviewer` agent in `.claude/agents`. If you can't start another agent,
   tell the user that the review is missing.
4. **Fix and repeat.** Fix what the review found and start again at step 1.

Then tell the user what changed, what you tested, and what you could not test.

If you change what the game does, change `test/play.mjs` so it still checks it. Never loosen a check to make it pass.

## The look

- The world looks like a nature film: low sun, real shadows, haze in the distance.
- Only the rings are bright green, `#8FF03C` on screen. Plants stay dull. The score, the plane and every effect that
  isn't part of a ring stay neutral, so green always means "fly here". Follow the user if they want another look.

## Mistakes already made here

- A comment placed in front of code on the same line switched that code off.
- Resizing or changing quality after drawing a frame emptied the picture and flashed black.
- Quality dropped after one short hiccup and never came back. Judge the speed over seconds.
- The lowest quality had a black hole in the distance. Look at `lowest-quality` too: phones may show it.
- `makeWorld` also runs as text inside a worker, so it can't use anything defined outside itself.

## Before a commit

- No names, email addresses, keys, tokens or paths from your computer, in files or in the message.
- A code comment says something the code can't. Leave out the rest.
