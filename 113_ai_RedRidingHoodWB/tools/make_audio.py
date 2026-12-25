# -*- coding: utf-8 -*-
"""Synthesize all background music and sound effects for the Little Red Riding Hood storybook.
Pure Python (wave/math/random), outputs 44.1kHz 16-bit mono WAV files.
"""
import math, random, struct, wave, os

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "resource", "sound")
os.makedirs(OUT, exist_ok=True)
random.seed(20261224)


def new_buf(seconds):
    return [0.0] * int(seconds * SR)


def add_tone(buf, start, dur, freq, amp=0.2, kind="flute", attack=0.02, release=0.08, decay=0.0, vib=0.0, pan=0.0):
    """kind: flute / glock / bass / pad / saw / square"""
    i0 = int(start * SR)
    n = int(dur * SR)
    end = min(len(buf), i0 + n)
    ph = 0.0
    for i in range(i0, end):
        t = (i - i0) / SR
        f = freq
        if vib > 0:
            f = freq * (1.0 + vib * math.sin(2 * math.pi * 5.2 * t))
        ph += 2 * math.pi * f / SR
        if kind == "flute":
            v = math.sin(ph) + 0.28 * math.sin(2 * ph) + 0.08 * math.sin(3 * ph)
        elif kind == "glock":
            v = math.sin(ph) + 0.5 * math.sin(2.76 * ph) * math.exp(-t * 6) + 0.25 * math.sin(5.4 * ph) * math.exp(-t * 12)
        elif kind == "bass":
            v = math.sin(ph) + 0.15 * math.sin(2 * ph)
        elif kind == "pad":
            v = math.sin(ph) + 0.3 * math.sin(2 * ph) + 0.12 * math.sin(3 * ph)
        elif kind == "saw":
            v = 0.0
            for k in range(1, 7):
                v += math.sin(k * ph) / k
            v *= 0.6
        else:  # square
            v = sum(math.sin(k * ph) / k for k in (1, 3, 5, 7)) * 0.8

        env = 1.0
        if t < attack:
            env = t / attack
        if dur - t < release:
            env *= max(0.0, (dur - t) / release)
        if decay > 0:
            env *= math.exp(-decay * t)
        if kind == "pad":
            env *= 0.85 + 0.15 * math.sin(2 * math.pi * 0.25 * t)
        buf[i] += amp * v * env


def add_noise(buf, start, dur, amp=0.3, color="white", decay=6.0, attack=0.005):
    """color: white / dark (lowpassed) / rising (bandpass sweeping up)"""
    i0 = int(start * SR)
    n = int(dur * SR)
    end = min(len(buf), i0 + n)
    lp = 0.0
    hp = 0.0
    for i in range(i0, end):
        t = (i - i0) / SR
        w = random.uniform(-1, 1)
        if color == "dark":
            lp = lp * 0.92 + w * 0.08
            v = lp * 3.0
        elif color == "whoosh":
            a = 0.02 + 0.9 * (t / dur) ** 2
            lp = lp * (1 - a) + w * a
            v = lp * 1.5
        else:
            v = w
        env = 1.0
        if t < attack:
            env = t / attack
        env *= math.exp(-decay * t)
        if dur - t < 0.01:
            env *= (dur - t) / 0.01
        buf[i] += amp * v * env


def normalize(buf, peak=0.9):
    m = max(abs(x) for x in buf) or 1.0
    g = peak / m if m > peak else 1.0
    if m > 0:
        g = peak / m
    return [x * g for x in buf]


def soft_clip(buf, gain=1.0):
    out = []
    for x in buf:
        y = x * gain
        out.append(math.tanh(y * 1.2) / 1.2)
    return out


def save(name, buf, peak=0.88):
    buf = normalize(buf, peak)
    path = os.path.join(OUT, name)
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = bytearray()
        for x in buf:
            v = int(max(-1.0, min(1.0, x)) * 32767)
            frames += struct.pack("<h", v)
        w.writeframes(bytes(frames))
    print("wrote", name, round(len(buf) / SR, 2), "s")


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12.0)


