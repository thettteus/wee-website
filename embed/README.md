# The wee demo

This is the real wee web app, built from its own source, running in a visitor's browser with no server. `shim.js` loads before the app and answers every request the app makes, from recordings kept in `fixtures.json`. Nothing leaves the page and nothing is stored in the visitor's browser.

## Files

| File | What it does |
| --- | --- |
| `draft.mjs` | Asks a running wee server for a draft, as the assistant does, and keeps every line of the answer. |
| `capture.mjs` | Reads a running wee server and writes the recordings, with that draft in them. It only reads. |
| `shim.js` | Takes the place of the server inside the page. |
| `build.sh` | Builds the app with the shim and the recordings into a folder. |
| `walk.mjs` | Walks the finished demo in a browser as a visitor would, and stops on what is wrong. It takes a minute. |
| `wee.patch` | A review and an output that show the file as it reads, a notification list without the reviews you answered, and drafted steps that keep your local model. |
| `wee-ask-once.patch` | "Don't ask again" in a review, and "Ask again" in the settings of the step. Its decision, ADR 0027, is only proposed. |
| `wee-fit-window.patch` | The canvas puts a workflow in the fewest rows with which the window shows it whole. A review keeps its buttons on the screen, also in a short window and on a phone. A run that could not start says why where its dialog opens. |
| `wee-run-bar.patch` | Run activity is one line that says how the run goes, and opens only when a person opens it. A review stands beside the canvas, in the place of the settings of a step, and waits there or on its card. On a low phone there is still room to read the file. A notice is only for what is not on the screen. A step that a cancel stopped reads as cancelled. |

The four patches are what was changed in wee so that the demo shows nothing the app does not have. wee's `main` has had that work since 25 December 2026 (`44a28ff`), parts of it written again, so a checkout of it needs no patch. Delete them once the demo is built from there.

## How to rebuild

```
node embed/draft.mjs <server url> draft.json --save
node embed/capture.mjs <server url> fixtures.json draft.json [ids of runs to leave out ...]
embed/build.sh <wee checkout> fixtures.json public/app
PLAYWRIGHT=<a folder with playwright installed> node embed/walk.mjs public/app <folder for screenshots> three-ways
```

1. **Record.** On a wee server, run each workflow with its default inputs and with each step's own model, or with the model of its run setup. Clear the cache first, because a step answered from the cache cannot be replayed. Where a workflow asks for an approval, record at least one run you approve and one where you ask for changes and then approve. Read what the runs answered: a small model can be wrong, and the demo shows it as it is. Save the workflow before you run it: a run made on an older version is shown in History and is not played.
2. **Draft.** `--save` puts the drafted workflow in the library. The command says which file its run needs. Run it once in the app and approve what it writes.
3. **Capture.** The model server must be running too, so that its models are listed. Read what the command prints: the private paths it replaced, any it still found, and what a visitor can do in each workflow. It ends with an error if a workflow has no run to play. `KEEP_OUT="one,another"` leaves out templates with those words, and stops if a word is left anywhere.
4. **Build.** The checkout needs its dependencies installed. The script writes only in the out dir, and keeps the recordings there too.
5. **Walk.** It takes the workflows from the recordings. The one you name is walked in every way, and must ask for one approval only.

## Talking to the frame

Address: `/app/index.html?open=<workflow id>,<another>`. Each workflow gets a tab, and the first one is on top. Without `open`, the oldest workflow opens. An id that is not in the library is ignored. `guide=1` marks the button to press next.

In a frame, the app wears the other theme than the page around it: `data-theme` on its `<html>`, or the system's. Alone in a tab, it wears the system's.

Messages go through `postMessage` and are accepted only from the same origin.

| Direction | Message | When |
| --- | --- | --- |
| to the frame | `{wee: 'hello'}` | the page listens from now on; the answer is `ready`, if the app is |
| to the frame | `{wee: 'open', id}` | the site wants another workflow |
| to the frame | `{wee: 'press', what, step}` | the guide presses a button of the app: `run` or `read`, which opens the saved file, or what the last step wrote if the run saved none. With `step`, it opens what that one wrote |
| from the frame | `{wee: 'ready'}` | the first step is visible |
| from the frame | `{wee: 'taken'}` | the visitor presses something in the app |
| from the frame | `{wee: 'dialog', open}` | a dialog of the app opens or closes |
| from the frame | `{wee: 'event', what, workflow}` | `what` is `open` (another tab is on top), `run`, `waiting`, `approve`, `request-changes`, `reject` or `finished` |

`waiting` also says which `tool` asks (`terminal` or `filesystem`) and after how many change requests (`round`). `finished` is sent for every run that ends, also one that was rejected or cancelled, with its `state`.

## What is recorded

The workflows and their versions, the runs with every event, the text the models wrote, tokens, durations, approvals, evaluations, datasets, templates, docs and settings. These are the server's own answers. Only private paths are replaced.

## What is simulated

* **Time.** A run that took minutes plays in seconds. The durations on screen are the recorded ones. Dates are moved so that the last recorded run looks a few minutes old.
* **The assistant.** It answers one sentence, the recorded one, with the recorded draft. That draft is not in the library until someone saves it, and then it can run.
* **Your decisions.** Approving plays the recorded rest of the run. Rejecting, cancelling and resuming follow the steps the engine takes, with no model involved.
* **Your notes.** The note field starts with the note that was recorded. If you write another one, you get the recorded answer, with a line that says which note it was recorded for.
* **Saved files.** Nothing is written. If you approve a text whose save was not recorded, its size and fingerprint are worked out from the text. A review always shows the file as new.
* **Approvals.** Each time a run plays, its reviews get new numbers, so what you typed in one run does not come back in the next. One that answers later runs too lasts until the page is reloaded.
* **Changes.** Edits, saves and settings last until the page is reloaded.

Whatever has no recording is refused with a short message that says so: other inputs, another model, an edited workflow, another sentence for the assistant, and keys.

## What the build changes in the app

Nothing in what it does or how it looks. What the demo needed to look right was changed in wee itself, in the patches above. The build adds only what a page around the app needs, and never touches the checkout:

* The app starts after the shim has loaded the recordings. If the lines this replaces are not in the source exactly once, the build stops and names them.
* The button that the guide talks about gets a ring, and the buttons of a review a little more room for it.
* The panel under the canvas does not scroll until it is enlarged, and a list that reaches its end lets the page go on.

## Known limits

* Only recorded paths play. A second request for changes works only if one was recorded.
* The frame must have a size when it loads. Do not load it hidden.
* The wheel moves the page, also over the canvas. It stays in the app only over a list that still has a way to go. A pinch, or the wheel with Command or Control, zooms. On a touch screen, a finger that starts on the canvas moves the canvas, so on phones the site takes the finger away from the frame until there is something to read in it.
* A workflow that someone changed by hand has no recorded run, and the Run dialog says so.
* On a phone the frame is a view of the app. What floats over the canvas stays out, because no finger can use it there. A camera shows the whole workflow, goes to the steps at work and comes back at the end. A review takes the whole frame, and its buttons answer the finger. In a tab of its own the app is whole.
* A page served over plain http, other than on your own machine, cannot work out the fingerprint of a save that was not recorded.
