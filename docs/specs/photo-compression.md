# Proof photo compression

Status: implemented
Last updated: 2026-12-03

## Problem

Every score needs a proof photo. Phone cameras produce 3–5 MB files (and up to 10 MB or more on
newer phones), which is a lot to upload over the weak signal in arcades and bars. Large uploads take
a long time, often time out, and can hit the server's 5 MB limit (`max_kilobytes(5120)` on
`SubmitScore`).

## Behaviour

When a player picks a proof photo on the Scores page, the browser shrinks it before upload:

- The longest side is scaled down to **1600px**, which keeps score digits clearly readable. Smaller
  images are never scaled up.
- The photo is re-encoded as **WebP** at quality 0.82. Browsers that can't encode WebP (older Safari)
  get **JPEG** instead.
- Rotation from the camera's EXIF data is applied, so photos stay the right way up.
- The file keeps its name with the new extension, e.g. `IMG_1234.jpg` becomes `IMG_1234.webp`.
- While the photo is being shrunk, the submit button reads "Preparing…" and is disabled. This usually
  takes well under a second.
- The preview caption shows the size that will be uploaded, e.g. "Proof preview · 310 KB".

The original file is uploaded unchanged when:

- the browser can't decode it (HEIC outside Safari, for example),
- it's a GIF (re-encoding would drop animation), or
- the shrunk version isn't smaller (an already-small screenshot, say).

The server's validation (`image`, `max_kilobytes(5120)`) is unchanged and still has the final word.
WebP is already in the `image` rule's accepted types.

## Design

| File                                  | Role                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `resources/js/images.ts`              | `compressImage(file)` decodes with `createImageBitmap`, draws onto a canvas at the target size and encodes with `canvas.toBlob`. `formatBytes` formats sizes for the caption. |
| `resources/js/pages/Scores/Index.tsx` | Compresses on file selection, not on submit, so the preview shows exactly what will be uploaded and submitting doesn't wait on it. If the player picks a second photo while the first is still being shrunk, the first result is discarded. |

`canvas.toBlob` quietly falls back to PNG when it can't encode the requested type, so the code checks
the returned blob's type rather than trusting the request.

Compression runs on the main thread. That's fine for one photo at a time. If it ever causes jank on
low-end phones, move it to a worker with `OffscreenCanvas`.

## Results

These were measured in the browser against the local app:

| Input                                                      | Uploaded                          |
| ---------------------------------------------------------- | --------------------------------- |
| 4032×3024 JPEG, 10.9 MB (random noise, the worst case)     | 1600×1200 WebP, 662 KB            |

The server accepted the WebP and stored it as `image/webp`. Real photos compress much better than
noise; expect roughly 150–400 KB.

## Testing

There's no browser test runner, so this was checked by hand:

1. Open `/scores`, pick a large phone photo and check that the caption shows a size in KB.
2. Submit, and confirm the stored media row has `mime_type = image/webp` (or `image/jpeg` on older
   Safari) and the file is at most 1600px on its longest side.
3. Pick a tiny PNG and confirm it uploads unchanged, with the same size and type.

The server-side behaviour (validation, storage) is covered by the existing `tests/scores.rs` feature
tests, which don't depend on the client.
