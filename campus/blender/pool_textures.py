"""Baked light (linear .npy from pool_scene.py) -> WebP, sRGB, each scaled so its brights keep detail.
The page multiplies the scale back. Usage: python pool_textures.py <in dir> <public/models/pool>"""
import sys

import cv2
import numpy as np
from PIL import Image

SCALE = {'arch_night': 2.0, 'furniture_night': 2.0, 'arch_day': 1.2, 'furniture_day': 1.2}
for name, k in SCALE.items():
    a = np.load(f'{sys.argv[1]}/{name}.npy').astype(np.float32)
    # path-tracing grain: an edge-keeping blur in a perceptual space
    g = np.clip(a / k, 0, 1) ** (1 / 2.2)
    g = cv2.bilateralFilter(g, 5, 0.05, 1.6)
    im = Image.fromarray((g * 255 + 0.5).astype('uint8'))
    im.save(f'{sys.argv[2]}/{name}.webp', quality=80, method=6)
    # phones get half the size
    im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(f'{sys.argv[2]}/{name}-s.webp', quality=78, method=6)
