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

Timed presets start with five seconds to prepare. The preview includes that time, and History records time spent holding. In saved and freestyle workouts, start the timer on a timed card to begin its preparation period. Repetition-based cards stay ready for manual logging.

## GitHub Pages and Android install

1. After you approve publishing, put the project files at the root of a GitHub repository. Under **Settings → Pages**, choose **Deploy from a branch**, select the branch and **/ (root)**, then save. Use the resulting HTTPS project URL. [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. Open that URL in Chrome on Android. Tap **More (⋮) → Add to home screen → Install** and confirm. The menu may offer **Install app** directly. [Chrome Help for Android web apps](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid)
3. Launch from the home screen. After the first online load, close the app, switch on airplane mode, and reopen it. Start a routine, lock the phone or switch apps, and check that it returns paused. Check that the screen stays on during an active session and the optional chime plays during the final seconds of a hold.


## Version 17.3

- QA-001, QA-002, QA-005: local workout recovery, pending-set confirmation, previous exercise and partial saves.
- QA-004: edit exercise results in History and remove incorrect exercise records or grouped workouts.
- QA-003, QA-006, QA-007, QA-009, QA-018: consolidated routine lists, clearer previews, stable edit identity, recoverable editor drafts and preparation-aware preset filtering.
- QA-008, QA-010 to QA-017, QA-019: Soft secondary screens, search aliases, explicit unilateral logging and selectable activity periods and exercise metrics.

## Version 17.2

- Settings uses Soft section cards with updates first, separate theme buttons, and accent swatches. About Move is a separate page.

## Version 17.1

- Production artwork now lives in assets/illustrations. Publish that directory with the app and leave illustration-prototypes local. The 98 published images are byte-for-byte copies of the approved artwork.

## Version 17.0

- The production interface follows Design B — Soft, including the sliding navigation, daily movement summary, illustrated routine cards and two-column exercise library.
- The daily suggestion uses a shuffled local cycle of personal and preloaded routines. The suggestion survives a reload, advances on the next local date, and skips unavailable routines. No personal tracking data has been migrated.
- The 98 approved images are loaded from their original paths and verified in the offline release. The combined gallery contains 65 strength, 20 stretch, 7 aerobic, 4 mobility and 2 balance illustrations. Existing drawings remain available as fallbacks for movements outside the approved inventory.
- Strength cards offer inline set editing, prior performance, persistent setup notes and an always-visible 30/60-second rest control. Pressing a rest duration again extends it.
- A manual update check reports whether Move is current, preparing the update, ready to update, or unable to install it.

## Version 16.2

- The routine browser lists personal routines first. Rows show an estimated duration, movement count, category and optional intensity. New preloaded routines use movements already in the library.
- Guided and freestyle workouts can record independently editable sets. Timed exercises prioritise the countdown, and optional rest timers are available while exercising and between rounds.
- Guided routines and stretch presets offer another round before saving. Save groups the actual results under one workout without editing its template.
- Backups retain their existing format version. New entries can include set results, round numbers and stretch-preset hold details. Old entries with a single rep, weight or duration value still work.

## Version 16.1

- Light and dark themes use neutral backgrounds. The accent is selected separately in Settings, including the new Lime option.
- Home has centred branding and date, five continuous command rows, and three compact shortcuts for Movement, Weight and Steps.

## Version 16.0

- Home uses a command menu for starting and creating routines, freestyle sessions, activity logging and progress. Weight and steps stay accessible in the compact dashboard. The hamburger menu opens the library, History, Settings and other tools. Browser Back closes the menu or detail card first and protects active guided workouts.
- The routine browser combines the existing stretching presets, seven new templates and saved or imported routines. The mixed builder accepts all exercise types. Repetition-based estimates use three seconds per planned rep and 15 seconds per set for setup. Timed estimates include preparation and side switches.
- The exercise library adds search, combinable filters, backed-up favourites and easier/harder links where appropriate. Fourteen new guided exercises cover aerobics, balance, mobility, stretching and strength. Four previously written-only exercises now have illustrations. Existing specialist equipment remains available for compatible routines and history.
- Fifteen existing exercises still use written guidance pending a manual illustration review. New illustrations use the existing offline vector-style renderer.

## Version 15.3

- Start a freestyle workout in Strength, add exercises as you go, and edit or remove entries before saving. Completed sessions appear together in History. Each exercise still feeds its own progress graph. Daily activity duration uses the session's elapsed time once.
- Unfinished freestyle sessions are saved in this browser and resume from Strength. Elapsed time continues while the app is closed. Backups include completed sessions and can restore an unfinished draft when the receiving browser has no current draft.
- Create an editable routine when saving a freestyle workout or from its History entry. The draft carries over movements, order, sets, reps, hold length and side choice. Recorded loads remain in History. Freeform rest periods have no recorded targets.
- The app checks for updates at launch, when it returns to view and when it reconnects. Choose **Update now** or **Later**. Settings retains the manual check and install buttons. Finish the current workout or stopwatch before updating. If another Move window is open, close it and retry.
- The shared illustration renderer uses outlined joints, a two-tone outfit and contrasting near and far limbs. The six [illustration samples](illustration-samples.svg) show the same renderer in light and dark. There are 26 illustrated stretch-library movements and 39 illustrated exercise cards. The 19 exercises with written guidance only remain candidates for manual illustration work.

Illustration review queue. Band pull-apart, resistance band curl and chest press, barbell squat, deadlift, bench press and bent-over row, kettlebell goblet squat and deadlift, pull-up, dead hang, seated cable row, cable triceps pushdown, lat pulldown, leg press, seated leg curl, machine chest press, step-up and stability ball hamstring curl.

- The service worker verifies the exact contents of all 16 application files before accepting a new release. An incomplete upload cannot replace the last verified offline cache. If startup fails, the page offers an update check while keeping local records intact.

- Saved routines end with a completion screen showing elapsed session time and the sets, repetitions, holds and weights actually logged. Skipped movements are counted separately.

- Choose English, French or device language in Settings. Built-in movement IDs and user-entered names remain stable.
- First use offers optional personalisation. Existing preferences and records are retained.
- The exercise library includes additional resistance bands, barbells, kettlebells, pull-up bars, cable and gym machines. Exercises without drawings have written cues. Create, edit or archive your own movements, and add persistent setup notes to cards. Archived movements remain usable through saved routines and history.
- Routine files contain a routine's structure, planned sets or holds, and only the required custom exercise definitions. Import creates new local IDs for the routine and its custom definitions. Sharing a preset creates an editable step-by-step stretch routine with its hold durations. Full backups are separate and contain personal information.
- Release procedure. Update the displayed version in index.html, the version translation in i18n.js and releaseVersion in sw.js together. Add every new runtime file to releaseHashes in sw.js. Run `node release-check.mjs --write` after completing all app changes, then `node release-check.mjs` and `node --test tests.mjs`. The tests serve the release under `/stretch-app/` and check its actual bytes, import graph and navigation. In a real browser, verify a fresh install and an update from the previous release, including a deferred update, preserved records and offline reopening. After deployment approval, include every path in releaseHashes plus sw.js and .nojekyll in one commit. Keep the assets/illustrations directory structure so the 98 PNG URLs remain valid. Leave illustration-prototypes and the local test and release scripts out of the upload. Confirm the Pages action succeeds, then check the version in Settings. Keep browser site data intact.

## Installation en français

Ouvrez Move dans Chrome sur Android. Dans le menu, choisissez Installer l’application ou Ajouter à l’écran d’accueil, puis confirmez. Sur iPhone, utilisez Safari, le menu Partager et Sur l’écran d’accueil. Une fois la première ouverture en ligne terminée, l’application peut fonctionner hors connexion. Exportez régulièrement une sauvegarde dans les paramètres. Effacer les données du navigateur efface aussi les données personnelles de Move.
