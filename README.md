# Stretch App

Stretch App is a static, offline-capable stretching timer with three presets. It uses plain HTML, CSS and JavaScript. Theme and chime preferences stay in your browser.

The stretch library filters by **Type**, including body areas and **Strength**. Each library card has an optional timer that defaults to 30 seconds. Edit `library.js` to update the groups and library-only movements. Use **Options** to switch between Navy, Plum, and Slate in either light or dark mode.

Movement references include the [NHS flexibility guide](https://www.nhs.uk/live-well/exercise/flexibility-exercises/), [Mayo Clinic’s basic stretch guide](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848), [AAOS foot and ankle conditioning](https://orthoinfo.aaos.org/bodypart/foot-ankle/foot-and-ankle-conditioning-program/), and the [Yoga Journal A–Z pose library](https://www.yogajournal.com/pose-finder/pose-finder/).

The plank and bridge variations draw on [Mayo Clinic’s core-strength exercise guide](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851).

## Local preview

1. Open a terminal in the Stretch App folder.
2. With Python available, run `python -m http.server 8000 --bind 127.0.0.1`.
3. Open [http://localhost:8000](http://localhost:8000). Leave the page open until its service worker finishes installing. Reload once before checking offline or close and reopen the page.

Edit `routines.js` to change the move definitions, order, and timing. A paired move expands to two holds, with a five-second switch. Each preset includes every changeover in its total. Run `node --test tests.mjs` to check the totals and timer. Increment the cache version in `sw.js` whenever you change a bundled file. A new worker waits until all windows using the previous version close.

## GitHub Pages and Android install

1. After you approve publishing, put the project files at the root of a GitHub repository. Under **Settings → Pages**, choose **Deploy from a branch**, select the branch and **/ (root)**, then save. Use the resulting HTTPS project URL. [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. Open that URL in Chrome on Android. Tap **More (⋮) → Add to home screen → Install** and confirm. The menu may offer **Install app** directly. [Chrome Help for Android web apps](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid)
3. Launch from the home screen. After the first online load, close the app, switch on airplane mode, and reopen it. Start a routine, lock the phone or switch apps, and check that it returns paused. Check that the screen stays on during an active session and the optional chime plays at a phase change.
