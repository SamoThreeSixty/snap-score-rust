# Offline score queue

Status: implemented
Last updated: 2026-12-03

## Problem

Players submit scores right after playing, inside arcades and bars, where signal is often weak or
missing. Before this change, a submission without a connection failed and the player had to start
over: pick the machine again, retype the score and take another photo. That photo is often impossible
to retake once the machine has been reset for the next player.

## Goal

A score submitted without a connection is saved on the device and sent automatically once the
connection returns. It must never be stored twice, even when a retry follows an upload that actually
reached the server.

This builds on [offline-pwa.md](offline-pwa.md), which lets the Scores page open without signal, and
[photo-compression.md](photo-compression.md), which keeps queued photos small.

## Behaviour

### Submitting

| Situation                                                    | What happens                                                                                                                                         |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Online                                                       | Submitted straight away, as before.                                                                                                                  |
| Browser reports offline (`navigator.onLine` is false)        | Saved to the queue without trying the network.                                                                                                       |
| Online, but the upload fails on the network                  | Saved to the queue (via Inertia's `onNetworkError`).                                                                                                 |
| Any of the above, but the form is incomplete                 | The form shows errors from checks run on the device: a machine is selected, the score is a whole number from 0 to 999,999,999, and there's a photo. |
| Saved to the queue                                           | The form clears and the player sees: "No signal, so your score is saved on this device. It will upload automatically once you're back online."      |

### Sending

The queue is sent oldest first:

- when the app loads,
- after every page visit,
- when the browser fires its `online` event,
- every 30 seconds while anything is waiting (`navigator.onLine` stays true on a weak connection), and
- when the player taps **Send now**.

Each attempt stops at the first score that can't reach the server, and later scores wait for the next
attempt.

| Server response                                         | Result                                                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Redirect (success)                                      | Removed from the queue. On the Scores page, the leaderboard and status message reload.                      |
| `422` validation error                                  | Kept, marked with the server's message (e.g. "The selected machine is invalid.").                            |
| `404` (the machine isn't at the active location)        | Kept, marked: "Galaga DX isn't at your current location. Switch back to King Street Arcade to send it."     |
| `403` (email not verified)                              | Kept, marked: "Verify your email address to send this score."                                                |
| No response, `401` (signed out), `419` (CSRF), `5xx`    | Kept unchanged, and tried again on the next attempt.                                                         |

Marked scores aren't retried automatically. The player can **Retry** (after switching location, say) or
**Discard**, which asks for confirmation.

### Where it shows

- **Scores page:** a "Waiting to upload" section lists each queued score with its photo, machine, score,
  the time it was saved and its status, plus a **Send now** button.
- **Other signed-in pages:** "N scores are waiting to upload. View on the Scores page." links to the
  Scores page.

### More than one player on a device

Each queued score records who submitted it. It's sent only while that player is signed in, and it's
listed only to them. Logging out doesn't delete the queue, so a player who signs out before their
scores upload doesn't lose them.

## Design

### Client

| File                                  | Role                                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `resources/js/scoreQueue.ts`          | The queue: IndexedDB storage, sending, and the `useScoreQueue()` hook. `setUpScoreQueue()` runs in `app.tsx`. |
| `resources/js/pages/Scores/Index.tsx` | Queues a submission when offline or on a network error. Lists queued scores (`QueuedScores`).                 |
| `resources/js/layouts/AppLayout.tsx`  | `QueuedScoresNotice` on other pages.                                                                          |

Queued scores live in the IndexedDB database `snap-score`, object store `score-queue`, keyed by `id`.
Each record holds the score, machine ID and name, location name, username, the photo as a `Blob`, and
the time it was queued. IndexedDB is used because it can store the photo itself; `localStorage` only
holds strings. Records survive reloads, closing the app and new deploys. The service worker's cache
clean-up doesn't touch them.

Queued scores are sent with `fetch` rather than Inertia, so sending in the background never navigates
the page:

- The body is `multipart/form-data` with the same fields as the form, plus `client_uuid`.
- `Accept: application/json` makes the server answer validation failures with a `422` and JSON errors
  instead of redirecting.
- `redirect: 'manual'` means a successful submission's redirect isn't followed, and it shows as an
  `opaqueredirect` response.
- The CSRF token is read from the `XSRF-TOKEN` cookie on every attempt and sent as `X-XSRF-TOKEN`. The
  cookie is always current; the token in a saved HTML page could be stale.

A single in-memory promise makes sure only one send runs at a time per tab. Two open tabs could send
the same score at once; the server's duplicate check covers that.

### Server

| Change                                                                     | Why                                                                                                                                                         |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scores.client_uuid`: nullable UUID, unique on `(user_id, client_uuid)`    | Identifies a queued submission. It's scoped to the user, so one player can't block another's UUID. Online submissions leave it `NULL`.                      |
| `SubmitScore.client_uuid: Option<Uuid>`                                     | Optional. The type rejects anything that isn't a UUID.                                                                                                     |
| `scores::store` checks `Score::submitted_by(user, uuid)` first              | When the upload already landed but its response was lost, the retry is answered with the usual success redirect and nothing new is stored.                  |
| That check runs before the active-location check                            | A retry still succeeds after the player has moved on to another location.                                                                                   |
| `actions::scores::submit` stores `client_uuid`                              |                                                                                                                                                              |

Migration: `database/migrations/2026_12_03_002649_add_client_uuid_to_scores_table.rs`.

The score's `created_at` is when the server received it, not when it was played. For a score that
waited in the queue, the leaderboard's "Submitted" time is the upload time.

## Known limitations

- **No background sending.** Queued scores only send while the app is open. The Background Sync API
  could send them from the service worker with the app closed, but Safari doesn't support it.
- **Slow uploads:** an online submission on a very slow connection waits for the upload rather than
  falling back to the queue. It only queues once the request fails outright.
- **Location changes:** the server checks the machine against the player's *current* active location
  when the score is sent. A score queued at one venue and sent after switching to another is marked
  with an error until the player switches back.
- **Storage eviction:** browsers may clear IndexedDB on a device that's very low on storage, and Safari
  may clear it for a site that isn't used for several weeks.
- **Private windows** lose the queue when the window closes.

## Testing

**Automated** (`cargo test --test scores`):

- `a_retried_queued_submission_is_stored_once`: the same `client_uuid` twice, the second time from
  another location, stores one score and one photo, and both requests redirect successfully.
- `players_can_reuse_each_others_client_uuids`: the uniqueness is per player.
- `a_client_uuid_must_be_a_uuid`.

**Manual** (checked against a production build):

1. Open `/scores` online, then stop the server.
2. Submit an empty form, and check that the errors from the device's own checks show.
3. Submit a score with a photo. Check the "saved on this device" message and the queued entry with
   its thumbnail.
4. Reload while still offline, and check that the queued score is still listed.
5. Start the server and load any page. Check that the score uploads without any clicks, the leaderboard
   shows it, and the stored row has the browser's `client_uuid`.
6. Put records with a machine that doesn't exist and a machine at another location into IndexedDB,
   then reload. Check the `422` and `404` messages. Then check that Discard removes them.
