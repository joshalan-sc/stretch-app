# Move

Move is a static, offline-capable stretching and activity app. It uses plain HTML, CSS and JavaScript. Theme and chime preferences stay in your browser.

The stretch library filters by **Type**, including body areas and **Strength**. Each library card has an optional timer that defaults to 30 seconds. Edit `library.js` to update the groups and library-only movements. Use **Options** to switch between Navy, Plum, and Slate in either light or dark mode.

Movement references include the [NHS flexibility guide](https://www.nhs.uk/live-well/exercise/flexibility-exercises/), [Mayo Clinic’s basic stretch guide](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848), [AAOS foot and ankle conditioning](https://orthoinfo.aaos.org/bodypart/foot-ankle/foot-and-ankle-conditioning-program/), and the [Yoga Journal A–Z pose library](https://www.yogajournal.com/pose-finder/pose-finder/).

The plank and bridge variations draw on [Mayo Clinic’s core-strength exercise guide](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851).

## Exercise and activity

- **Home** shows today's activity against the daily goal, your latest body weight, and your step total. Tap **Current weight** or **Steps** to manage these records. Use **Settings** to adjust the 30-minute activity goal or turn it off.
- **Exercises** filters the library by equipment and body area. Log sets with matching reps and weight together, or log each set separately when the reps or weight change. For holds and carries, log time in seconds. Some cards offer a swap for the current session.
- **Custom routines** mixes stretches and exercises in a saved order. Open each step to use its timer or enter its reps. For paired holds you can select both sides, or just one. Log each step or skip ahead.
- **Stretch** and **Strength** show their saved routines and link to their libraries and routine editors. Open a built-in stretch preset and choose **Edit routine** to change its name, movement order, or hold durations.
- **Activities** accepts any activity name, an optional duration, distance and note, plus a local date and time. The stopwatch supports pause, resume, reset and recovery when reopened. Previously logged names are suggested. Edit or delete general activity entries from History or Activities. Progress includes daily, weekly and monthly duration plus frequency and duration by activity name. **History** shows recorded activities and links to the body weight table.
- **Body weight** has one active weigh-in per date. Existing or imported duplicates remain in History for review. Edit one to move it to another date or choose which entry is active.
- **Settings → Backup** exports a JSON file with logs, routines, exercise definitions, setup notes, daily steps, profile, preferences and activity goal. Import keeps local values when IDs or step dates match and retains conflicting weigh-ins for review. You can explicitly restore the profile and preferences.
- With **Chime** on, holds sound at three, two, and one seconds and finish with a tone twice as long.

## Local preview

1. Open a terminal in the Stretch App folder.
2. With Python available, run `python -m http.server 8765 --bind 127.0.0.1`.
3. Open [http://127.0.0.1:8765](http://127.0.0.1:8765). This preview origin has its own local storage and cache. Leave the page open until its service worker finishes installing. Reload once before checking offline or close and reopen the page.

Edit `routines.js` to change the move definitions, order, and timing. A paired move expands to two holds, with a five-second switch. Each preset includes every changeover in its total. Run `node --test tests.mjs` to check the totals and timer. Increment the cache version in `sw.js` whenever you change a bundled file. The worker prepares new files in a separate cache. Settings shows the version, checks for updates and can apply a waiting update when the current session is saved and only one Move window is open. Alternatively, close all Move windows and reopen; the old cache is removed on activation. No personal data is stored in the application cache.

## GitHub Pages and Android install

1. After you approve publishing, put the project files at the root of a GitHub repository. Under **Settings → Pages**, choose **Deploy from a branch**, select the branch and **/ (root)**, then save. Use the resulting HTTPS project URL. [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. Open that URL in Chrome on Android. Tap **More (⋮) → Add to home screen → Install** and confirm. The menu may offer **Install app** directly. [Chrome Help for Android web apps](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid)
3. Launch from the home screen. After the first online load, close the app, switch on airplane mode, and reopen it. Start a routine, lock the phone or switch apps, and check that it returns paused. Check that the screen stays on during an active session and the optional chime plays during the final seconds of a hold.


## Version 15.2

- The service worker verifies the exact contents of all 16 application files before accepting a new release. An incomplete upload cannot replace the last verified offline cache. If startup fails, the page offers an update check while keeping local records intact.

- Saved routines end with a completion screen showing elapsed session time and the sets, repetitions, holds and weights actually logged. Skipped movements are counted separately.

- Choose English, French or device language in Settings. Built-in movement IDs and user-entered names remain stable.
- First use offers optional personalisation. Existing preferences and records are retained.
- The exercise library includes additional resistance bands, barbells, kettlebells, pull-up bars, cable and gym machines. Exercises without drawings have written cues. Create, edit or archive your own movements, and add persistent setup notes to cards. Archived movements remain usable through saved routines and history.
- Routine files contain a routine's structure, planned sets or holds, and only the required custom exercise definitions. Import creates new local IDs for the routine and its custom definitions. Sharing a preset creates an editable step-by-step stretch routine with its hold durations. Full backups are separate and contain personal information.
- Release procedure. Update the displayed version in index.html, the version translation in i18n.js and releaseVersion in sw.js together. Add every new runtime file to releaseHashes in sw.js. Run `node release-check.mjs --write` after completing all app changes, then `node release-check.mjs` and `node --test tests.mjs`. Preview the version on a fresh browser origin. After deployment approval, upload all 16 runtime files, sw.js and .nojekyll together in a single commit. Wait for the Pages action to succeed, close every open copy of Move, and reopen it. Verify the version in Settings. Keep browser site data intact during updates.

## Installation en français

Ouvrez Move dans Chrome sur Android. Dans le menu, choisissez Installer l’application ou Ajouter à l’écran d’accueil, puis confirmez. Sur iPhone, utilisez Safari, le menu Partager et Sur l’écran d’accueil. Une fois la première ouverture en ligne terminée, l’application peut fonctionner hors connexion. Exportez régulièrement une sauvegarde dans les paramètres. Effacer les données du navigateur efface aussi les données personnelles de Move.