# ---------------------------------------------------------------------------
# 1. BGM story: warm pastoral waltz, 3/4, 100bpm, 8 bars = 14.4s, loopable
# ---------------------------------------------------------------------------
def make_bgm_story():
    beat = 0.6
    bar = beat * 3
    total = bar * 8
    buf = new_buf(total + 0.05)
    chords = [
        (48, [72, 76, 79]),   # C
        (53, [69, 72, 77]),   # F
        (48, [72, 76, 79]),   # C
        (55, [71, 74, 79]),   # G
        (48, [72, 76, 79]),   # C
        (53, [69, 72, 77]),   # F
        (55, [71, 74, 79]),   # G
        (48, [72, 76, 79]),   # C
    ]
    # soft pad chords + bass
    for b, (root, chord) in enumerate(chords):
        t0 = b * bar
        add_tone(buf, t0, bar * 1.02, midi(root - 12), amp=0.16, kind="bass", attack=0.03, release=0.25)
        add_tone(buf, t0, bar * 1.02, midi(root), amp=0.09, kind="bass", attack=0.03, release=0.25)
        for n in chord:
            add_tone(buf, t0, bar * 1.05, midi(n), amp=0.045, kind="pad", attack=0.35, release=0.6)
        # waltz pluck pattern on beats 2 and 3
        for k in (1, 2):
            add_tone(buf, t0 + k * beat, 0.35, midi(chord[k % len(chord)]), amp=0.06, kind="glock", decay=4.0)

    melody = [
        # (bar, beat, dur_beats, midi)
        (0, 0, 1, 76), (0, 1, 1, 74), (0, 2, 1, 72),
        (1, 0, 2, 72), (1, 2, 1, 69),
        (2, 0, 1, 72), (2, 1, 1, 76), (2, 2, 1, 79),
        (3, 0, 2, 74), (3, 2, 1, 71),
        (4, 0, 1, 79), (4, 1, 1, 76), (4, 2, 1, 72),
        (5, 0, 2, 77), (5, 2, 1, 76),
        (6, 0, 1, 74), (6, 1, 1, 72), (6, 2, 1, 71),
        (7, 0, 3, 72),
    ]
    for (b, bt, d, n) in melody:
        t0 = b * bar + bt * beat
        dur = d * beat
        add_tone(buf, t0, dur * 0.98, midi(n), amp=0.17, kind="flute", attack=0.04, release=0.12, vib=0.004)
        add_tone(buf, t0, dur * 0.6, midi(n + 12), amp=0.05, kind="glock", decay=5.0)
    # gentle shimmer arpeggio at bar 8 turnaround
    for k, n in enumerate([72, 76, 79, 84]):
        add_tone(buf, 7 * bar + 2 * beat + k * 0.075, 0.5, midi(n), amp=0.045, kind="glock", decay=5.0)
    save("bgm_story.wav", soft_clip(buf, 1.0), 0.82)


# ---------------------------------------------------------------------------
# 2. BGM dark/tension: D minor drone + sparse eerie bell, 12.8s
# ---------------------------------------------------------------------------
def make_bgm_dark():
    total = 12.8
    buf = new_buf(total + 0.05)
    # low drone
    add_tone(buf, 0, total, midi(38), amp=0.20, kind="pad", attack=1.2, release=1.5)
    add_tone(buf, 0, total, midi(45), amp=0.11, kind="pad", attack=1.5, release=1.5)
    add_tone(buf, 0, total, midi(50), amp=0.06, kind="pad", attack=2.0, release=1.5)
    # slow heartbeat pulse
    for k in range(10):
        t0 = 0.6 + k * 1.2
        add_tone(buf, t0, 0.28, 55, amp=0.22, kind="bass", attack=0.01, release=0.2, decay=9)
        add_tone(buf, t0 + 0.26, 0.22, 48, amp=0.14, kind="bass", attack=0.01, release=0.18, decay=9)
    # eerie sparse bell motif: D F E A
    motif = [(1, 62), (2.6, 65), (4.2, 64), (5.8, 69), (7.4, 62), (9.0, 65), (10.6, 64)]
    for (t0, n) in motif:
        add_tone(buf, t0, 1.8, midi(n), amp=0.085, kind="glock", decay=2.2)
        add_tone(buf, t0, 1.8, midi(n - 12), amp=0.05, kind="pad", attack=0.1, release=0.6)
    # wind noise swell
    add_noise(buf, 0, total, amp=0.035, color="dark", decay=0.0, attack=1.0)
    save("bgm_dark.wav", soft_clip(buf, 0.9), 0.7)


