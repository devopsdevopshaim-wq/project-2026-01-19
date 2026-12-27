"""Other people from the two swimwear avatars: new swimwear colours, skin tones and hair, painted
over their own textures. Usage: python swimmer_textures.py <dir with the extracted t-<avatar>-<mat>.webp> <public/models/pool>"""
import sys

import cv2
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1:3]
# name: (swimwear hue 0-179, saturation gain, value gain), skin gain (r, g, b), hair gain (r, g, b)
LOOKS = {
    'sports-female-01': ('f021', [((102, 0.9, 0.95), (0.8, 0.7, 0.62), (0.3, 0.24, 0.2)), ((4, 1.0, 1.05), (0.95, 0.88, 0.82), (0.62, 0.38, 0.26))]),
    'sports-male-01': ('m021', [((168, 1.0, 1.5), (0.78, 0.68, 0.6), (0.4, 0.36, 0.34)), ((85, 0.9, 1.6), (0.55, 0.45, 0.39), (0.22, 0.2, 0.2))]),
}
load = lambda n: np.asarray(Image.open(f'{SRC}/t-{n}.webp').convert('RGB')).astype(np.float32) / 255
soft = lambda m, r: cv2.GaussianBlur(m.astype(np.float32), (0, 0), r)[..., None]


def save(a, name):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('uint8')).resize((512, 512), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=84, method=6)


for av, (code, looks) in LOOKS.items():
    body, head = load(f'{av}-{code}_body'), load(f'{av}-{code}_head')
    n = body.shape[0]
    yy, xx = np.mgrid[0:n, 0:n] / n
    hsv = cv2.cvtColor(body, cv2.COLOR_RGB2HSV)  # hue 0-360
    if code == 'f021':
        wear = (yy > 0.55) & (((hsv[..., 0] > 290) & (hsv[..., 0] < 345) & (hsv[..., 1] > 0.3)) | ((yy > 0.75) & (xx > 0.28) & (xx < 0.72)))
    else:
        wear = (yy > 0.03) & (yy < 0.145) & ((xx < 0.31) | (xx > 0.68))
    wear = soft(wear, 0.8)
    # hair: the head's upper corners and the bun; judged by darkness and texture against the skin's tone
    h2 = cv2.cvtColor(head, cv2.COLOR_RGB2HSV)
    skin_v = h2[..., 2] - h2[..., 1] * 0.55
    hair = (skin_v < 0.46) & ((yy < 0.42) | ((yy > 0.64) & (xx > 0.5))) & ~((xx > 0.36) & (xx < 0.64) & (yy > 0.2) & (yy < 0.6))
    hair = soft(cv2.morphologyEx(hair.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9))), 3)
    eyes = soft((yy > 0.605 + 0.45 * xx) & (xx < 0.36), 2)
    for k, ((hue, sat, val), skin, tone) in enumerate(looks, 1):
        cloth = hsv.copy()
        if code == 'f021':
            cloth[..., 0] = hue * 2
            cloth[..., 1] = np.clip(cloth[..., 1] * sat, 0, 1)
            cloth[..., 2] = np.clip(cloth[..., 2] * val, 0, 1)
        else:  # the shorts are almost black: give the cloth a colour, keep the print
            dark = cloth[..., 1] < 0.35
            cloth[..., 0] = np.where(dark, hue * 2, cloth[..., 0])
            cloth[..., 1] = np.where(dark & (cloth[..., 2] < 0.45), 0.75, cloth[..., 1])
            cloth[..., 2] = np.where(dark & (cloth[..., 2] < 0.45), cloth[..., 2] * val + 0.22, cloth[..., 2])
        cloth = cv2.cvtColor(cloth.astype(np.float32), cv2.COLOR_HSV2RGB)
        save(body * np.array(skin) * (1 - wear) + cloth * wear, f'{av}-{k}-body')
        h = head * np.array(skin) * (1 - hair) + head * np.array(tone) * 1.0 * hair
        save(h * (1 - eyes) + head * eyes, f'{av}-{k}-head')
