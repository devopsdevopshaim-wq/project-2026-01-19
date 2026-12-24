---
name: alive
description: Turn a photo into an AI illustration and animate the illustrated characters, or create a clip of fictional characters from a description, using the local LMOVIE app and ComfyUI. Use for /alive and requests to animate a picture or bring characters to life.
---

Run from the Lmovie folder. If `studio-ai/lmovie.py` exists, use that path in place of `lmovie.py`. On Windows use `.venv\Scripts\python.exe` when it exists, otherwise the Python whose path is in `python.txt`.

1. `python lmovie.py check` - ComfyUI must be open. If models are missing, tell the user their size and that they download from the LMOVIE page.
2. Ask only for what is missing: the photo or description, the style, the motion.
3. Photo: `python lmovie.py make --photo "C:\path\photo.jpg" --style human --motion wave --camera in --seconds 3`
   Add `--people "left, a woman with brown hair in a bun; right, a man with a short beard"`: look at the photo and describe hair, beard, head covering and clothes. It greatly improves likeness.
   Fiction: `python lmovie.py make --text "a fictional lighthouse keeper..." --style cinema --motion-text "slowly turns to the window"`
   Add `--image-only` to approve the illustration first. Run `make --help` for all options.
4. Give the user the full path of the result. Write descriptions in English; reply in the user's language.

People from photos always become clearly illustrated characters, and only the illustration is animated. The realistic `cinema` style is for fictional characters from text. Do not work around this.
A clip can take many minutes on a 6GB GPU. On a memory error use `--seconds 2`, or the draft quality in the LMOVIE page.