# ---------------------------------------------------------------------------
# 3. SFX wolf howl
# ---------------------------------------------------------------------------
def make_howl():
    dur = 2.4
    buf = new_buf(dur)
    i0 = int(0.05 * SR)
    ph = 0.0
    n = int(2.2 * SR)
    for i in range(i0, min(len(buf), i0 + n)):
        t = (i - i0) / SR
        # pitch contour: 260 -> 420 -> 300
        if t < 0.8:
            f = 260 + (420 - 260) * (t / 0.8)
        else:
            f = 420 - (420 - 300) * ((t - 0.8) / 1.4)
        f *= 1.0 + 0.012 * math.sin(2 * math.pi * 5.5 * t)
        ph += 2 * math.pi * f / SR
        v = math.sin(ph) + 0.45 * math.sin(2 * ph) + 0.18 * math.sin(3 * ph) + 0.07 * math.sin(4 * ph)
        env = min(1.0, t / 0.25) * min(1.0, (2.2 - t) / 0.9)
        env *= 0.75 + 0.25 * math.sin(math.pi * min(1.0, t / 2.2))
        buf[i] += 0.33 * v * env
    add_noise(buf, 0.1, 2.0, amp=0.03, color="dark", decay=0.0, attack=0.4)
    save("sfx_howl.wav", soft_clip(buf), 0.85)


# ---------------------------------------------------------------------------
# 4. SFX growl (encounter)
# ---------------------------------------------------------------------------
def make_growl():
    dur = 1.4
    buf = new_buf(dur)
    i0 = int(0.05 * SR)
    n = int(1.2 * SR)
    ph = 0.0
    lp = 0.0
    for i in range(i0, i0 + n):
        t = (i - i0) / SR
        f = 95 - 20 * (t / 1.2) + 6 * math.sin(2 * math.pi * 18 * t)
        ph += 2 * math.pi * f / SR
        saw = sum(math.sin(k * ph) / k for k in range(1, 9)) * 0.6
        growl = 0.55 + 0.45 * math.sin(2 * math.pi * 24 * t)
        w = random.uniform(-1, 1)
        lp = lp * 0.8 + w * 0.2
        v = (saw * growl + lp * 0.5 * growl)
        env = min(1.0, t / 0.12) * min(1.0, (1.2 - t) / 0.3)
        buf[i] += 0.3 * v * env
    save("sfx_growl.wav", soft_clip(buf, 1.1), 0.85)


# ---------------------------------------------------------------------------
# 5. SFX chomp / gulp
# ---------------------------------------------------------------------------
def make_chomp():
    dur = 1.1
    buf = new_buf(dur)
    # bite snap
    add_noise(buf, 0.0, 0.18, amp=0.45, color="white", decay=22, attack=0.002)
    # gulp: descending tone
    i0 = int(0.08 * SR)
    n = int(0.55 * SR)
    ph = 0.0
    for i in range(i0, i0 + n):
        t = (i - i0) / SR
        f = 220 * (0.35 ** (t / 0.55))  # 220 -> 77
        ph += 2 * math.pi * f / SR
        env = math.sin(math.pi * min(1.0, t / 0.55)) ** 0.8
        buf[i] += 0.34 * (math.sin(ph) + 0.4 * math.sin(2 * ph)) * env
    # second swallow bump
    i0 = int(0.55 * SR)
    n = int(0.22 * SR)
    ph = 0.0
    for i in range(i0, i0 + n):
        t = (i - i0) / SR
        f = 130 * (0.5 ** (t / 0.22))
        ph += 2 * math.pi * f / SR
        env = math.sin(math.pi * min(1.0, t / 0.22))
        buf[i] += 0.3 * math.sin(ph) * env
    save("sfx_chomp.wav", soft_clip(buf, 1.2), 0.9)


