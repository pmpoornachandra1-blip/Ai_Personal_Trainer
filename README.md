# SmartCoach

SmartCoach is a browser-based exercise companion inspired by the team's project presentation. It uses MediaPipe Pose to estimate body landmarks, measures a joint angle, and counts a complete low-to-high movement cycle. Choose squat, bicep curl, push-up, shoulder press, or lunge; the app shows the working joint, rep count and simple movement cues, with optional speech. Use **Test voice** to check your browser audio before a workout.

## Run locally

1. Install Python 3.9 or newer and create a virtual environment: `python -m venv .venv`.
2. Activate it (`source .venv/bin/activate` on macOS/Linux, or `.venv\Scripts\activate` on Windows).
3. Install dependencies: `pip install -r requirements.txt`.
4. Run `python main.py`, then open **http://127.0.0.1:5000/** in Chrome or Edge.
5. Select an exercise, then click **Start camera** and allow access, or choose **Choose a video** to use a local MP4 or WebM file. Keep the working joints visible, and use a side view for best results. Video controls allow pause and replay; seeking resets the repetition count. Reset between sets or when changing exercises. If camera access stays pending, check browser permissions or try Chrome or Edge on localhost.

The browser downloads the MediaPipe library and model from jsDelivr, so an internet connection is required. Camera access requires localhost or HTTPS. The camera preview shows the frames analyzed by the faster pose model so that the overlay remains aligned; on slower devices this can make the preview less fluid. Video is processed in the browser and is not sent to the Flask server. The app does not save workout history.

## How it works and limitations

The tracker chooses the more visible side and applies a smoothed angle and two thresholds to count repetitions. This is a simple heuristic, not automatic exercise recognition or a validated assessment of correct form. The user selects the exercise; camera angle, occlusion, body proportions and lighting can affect counts. Cues are general and cannot detect every form error. This is an educational prototype, not medical advice or a substitute for a qualified trainer; stop if you feel pain.

## Project background

This builds on the existing `Ai_Personal_Trainer` repository and its joint-angle exercise modules, adapting the same basic calculations for in-browser analysis and adding a new interface, rep counter, voice cues, and visibility guidance. The earlier Python exercise modules are retained as reference; they are not used by the browser coach. The original README referenced [siddarthpatil/Ai_Personal_Trainer](https://github.com/siddarthpatil/Ai_Personal_Trainer) and stated MIT licensing, but no upstream license file was available when checked; verify rights before redistribution. MediaPipe is provided separately by Google under its own license.
