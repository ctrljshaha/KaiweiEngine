# -*- coding: utf-8 -*-
"""Capture the KaiweiEngine window into a PNG (+ optional clicks) using pure ctypes GDI.
Usage:
  python tools/shot.py <out.png> [--clicks x,y x,y ...] [--delay 0.5] [--wait 1.5]
"""
import ctypes, ctypes.wintypes as wt, struct, sys, time, zlib, os

user32 = ctypes.windll.user32
gdi32 = ctypes.windll.gdi32
try:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
except Exception:
    pass

user32.FindWindowW.restype = wt.HWND
user32.FindWindowW.argtypes = [wt.LPCWSTR, wt.LPCWSTR]


def find_window():
    found = []
    EnumProc = ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)

    def cb(hwnd, lparam):
        n = user32.GetWindowTextLengthW(hwnd)
        if n > 0:
            buf = ctypes.create_unicode_buffer(n + 1)
            user32.GetWindowTextW(hwnd, buf, n + 1)
            if "小红帽" in buf.value:
                found.append(hwnd)
        return True

    user32.EnumWindows(EnumProc(cb), 0)
    return found[0] if found else None


def capture(hwnd, out_png):
    rect = wt.RECT()
    user32.GetClientRect(hwnd, ctypes.byref(rect))
    w, h = rect.right - rect.left, rect.bottom - rect.top
    pt = wt.POINT(0, 0)
    user32.ClientToScreen(hwnd, ctypes.byref(pt))
    sx, sy = pt.x, pt.y
    hdc = user32.GetDC(0)
    mem = gdi32.CreateCompatibleDC(hdc)
    bmp = gdi32.CreateCompatibleBitmap(hdc, w, h)
    gdi32.SelectObject(mem, bmp)
    gdi32.BitBlt(mem, 0, 0, w, h, hdc, sx, sy, 0x00CC0020 | 0x40000000)

    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [("biSize", wt.DWORD), ("biWidth", wt.LONG), ("biHeight", wt.LONG), ("biPlanes", wt.WORD),
                    ("biBitCount", wt.WORD), ("biCompression", wt.DWORD), ("biSizeImage", wt.DWORD),
                    ("biXPelsPerMeter", wt.LONG), ("biYPelsPerMeter", wt.LONG), ("biClrUsed", wt.DWORD),
                    ("biClrImportant", wt.DWORD)]

    bi = BITMAPINFOHEADER()
    bi.biSize = ctypes.sizeof(BITMAPINFOHEADER)
    bi.biWidth = w
    bi.biHeight = -h
    bi.biPlanes = 1
    bi.biBitCount = 32
    bi.biCompression = 0
    buf = ctypes.create_string_buffer(w * h * 4)
    gdi32.GetDIBits(mem, bmp, 0, h, buf, ctypes.byref(bi), 0)
    gdi32.DeleteObject(bmp)
    gdi32.DeleteDC(mem)
    user32.ReleaseDC(0, hdc)

    raw = buf.raw
    rows = []
    for y in range(h):
        line = bytearray()
        base = y * w * 4
        for x in range(w):
            b, g, r = raw[base + x * 4], raw[base + x * 4 + 1], raw[base + x * 4 + 2]
            line += bytes((r, g, b))
        rows.append(b"\x00" + bytes(line))
    comp = zlib.compress(b"".join(rows), 6)
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", comp) + chunk(b"IEND", b"")
    open(out_png, "wb").write(png)
    print("captured", out_png, w, h)


def click(hwnd, x, y):
    rect = wt.RECT()
    user32.GetClientRect(hwnd, ctypes.byref(rect))
    lparam = (y << 16) | (x & 0xFFFF)
    user32.PostMessageW(hwnd, 0x0200, 0, lparam)            # WM_MOUSEMOVE
    time.sleep(0.05)
    user32.PostMessageW(hwnd, 0x0201, 1, lparam)            # WM_LBUTTONDOWN
    time.sleep(0.06)
    user32.PostMessageW(hwnd, 0x0202, 0, lparam)            # WM_LBUTTONUP


if __name__ == "__main__":
    args = sys.argv[1:]
    out = args[0]
    clicks = []
    wait = 0.8
    delay = 0.35
    i = 1
    while i < len(args):
        if args[i] == "--clicks":
            i += 1
            while i < len(args) and not args[i].startswith("--"):
                clicks.append(tuple(int(v) for v in args[i].split(",")))
                i += 1
        elif args[i] == "--wait":
            wait = float(args[i + 1]); i += 2
        elif args[i] == "--delay":
            delay = float(args[i + 1]); i += 2
        else:
            i += 1
    hwnd = find_window()
    if not hwnd:
        print("window not found")
        sys.exit(1)
    print("hwnd", hwnd)
    user32.ShowWindow(hwnd, 9)
    user32.SetForegroundWindow(hwnd)
    time.sleep(0.3)
    for (x, y) in clicks:
        click(hwnd, x, y)
        time.sleep(delay)
    time.sleep(wait)
    capture(hwnd, out)
