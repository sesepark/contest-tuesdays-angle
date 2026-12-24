# Tuesday’s Angle

Tells you which way to turn a bumped camera, and how far, until its picture matches the one you saved.

![The practice bench: 57 px off, turn the camera left](docs/app.png)

**[Open it in your browser](https://sesepark.github.io/contest-tuesdays-angle/)** · **[Watch the 34-second demo](https://sesepark.github.io/contest-tuesdays-angle/docs/demo.mp4)**

No install, no sign-up, no webcam needed for the practice bench.

Try it: line the picture up by eye → press **Looks right to me** → follow the arrow. Then press **Turn off the lights** to see it refuse to answer.

## Who it is for

Imagine a student teaching a small robot arm to pick up blocks. They record the same task about 50 times, and the [LeRobot guide](https://huggingface.co/docs/lerobot/il_robots) asks them to keep the cameras fixed for all of it. Overnight, somebody knocks the stand. One user [wrote](https://github.com/huggingface/leLab/issues/138) that “getting the framing back by eye is unreliable”. Another [tracked a tripod camera](https://github.com/huggingface/lerobot/issues/4496) that nobody meant to touch, and the background had shifted about 40 pixels within a two-minute recording.

The first post suggests laying the saved photo over the live view, half see-through, and nudging until they line up. That still leaves the judging to your eye.

px is how far the corners of the picture have moved, in a picture 640 pixels wide. 3 px is about half a percent of its width.

| You ask | See-through photo and your eye | Tuesday’s Angle |
|---|---|---|
| Did it move at all? | Only if you notice | A number, checked four times a second |
| Which way do I turn it? | Try one, look, try again | One arrow at a time |
| Is it good enough now? | “Looks right to me” | OK at 3 px or less |
| The room is dark. Now what? | You guess | It says “Can’t tell” |

## Three ways to use it

- **Practice**: a bumped camera on a picture. Works with a mouse, a finger or the keyboard.
- **My camera**: saves one view per webcam in your browser and checks against it next time. You can download the result as `camera-check.json` and keep it next to your recordings.
- **Two pictures**: compares an old photo with a new one from the same camera.

Pictures and video stay in your browser. There is no server.

## How it works

1. Both pictures are shrunk to 320 × 180 and turned grey.
2. Small patches of the saved picture are searched for in today’s picture.
3. The shift, twist and zoom that most patches agree on is kept. Patches that disagree, such as a moved box, are dropped.
4. The four parts (sideways, up and down, twist, distance) are put in the same unit: how far they move the corners of a 640-pixel-wide picture. The biggest one becomes the arrow.

If fewer than 12 patches agree, it says “Can’t tell”. If the match is within 3 px but under half of the patches agree, it says “Not sure”.

## Run it and test it

Download the folder and open `index.html`. There is nothing to build.

```
node test.js
```

The test checks all eight directions, an unmoved camera, a dark room, pure noise, a covered lens, and things that move while the camera stays still. It then bumps the practice photo 200 random ways (up to 50 px sideways, 30 px up or down, 6° and 6%), three times over:

| 200 random bumps each | Answered | Middle error | Worst error |
|---|---|---|---|
| Clean picture | 200 | 0.11 px | 0.29 px |
| Some blur and noise | 200 | 0.37 px | 1.39 px |
| Heavy blur and noise | 200 | 0.94 px | 3.04 px |

“Some” smears every point over 10 px and adds random speckle of up to ±15 brightness steps out of 255. “Heavy” is 14 px and ±20. The worst error depends on the random draw: in another run the heavy case reached 3.86 px.

## Where it can fail

- Those bumps, the blur and the noise were all made by a script from one photo. It is not a camera test. A real camera also adds depth, and it has not been tested on a real stand yet.
- A camera that slid sideways looks almost the same as one that turned. This has not been tested. It can end in “Not sure”.
- Park the robot arm the same way before you save and before you check. When only the gripper and blocks moved (12% of the picture), it still said OK. When the whole arm moved (38%), it blamed the camera and gave a wrong arrow.
- It needs texture. A blank wall gives “Can’t tell”.
- The 3 px limit is a choice, not a standard.
- The demo video runs the app’s own code from a script. The 14 px miss “by eye” in it is staged, not a measurement of a person.

## Related work

- [LeRobot issue #4496](https://github.com/huggingface/lerobot/issues/4496) is the closest: a command-line check for robot setups, with code in an open pull request. It reports how far a camera drifted and which way to pan, can show an overlay to nudge against, and saves the arm’s pose too, which this one does not. This one runs in a browser and gives one move at a time until the picture matches.
- [Computational Re-Photography](https://people.csail.mit.edu/soonmin/rephoto/rephoto.pdf) (Bae, Agarwala, Durand, 2010) guided photographers back to an old viewpoint with arrows. It also found that untrained people could not do it from a see-through overlay.

## How AI was used

| Tool | What it did |
|---|---|
| Claude (Anthropic) | Research, the idea, the code and tests, page design, writing, video editing |
| GPT Image (OpenAI) | The practice photo of the robot arm |
| Gemini text-to-speech (Google) | The voice in the demo video |

The app itself does not use an AI model. It compares pixels.

## Credits

Code: MIT. Fonts: Gmarket Sans and Pretendard, SIL Open Font License 1.1 (`fonts/OFL.txt`). Music in the demo video: “Sweet September” by Arulo, Mixkit.
