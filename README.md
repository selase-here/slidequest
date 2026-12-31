# SlideQuest

Study a lesson, explain it in your own words and take on three opponents and a dragon. Use a prepared course or turn your own slides and class notes into a quest. Everything runs in the browser, including the image readers.

**[Play SlideQuest](https://selase-here.github.io/slidequest/)** · [Offline app file](./index.html) · [Course guide](docs/COURSES.md) · [Notebook](#use-your-class-notes) · [AI tutor](#optional-ai-tutor) · [Build and test](#build-and-test) · [Publish on GitHub](docs/PUBLISHING.md)

The first load is about 34 MB. No account is required. The optional AI tutor stays off until you choose to download it.

![The SlideQuest library, eight subjects and a floating academy at dusk](docs/library.png)

## Play offline

1. Extract the repository ZIP and open `index.html` in a recent browser, or save the raw HTML file directly. GitHub’s source viewer displays code. Open the saved file to play.
2. Pick **Try a quest** to start with operating systems. To study your own material, choose **Upload slides** or **Notebook**.
3. Read the explanations, follow a worked example and check the words used in the game. **Try from memory** hides the material while you explain an idea. It compares keywords and lets you judge whether your answer has the same meaning.
4. Mark all sections as read to unlock the first battle. Use **Review** after an answer to see the explanation and lesson. Each first victory opens the next encounter.

No sign-in, API key or server is required. The single HTML file includes local fonts, artwork, a PDF reader and the recognition models. For the best results use a recent desktop version of Chrome or Edge. On phones, support for opening local HTML files, cameras, offline storage and WebAssembly varies by browser.

[See a lesson](docs/lesson.png) · [Quest map](docs/map.png) · [Mobile battle](docs/mobile-battle.png)

## Optional AI tutor

**AI Tutor starts off.** Lessons, battles, uploads and the handwriting reader work without it. You do not need a paid account or an API key.

1. Select **AI Tutor** in the top bar to check the browser, graphics support and available storage. Opening the panel does not download anything.
2. On a compatible device, choose **Download & turn on** when you are ready to use about **986 MB** of data. If the connection is slow, choose **Pause download** or close the panel. Open it again and choose **Resume download**.
3. Open a lesson, uploaded deck or reviewed notebook. Select **Ask AI Tutor** to ask a question, simplify the explanation, practise a quiz, reveal a flashcard answer or get a revision plan. After a battle answer, open **Ask AI Tutor → Explain my answer** to review it. AI practice does not change XP or hearts.
4. Expand **study excerpts** below a reply to compare it with the text the app supplied. The tutor can make mistakes. Verify numbers, formulas and medical material. Use it as a study aid only.
5. Close the tutor to end the conversation. Under **Settings**, choose **Turn off** to keep the downloaded files, or **Remove download** to reclaim storage. Neither removes your study progress.

[Setup screen](docs/tutor-setup.png) · [Chat on a phone](docs/tutor-chat-phone.png) · [Device requirements and troubleshooting](docs/TUTOR.md)

## Use your class notes

**Notebook → Try a sample** reads a synthetic handwritten page about Round Robin scheduling. The whole example fits on one page.

![Offline notebook review with the handwritten example beside its editable transcription](docs/handwriting.png)

- **Camera** requests a photo using the device’s file picker. **Photo** opens a saved picture. **Write** opens a pen pad for a finger, mouse or stylus. You can also type directly.
- Keep the writing upright, well lit and in one column. Use **Zoom** or **Rotate** to check the page. The reader flags lines with lower recognition scores. Check every line, especially numbers, accents and formulas. A clear-looking transcription can still contain mistakes.
- Use **Add page** for another page. Confirm each photo after checking the text, then choose **Save & study**. Only the reviewed text supplies practice questions. Very short notes can be saved for reading. Add more distinct facts to unlock a full quest.
- Use **Edit notes** to make corrections. The app asks you to read changed pages again and keeps your previously earned XP. **Save text copy** downloads the current transcription as a text file with `---` between pages. Keep your own copies of the photos.
- In a lesson, choose **Explain it my way** and write new notes or link a saved notebook. Your teacher’s words stay in order, with study prompts below each line. Matching terms can bring in definitions labelled **From the standard lesson**. The **Standard lesson** button takes you back. **Practise these notes** opens the separate notebook quest, leaving the original course questions intact.

The guide uses local rules. It recognises patterns such as definitions, conditions, equations and certain worked examples. For instance, if a note says a task needs 7 seconds and has 4 left after 3 seconds, the guide checks the subtraction. The game can then ask for a new calculation using the same rule. It cannot infer missing steps or interpret every teacher’s handwriting. Type corrections if the scan is incomplete.

[See the notebook](docs/notebook.png) · [See the guided explanation](docs/class-guide.png) · [See linked notes](docs/linked-notes.png)

The last two screenshots use an edited example with 9 seconds of work and 6 seconds remaining. They show how a correction changes the study guide.

## How the battles work

| Encounter | Prepared course challenge | First win |
| --- | --- | ---: |
| Meadow trail · Pip | Recognise a concept or choose an answer | 30 XP |
| Owl tower · Quill | Build the term that matches a definition | 40 XP |
| Crystal bridge · Flint | Apply the rule or follow a calculation | 50 XP |
| Final boss · Vesper | Solve new scenarios and recall terms across lessons | 80 XP |

Each battle starts with three hearts. A correct answer launches your star bolt and removes one enemy hit point. A mistake costs one heart. Read the explanation and complete a different challenge on that topic. Losing all three hearts ends the attempt. Review the difficult lessons from the results screen, then try a rematch.

The four stages use separate sets of prompts. The boss prioritises missed lessons when a suitable fresh question is available. Uploaded material also supports sentence puzzles. A short upload may practise one fact in several ways. Replaying a stage may bring back familiar questions. Best scores can improve on replay, and each stage awards XP once. Every 100 XP increases your player level.

[See a successful star bolt](docs/star-bolt.png) · **Motion** in the battle toolbar turns attacks on or off. The initial setting follows the browser’s reduced-motion preference. Answers and feedback are available immediately.

![Vesper attacks after a missed answer. The correction explains the process state and links back to the lesson.](docs/dragon-fire.png)

## Bring your own slides

| Material | What SlideQuest reads |
| --- | --- |
| PDF | Selectable text and a rendered view of each page. An optional English image reader helps with scans. |
| PPTX, PPTM, PPSX | PowerPoint text and supported raster pictures in slide order. Macros are ignored. |
| TXT, Markdown or pasted text | Separate sections with `---` on its own line. |
| PNG, JPEG or WebP | Use Upload for printed English and Notebook for handwritten pages. |

Slides have limits of 60 MB per file, 350 pages, 50,000 characters per page and one million characters overall. Large presentations can reach the decompression limit. Notebook photos have a separate 25 MB limit per image. The handwriting reader processes up to 120 detected lines per image. Split long pages and use a supported image format if necessary.

Review extracted text before creating a quest. Charts, columns, equations, diagrams and decorative fonts may lose detail. For exact PowerPoint layout, export a PDF. The rule-based question generator looks for definitions, formulas and complete sentences. It skips many repeated headers and administrative details. Provide several distinct facts to give it enough material.

## Courses and privacy

The library contains **47 quests across eight subjects**, with 119 prepared lessons, 244 regular questions, 119 boss scenarios and 244 vocabulary challenges. QueueLab lets you practise CPU scheduling. Bit Lab shows how eight bits can represent a number or an ASCII character.

Imported files, reviewed notebook photos and text are saved in this browser’s IndexedDB. Preferences, titles and progress use local browser storage. Changing profiles, moving the file, clearing site data or using a private window can affect saved work. Keep your originals. A browser with storage disabled can only keep work temporarily. Leaving a battle restarts that encounter. Completed levels stay unlocked unless changed material needs review.

To delete a notebook or uploaded deck and its progress, open the study view and select the trash button. Course notes and their linked notebooks are separate. The public project excludes original lectures and player data. Keep personal copies of the app outside the public repository.

## Build and test

Use Node.js 22.13 or newer with npm. The checked-in HTML lets players skip installation.

```sh
npm ci
npm test
npm run build
npm run test:browser
```

The browser tests use local Google Chrome by default. Set `CHROME_PATH` to a compatible Chromium executable if needed. The tests run the built file in isolated offline profiles. They exercise imported material, handwritten notes, multi-page edits, saved progress, all five attacks, motion settings, the labs, narrow screens and full playthroughs. To run just the notebook and motion checks, use `npm run test:notebook`.

Run `npm run test:tutor` to exercise opt-in, download controls, cache isolation, device checks and chat interactions offline. The test uses simulated replies and never downloads Qwen weights. It does not evaluate model accuracy.

For a static deployment, serve `index.html` as the entry point. All core assets and the tutor engine are embedded. The optional Qwen model downloads separately. See [publishing instructions](docs/PUBLISHING.md). Keep personal editions and original lectures outside the repository.

| Project files | Responsibility |
| --- | --- |
| [content](content/) | Lessons, glossary entries, worked examples and questions |
| [engine.js](src/engine.js) | Question selection, follow-ups, scoring and progression |
| [imports.js](src/imports.js) | Slide parsing, PDF rendering and printed text recognition |
| [notebook.js](src/notebook.js) and [ink.js](src/ink.js) | Photo review, scanning, drawing and notebook editing |
| [teaching.js](src/teaching.js) and [examples.js](src/examples.js) | Source-linked guidance and calculation checks |
| [tutor.js](src/tutor.js) and [tutor-study.js](src/tutor-study.js) | Optional settings, chat, study excerpts and revision prompts |
| [tutor-storage.js](src/tutor-storage.js) and [tutor-worker.js](src/tutor-worker.js) | Model download, verification and on-device generation |
| [main.js](src/main.js) and [arena.js](src/arena.js) | Study, navigation, labs and battles |
| [store.js](src/store.js) | Browser storage and session fallback |
| [bundle.mjs](tools/bundle.mjs) and [ink.mjs](tools/ink.mjs) | Offline packaging and model verification |
| [tests](tests/) | Content, gameplay, notebook and browser checks |

See the [course guide](docs/COURSES.md), [artwork notes](docs/ART.md), [offline reader credits](docs/READERS.md) and [third-party notices](THIRD_PARTY_NOTICES.txt).
