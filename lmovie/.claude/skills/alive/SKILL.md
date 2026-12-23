---
name: alive
description: Turn a photo into an AI illustration and animate the illustrated characters, or create a clip of fictional characters from a description, using the local LMOVIE app and ComfyUI. Use for /alive and requests to animate a picture or bring characters to life.
---

Run from the LMOVIE folder. On Windows use `.venv\Scripts\python.exe` (run `start.bat` once first if it is missing).

1. `python lmovie.py check` - ComfyUI must be open. If models are missing, tell the user their size and that they download from the LMOVIE page.
2. Ask only for what is missing: the photo or description, the style, the motion.
3. Photo: `python lmovie.py make --photo "C:\path\photo.jpg" --style 3d --motion wave --camera in --seconds 3`
   Fiction: `python lmovie.py make --text "a fictional lighthouse keeper..." --style cinema --motion-text "slowly turns to the window"`
   Add `--image-only` to approve the illustration first. Run `make --help` for all options.
4. Give the user the full path of the result. Write descriptions in English; reply in the user's language.

People from photos always become clearly illustrated characters, and only the illustration is animated. The realistic `cinema` style is for fictional characters from text. Do not work around this.
A clip can take many minutes on a 6GB GPU. On a memory error use `--seconds 2`, or the draft quality in the LMOVIE page.
