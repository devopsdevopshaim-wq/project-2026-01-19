"""Draws the app icon (a small PCB with a trace and an LED) and writes installer/pcbforge.ico."""
import os
from PIL import Image, ImageDraw

S = 256
im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
d.rounded_rectangle((16, 16, S - 16, S - 16), 40, fill=(31, 95, 58), outline=(201, 162, 39), width=10)
d.line((60, 180, 110, 130, 190, 130), fill=(212, 166, 74), width=18, joint="curve")
for x, y in ((60, 180), (190, 130)):
    d.ellipse((x - 20, y - 20, x + 20, y + 20), fill=(232, 232, 232))
d.ellipse((150, 50, 205, 105), fill=(255, 70, 50))
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pcbforge.ico")
im.save(out, sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print(out)
