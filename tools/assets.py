"""Optional offline preparation. Run from the repo root with Pillow, NumPy and requests."""
from io import BytesIO
from pathlib import Path
import numpy as np
import requests
from PIL import Image

ROOT = 'https://dl.polyhaven.org/file/ph-assets/'
OUT = Path(__file__).resolve().parents[1] / 'assets'
OUT.mkdir(exist_ok=True)
MATERIALS = ['clay_roof_tiles', 'rough_plaster_brick_02', 'concrete_floor_02',
             'wood_planks', 'asphalt_02']


def download(path):
    response = requests.get(ROOT + path, timeout=90)
    response.raise_for_status()
    return BytesIO(response.content)


def texture(name, channel):
    source = download(f'Textures/jpg/1k/{name}/{name}_{channel}_1k.jpg')
    return Image.open(source).convert('RGB').resize((512, 512), Image.Resampling.LANCZOS)


def material(name):
    albedo = texture(name, 'diff')
    normal = texture(name, 'nor_gl')
    rough = texture(name, 'rough').getchannel('R')
    # Tangent-space Z can be reconstructed. Store roughness in the spare channel.
    packed = Image.merge('RGB', (normal.getchannel('R'), normal.getchannel('G'), rough))
    albedo.save(OUT / (name + '.webp'), quality=87)
    packed.save(OUT / (name + '_nr.webp'), quality=93)


def radiance(stream):
    """Decode the scanline RLE RGBE encoding used by this Poly Haven file."""
    for line in stream:
        if line.startswith(b'-Y'):
            height, width = map(int, line.split()[1::2])
            break
    else:
        raise ValueError('Missing RGBE header')
    data = np.empty((height, 4, width), dtype=np.uint8)
    for row in data:
        if stream.read(4) != bytes([2, 2, width >> 8, width & 255]):
            raise ValueError('Invalid scanline')
        for channel in row:
            pos = 0
            while pos < width:
                count = stream.read(1)[0]
                if count > 128:
                    count -= 128
                    channel[pos:pos+count] = stream.read(1)[0]
                elif count:
                    channel[pos:pos+count] = np.frombuffer(stream.read(count), np.uint8)
                else:
                    raise ValueError('Empty RGBE run')
                pos += count
    return data[:, :3].transpose(0, 2, 1) * np.exp2(data[:, 3, :, None].astype('f') - 136)


def environment():
    hdr = radiance(download('HDRIs/hdr/4k/kloppenheim_06_puresky_4k.hdr'))
    height, width = hdr.shape[:2]
    # Orient the setting sun towards the right of the runner.
    sun_x = np.unravel_index(hdr[:, :, 0].argmax(), (height, width))[1]
    hdr = np.roll(hdr, int(.55 * width) - sun_x, axis=1)
    hdr /= hdr[height//4].mean() * 4
    hdr *= np.array([1.38, .84, .71], dtype='f')
    # Log radiance retains high intensity values for lighting, independent of sky exposure.
    small = hdr.reshape(256, height//256, 512, width//512, 3).mean(axis=(1, 3))
    log_light = np.clip(np.log2(1 + small * 16) / 8, 0, 1)
    Image.fromarray(np.round(log_light * 255).astype('B')).save(OUT / 'light.png')
    # ACES filmic approximation for the visible part of the panorama.
    x = hdr[height//4:height//2, width//3:2*width//3]
    sky = x * (2.51*x + .03) / (x*(2.43*x + .59) + .14)
    Image.fromarray((255*np.clip(sky, 0, 1)**.4545).astype('B')).save(OUT / 'sunset.webp', quality=91)


if __name__ == '__main__':
    for name in MATERIALS:
        material(name)
    environment()
