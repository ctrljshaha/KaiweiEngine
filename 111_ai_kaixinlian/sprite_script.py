import struct
import os

base = r'C:\kaixinlian-game\resource\img'
names = ['tile_0.png', 'tile_1.png', 'tile_2.png', 'tile_3.png', 'tile_4.png', 'tile_5.png']

for name in names:
    fpath = os.path.join(base, name)
    with open(fpath, 'rb') as f:
        data = f.read(24)
    w = struct.unpack('>I', data[16:20])[0]
    h = struct.unpack('>I', data[20:24])[0]
    count = w // h
    remainder = w % h
    print(f'{name}: {w}x{h} -> {count} icons of {h}x{h} (remainder {remainder})')