# ---------------------------------------------------------------------------
# 6. SFX knock (three knocks)
# ---------------------------------------------------------------------------
def make_knock():
    dur = 1.4
    buf = new_buf(dur)
    for k in range(3):
        t0 = 0.05 + k * 0.34
        add_tone(buf, t0, 0.14, 170, amp=0.5, kind="bass", attack=0.003, release=0.1, decay=22)
        add_noise(buf, t0, 0.05, amp=0.35, color="dark", decay=45, attack=0.001)
    save("sfx_knock.wav", soft_clip(buf, 1.0), 0.85)


# ---------------------------------------------------------------------------
# 7. SFX page whoosh
# ---------------------------------------------------------------------------
def make_whoosh():
    buf = new_buf(0.45)
    add_noise(buf, 0.0, 0.42, amp=0.55, color="whoosh", decay=2.0, attack=0.06)
    save("sfx_whoosh.wav", soft_clip(buf, 1.0), 0.6)


# ---------------------------------------------------------------------------
# 8. SFX rescue chime (ascending arpeggio + sparkle)
# ---------------------------------------------------------------------------
def make_chime():
    buf = new_buf(2.2)
    seq = [72, 76, 79, 84, 88, 91, 96]
    for k, n in enumerate(seq):
        t0 = 0.04 + k * 0.085
        add_tone(buf, t0, 1.6, midi(n), amp=0.20, kind="glock", decay=3.2)
        add_tone(buf, t0, 1.2, midi(n), amp=0.07, kind="flute", attack=0.02, release=0.5)
    # shimmering top
    for k in range(10):
        add_tone(buf, 0.55 + k * 0.06, 0.8, midi(96 + (k % 4) * 2), amp=0.035, kind="glock", decay=4)
    save("sfx_chime.wav", soft_clip(buf, 1.0), 0.85)


# ---------------------------------------------------------------------------
# 9. SFX fanfare (happy ending)
# ---------------------------------------------------------------------------
def make_fanfare():
    buf = new_buf(3.4)
    # pickup
    for k, n in enumerate([72, 76, 79]):
        add_tone(buf, k * 0.11, 0.16, midi(n), amp=0.22, kind="square", attack=0.01, release=0.05, decay=3)
    # main chord sequence: C -> F -> G -> C
    prog = [(0.42, [72, 76, 79, 84], 0.55), (0.98, [77, 81, 84, 89], 0.5), (1.5, [79, 83, 86, 91], 0.55), (2.05, [72, 76, 79, 84, 88, 96], 1.3)]
    for (t0, notes, dur) in prog:
        for n in notes:
            add_tone(buf, t0, dur, midi(n), amp=0.13, kind="square", attack=0.015, release=0.15, decay=2.0)
            add_tone(buf, t0, dur, midi(n + 12), amp=0.06, kind="glock", decay=2.5)
        add_tone(buf, t0, dur, midi(notes[0] - 24), amp=0.3, kind="bass", attack=0.01, release=0.2, decay=1.5)
    for k, n in enumerate([84, 88, 91, 96, 100, 96, 100, 103]):
        add_tone(buf, 2.2 + k * 0.07, 0.7, midi(n), amp=0.06, kind="glock", decay=4)
    save("sfx_fanfare.wav", soft_clip(buf, 1.0), 0.88)


# ---------------------------------------------------------------------------
# 10. SFX sad / "swallowed" falling tones
# ---------------------------------------------------------------------------
def make_fall():
    buf = new_buf(1.6)
    ph = 0.0
    n = int(1.4 * SR)
    for i in range(n):
        t = i / SR
        f = 520 * (0.25 ** (t / 1.4)) * (1 + 0.02 * math.sin(2 * math.pi * 6 * t))
        ph += 2 * math.pi * f / SR
        env = min(1.0, t / 0.03) * min(1.0, (1.4 - t) / 0.3)
        buf[i] += 0.22 * (math.sin(ph) + 0.3 * math.sin(2 * ph)) * env
    save("sfx_fall.wav", soft_clip(buf, 1.0), 0.8)


if __name__ == "__main__":
    make_bgm_story()
    make_bgm_dark()
    make_howl()
    make_growl()
    make_chomp()
    make_knock()
    make_whoosh()
    make_chime()
    make_fanfare()
    make_fall()
