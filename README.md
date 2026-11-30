# BEATPAD — Electronic Loop Station

BEATPAD is a small browser based music playground. Build a beat by selecting loops on the 4 × 4 pad grid, then play them together. All sounds are synthesized in the browser with the Web Audio API; no audio files, account, backend, or dependencies are required.

## Run it

Open `index.html` in a modern browser. If your browser restricts audio for local files, serve this folder from localhost (for example, with the editor's Live Server extension). Pressing a pad or Play initializes audio after a user gesture. Chrome, Firefox, and Safari have Web Audio support.

## Use the launchpad

- Tap a pad to turn its loop on or off. When stopped, an enabled pad plays a short preview.
- Press **Play** to run the active loops together; **Stop** ends playback.
- Change tempo from 70 to 160 BPM or adjust the master volume while playing.
- **Clear all pads** stops playback and resets the pad selection.

Each instrument has a distinct synthesized voice and a 16-step pattern. The patterns repeat evenly; for example, kick plays on steps 1 and 9 while hi-hat plays on every other step.

## How the code is organized

- `index.html` contains the interface and controls.
- `style.css` contains the soft rainbow theme, pad states, and responsive layout.
- `script.js` defines the instruments and patterns, creates the pads, synthesizes sounds, and runs the scheduler.

The scheduler checks every 25 ms and queues notes 100 ms ahead on the AudioContext clock. This lookahead approach keeps the rhythm steady while JavaScript is busy. Changing BPM changes the duration of future steps without resetting the active arrangement. All voices pass through one master gain control.

## Discrete Mathematics in the project

- **Sets:** `activePads` is a JavaScript `Set` of active pad identifiers. A pad can occur only once, and adding or removing it updates the current arrangement.
- **Relations:** each instrument object connects an identifier and name to its sound kind, color, and set of rhythmic step positions.
- **Functions:** `createPads`, `togglePad`, `playPadSound`, `scheduleStep`, and `updateActiveCount` each handle a clear operation.
- **Boolean logic:** `isPlaying` and each pad's active/inactive state determine whether notes are scheduled and how the interface is displayed.

## Manual checks

Select a few pads and confirm their pastel colors and the active count update. Play, adjust the tempo and volume, toggle a pad while playing, then stop. Clear all pads and confirm playback ends and every pad returns to gray. Resize the browser to check the mobile layout and use keyboard Tab/Enter to operate the pads and controls.
