# -*- coding: utf-8 -*-
"""Pure-python PNG downscaler / JPEG passthrough helper (no external deps).
Usage: python resize_png.py <src.png> <dst.png> <factor>
"""
import sys, zlib, struct


def read_png(path):
    data = open(path, "rb").read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "not a png"
    pos = 8
    idat = b""
    w = h = bitdepth = colortype = None
    while pos < len(data):
        ln = struct.unpack(">I", data[pos:pos + 4])[0]
        typ = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + ln]
        pos += 12 + ln
        if typ == b"IHDR":
            w, h, bitdepth, colortype = struct.unpack(">IIBB", chunk[:10])
        elif typ == b"IDAT":
            idat += chunk
        elif typ == b"IEND":
            break
    assert bitdepth == 8 and colortype in (2, 6), "only 8-bit RGB/RGBA supported"
    bpp = 3 if colortype == 2 else 4
    raw = zlib.decompress(idat)
    stride = w * bpp
    rows = []
    prev = bytearray(stride)
    p = 0
    for _ in range(h):
        ft = raw[p]
        p += 1
        cur = bytearray(raw[p:p + stride])
        p += stride
        if ft == 1:  # sub
            for i in range(bpp, stride):
                cur[i] = (cur[i] + cur[i - bpp]) & 255
        elif ft == 2:  # up
            for i in range(stride):
                cur[i] = (cur[i] + prev[i]) & 255
        elif ft == 3:  # avg
            for i in range(stride):
                a = cur[i - bpp] if i >= bpp else 0
                cur[i] = (cur[i] + ((a + prev[i]) >> 1)) & 255
        elif ft == 4:  # paeth
            for i in range(stride):
                a = cur[i - bpp] if i >= bpp else 0
                b = prev[i]
                c = prev[i - bpp] if i >= bpp else 0
                pa = abs(b - c)
                pb = abs(a - c)
                pc = abs(a + b - 2 * c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                cur[i] = (cur[i] + pr) & 255
        rows.append(cur)
        prev = cur
    return w, h, bpp, rows


def write_png(path, w, h, bpp, rows):
    ctype = 2 if bpp == 3 else 6
    raw = bytearray()
    for r in rows:
        raw.append(0)
        raw.extend(r)
    comp = zlib.compress(bytes(raw), 6)

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)

    out = b"\x89PNG\r\n\x1a\n"
    out += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, ctype, 0, 0, 0))
    out += chunk(b"IDAT", comp)
    out += chunk(b"IEND", b"")
    open(path, "wb").write(out)


def downscale(w, h, bpp, rows, f):
    nw, nh = w // f, h // f
    out = []
    area = f * f
    for y in range(nh):
        line = bytearray(nw * bpp)
        for x in range(nw):
            for c in range(bpp):
                s = 0
                for dy in range(f):
                    r = rows[y * f + dy]
                    base = x * f * bpp + c
                    for dx in range(f):
                        s += r[base + dx * bpp]
                line[x * bpp + c] = s // area
        out.append(line)
    return nw, nh, out


if __name__ == "__main__":
    src, dst, factor = sys.argv[1], sys.argv[2], int(sys.argv[3])
    w, h, bpp, rows = read_png(src)
    nw, nh, out = downscale(w, h, bpp, rows, factor)
    write_png(dst, nw, nh, bpp, out)
    print("resized", src, "->", dst, nw, nh)
