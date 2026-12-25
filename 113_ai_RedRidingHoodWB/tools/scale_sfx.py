# -*- coding: utf-8 -*-
"""把音效整体调低一些，避免盖过旁白朗读。
每个文件只缩放一次（通过 tools/.sfx_scaled 标记判断），可重复运行脚本。
"""
import os, wave, array

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SND = os.path.join(BASE, "resource", "sound")
MARK = os.path.join(BASE, "tools", ".sfx_scaled")

# 文件名 -> 缩放系数（原文件峰值 0.6~0.9、RMS 0.11~0.45，缩放后 RMS 约 0.06~0.11，与旁白 0.07 相当或略高）
GAINS = {
    "sfx_growl.wav": 0.50,
    "sfx_howl.wav": 0.32,
    "sfx_chomp.wav": 0.34,
    "sfx_fall.wav": 0.28,
    "sfx_knock.wav": 0.75,
    "sfx_whoosh.wav": 0.50,
    "sfx_chime.wav": 0.50,
    "sfx_fanfare.wav": 0.50,
}


def scale(name, g):
    path = os.path.join(SND, name)
    w = wave.open(path, "rb")
    n = w.getnframes()
    s = array.array("h")
    s.frombytes(w.readframes(n))
    w.close()
    out = array.array("h", (int(max(-32768, min(32767, round(x * g)))) for x in s))
    w = wave.open(path, "wb")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(44100)
    w.writeframes(out.tobytes())
    w.close()
    peak = max(abs(x) for x in out) / 32768.0
    print("%-16s x%.2f  -> peak %.2f" % (name, g, peak))


def main():
    if os.path.exists(MARK):
        print("already scaled, skip")
        return
    for name, g in GAINS.items():
        scale(name, g)
    with open(MARK, "w") as f:
        f.write("scaled\n")
    print("done")


if __name__ == "__main__":
    main()
