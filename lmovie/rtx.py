"""Finishes a clip with NVIDIA RTX Video: sharper, larger, and smoother when the clip has few frames per second.

pro.py runs this file with the Python of WanGP, which has PyTorch with CUDA. The nvidia-vfx package sits in its own
folder (PYTHONPATH), so the WanGP installation is not changed.
Usage: python rtx.py FFMPEG INPUT OUTPUT MIN_WIDTH MIN_HEIGHT
"""
import re
import subprocess
import sys


def probe(exe, path):
    text = subprocess.run([exe, "-hide_banner", "-i", path], capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    line = next(row for row in text.splitlines() if "Video:" in row)
    width, height = re.search(r"[ ,](\d{2,5})x(\d{2,5})[ ,]", line).groups()
    return int(width), int(height), float(re.search(r"([\d.]+) fps", line)[1])


def frames(exe, path, width, height):
    reader = subprocess.Popen([exe, "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    while len(data := reader.stdout.read(width * height * 3)) == width * height * 3:
        yield data
    if reader.wait():
        raise RuntimeError("ffmpeg could not read the clip")


def steady():
    """The fast video model drifts to stronger colours. Pulls every frame back to the colours of the first one, the illustration.
    Only the pixels that changed least are measured, and the correction moves slowly, so it does not flicker."""
    first, mean, gain = None, 0, 1

    def fix(frame):
        nonlocal first, mean, gain
        small = frame[:, ::8, ::8].flatten(1)
        if first is None:
            first = small
            return frame
        change = (small - first).abs().sum(0)
        keep = change <= change.median()
        was, now = first[:, keep], small[:, keep]
        ratio = ((was.std(1) + .02) / (now.std(1) + .02)).clamp(.6, 1.15)
        gain = gain + (ratio - gain) * .25
        mean = mean + (was.mean(1) - now.mean(1) * gain - mean) * .25 if isinstance(mean, type(ratio)) else (was.mean(1) - now.mean(1) * gain) * .25
        return (frame * gain[:, None, None] + mean[:, None, None]).clamp(0, 1)
    return fix


def main(exe, source, target, min_width, min_height):
    import nvvfx
    import torch
    width, height, fps = probe(exe, source)
    scale = min(4, max(int(min_width) / width, int(min_height) / height, 1))
    out_w, out_h = (round(side * scale / 8) * 8 for side in (width, height))
    times = 3 if fps < 20 else 1  # 16 -> 48 fps, which falls evenly on the 24 fps of the movie
    writer = subprocess.Popen([exe, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{out_w}x{out_h}",
                               "-r", str(fps * times), "-i", "-", "-c:v", "libx264", "-crf", "16", "-preset", "medium",
                               "-pix_fmt", "yuv420p", "-movflags", "+faststart", target], stdin=subprocess.PIPE)
    device = "cuda" if torch.cuda.is_available() else "cpu"

    def load(data):
        picture = torch.frombuffer(bytearray(data), dtype=torch.uint8).reshape(height, width, 3)
        return (picture.to(device, torch.float32) / 255).movedim(-1, 0).contiguous()

    with nvvfx.VideoSuperRes(quality=nvvfx.QualityLevel["HIGHBITRATE_HIGH"], device=0) as upscale:
        upscale.output_width, upscale.output_height = out_w, out_h
        upscale.load()

        def write(frame):
            picture = torch.from_dlpack(upscale.run(frame).image).clone()
            writer.stdin.write((picture.clamp(0, 1) * 255).round().to(torch.uint8).movedim(0, -1).contiguous().cpu().numpy().tobytes())

        smooth = None
        if times > 1:
            smooth = nvvfx.VideoFrameGeneration(mode=nvvfx.VideoFrameGeneration.Mode["HIGH"], device=0)
            smooth.input_width, smooth.input_height, smooth.frame_multiplier = width, height, times
            smooth.load()
        before, hold = None, steady()
        for data in frames(exe, source, width, height):
            now = hold(load(data))
            if smooth is not None and before is not None:
                for index in range(1, times):
                    between = smooth.run(before, now, frame_index=index, shot_change=False)
                    write(torch.from_dlpack(between.image).clone())
            write(now)
            before = now
    writer.stdin.close()
    if writer.wait():
        raise RuntimeError("ffmpeg could not write the clip")
    print(f"RTX {width}x{height} {fps:g}fps -> {out_w}x{out_h} {fps * times:g}fps")


if __name__ == "__main__":
    main(*sys.argv[1:])
