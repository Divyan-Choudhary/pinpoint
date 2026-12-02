# Pinpoint

Pinpoint records audio in the browser and keeps the audio, transcripts and calendar in that browser profile. Saved recordings get a title from their summary, transcript or notes. A name entered by the user takes precedence.

## Publish the website

For Hostinger, extract the supplied `Pinpoint-Hostinger.zip` directly into the HTTPS site's `public_html` directory. The root must contain `index.html`, `.htaccess`, `_expo`, `assets` and `device-ai`. Back up an existing site before replacing files.

For a host that builds from source, use this directory as the project root, install with `npm ci`, build with `npm run build`, and publish `dist` at the root of the domain. The build needs Node and npm, Python 3.9 or later, curl, and internet access for the pinned model files. Node 26 was used for the release build. The static site only needs HTTPS file hosting. Each route includes a directory index for direct visits and refreshes.

To reproduce the upload archive, run `npm run release:web`. It creates and verifies `../outputs/Pinpoint-Hostinger.zip`. For a local preview of the static build, run `PINPOINT_PORT=8082 npm run preview` and open `http://localhost:8082`.

## First visit

Allow microphone access when recording. Enable speech once to transcribe saved audio. The speech download is about 91 MB. The optional recording assistant is about 109 MB. Both run in the visitor's browser. Titles, task lists and calendar lookups require no separate model. Clearing site data removes saved recordings.

## Phone troubleshooting

Open the public `https://` address on the phone. A phone's `localhost` means the phone itself, not the Mac running the preview. An `http://192.168...` LAN address is also not a secure origin for encrypted storage or browser AI. Use Safari or Chrome with microphone permission enabled. Upload the static files directly at the domain root, not inside a nested `pinpointTS` folder. Settings includes a Phone check panel showing secure origin, microphone, recorder, AI worker, encrypted storage and supported audio format status. Close other tabs if the phone reports that the model ran out of memory. If you are using Expo Go or a native build, use the exported website for playback, transcription and assistant features; the current native shell is capture-only.

## Checks

Run `npm test`, `npm run typecheck`, and `npm run lint`. On the live domain, record and save a short clip, wait for its transcript and title, reload the recording link, then try a question whose answer appears in the recording.
