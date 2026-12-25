# -*- coding: utf-8 -*-
"""合成旁白、混音并生成整篇故事音轨 story_full.wav + 封面音乐 bgm_cover.wav，
同时把每页的旁白时间轴写入 main.js 的 TIMELINE 区块。

用法: python tools/build_audio.py
产物（均为 44.1kHz / 16bit / 立体声 —— 开维引擎只按立体声解释 WAV，
      单声道会被当成两倍速播放，切记不可改成单声道）:
  resource/sound/story_full.wav   整篇故事只播一次的混音轨（旁白+背景音乐+音效）
  resource/sound/bgm_cover.wav    封面循环音乐（原 bgm_story 降音量）
  tools/voice_build/*.wav         逐句旁白缓存（改文案/语速后自动重合成）

语速：SAPI Rate 取 -3（第一/二/五/六幕）或 -4（第三/四/尾声），
      比默认语速(0)慢约 30%~40%，且每句之间停顿 0.42s。
"""
import os, sys, wave, array, json, math, re

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SND = os.path.join(BASE, "resource", "sound")
VTMP = os.path.join(BASE, "tools", "voice_build")
os.makedirs(VTMP, exist_ok=True)

SR = 44100
FADE = 0.22          # 与 main.js 中翻页淡出时长一致
LEAD = 0.75          # 每页从段首到第一句旁白开口的时间
GAP = 0.42           # 句与句之间的停顿
PAD = 0.10           # 每句旁白首尾补的静音

# ---------------------------------------------------------------------------
# 1. 文案（画面字幕 + 送入 TTS 的朗读文本）
# ---------------------------------------------------------------------------
# 每页: rate 语速(-10~10), music 背景音乐文件, hold 读完后的停留秒数,
#       lines: [(字幕行, 朗读文本), ...]
PAGES = [
    None,  # 封面
    dict(rate=-3, music="bgm_story.wav", hold=1.5, lines=[
        ("从前，有个可爱的小女孩，总爱戴着外婆送的小红帽。",
         "第一幕，乡间小路。从前，有个可爱的小女孩，总爱戴着外婆送的小红帽。"),
        ("一天，妈妈说：“外婆病了，带上蛋糕和葡萄酒去看她吧。”",
         "一天，妈妈说：外婆病了，带上蛋糕和葡萄酒去看她吧。"),
        ("小红帽提着篮子，蹦蹦跳跳地走上了乡间的小路。",
         "小红帽提着篮子，蹦蹦跳跳地走上了乡间的小路。"),
    ]),
    dict(rate=-3, music="bgm_story.wav", hold=1.5, lines=[
        ("走着走着，路边忽然窜出一只大灰狼。",
         "第二幕，遇见大灰狼。走着走着，路边忽然窜出一只大灰狼。"),
        ("“早上好呀，小红帽，你要去哪儿呀？”它眯着眼，装出和善的样子。",
         "早上好呀，小红帽，你要去哪儿呀？它眯着眼，装出和善的样子。"),
        ("“外婆住在森林那边的村子里，我去看她。”",
         "外婆住在森林那边的村子里，我去看她。"),
        ("大灰狼眼珠一转，心里偷偷地笑了……",
         "大灰狼眼珠一转，心里偷偷地笑了。"),
    ]),
    dict(rate=-4, music="bgm_dark.wav", hold=1.6, lines=[
        ("“森林里的花儿多美呀，摘一束送给外婆吧！”大灰狼说。",
         "第三幕，吃掉小红帽。森林里的花儿多美呀，摘一束送给外婆吧！大灰狼说。"),
        ("小红帽放下篮子去采花，大灰狼却从背后猛扑过来——",
         "小红帽放下篮子去采花，大灰狼却从背后猛扑过来。"),
        ("“啊呜！”一口，它把小红帽和蛋糕全吞进了肚子里。",
         "啊呜！一口，它把小红帽和蛋糕全吞进了肚子里。"),
        ("大灰狼拍拍圆滚滚的肚皮，悄悄朝外婆家走去。",
         "大灰狼拍拍圆滚滚的肚皮，悄悄朝外婆家走去。"),
    ]),
    dict(rate=-4, music="bgm_dark.wav", hold=1.5, lines=[
        ("大灰狼来到外婆家，捏着嗓子敲门：“外婆，开门呀。”",
         "第四幕，外婆家。大灰狼来到外婆家，捏着嗓子敲门：外婆，开门呀。"),
        ("门一开，它又把瘦弱的外婆一口吞了下去！",
         "门一开，它又把瘦弱的外婆一口吞了下去！"),
        ("然后，它戴上睡帽和眼镜，躺进被窝，等小红帽自投罗网。",
         "然后，它戴上睡帽和眼镜，躺进被窝，等小红帽自投罗网。"),
    ]),
    dict(rate=-3, music="bgm_story.wav", hold=1.6, lines=[
        ("傍晚，一位猎人路过小屋，听见屋里传来呼呼大睡的声音。",
         "第五幕，猎人捉狼。傍晚，一位猎人路过小屋，听见屋里传来呼呼大睡的声音。"),
        ("他推门一看——床上躺着的哪里是外婆，分明是吃撑的大灰狼！",
         "他推门一看，床上躺着的哪里是外婆，分明是吃撑的大灰狼！"),
        ("猎人找来结实的绳子，趁它睡得正香，把大灰狼牢牢捆住。",
         "猎人找来结实的绳子，趁它睡得正香，把大灰狼牢牢捆住。"),
    ]),
    dict(rate=-3, music="bgm_story.wav", hold=1.7, lines=[
        ("猎人拿起剪刀，轻轻剪开大灰狼的肚皮——",
         "第六幕，救出小红帽。猎人拿起剪刀，轻轻剪开大灰狼的肚皮。"),
        ("“啊！”小红帽跳了出来，外婆也平安地走了出来！",
         "啊！小红帽跳了出来，外婆也平安地走了出来！"),
        ("大家往狼肚子里塞满石头，再把肚皮缝好。",
         "大家往狼肚子里塞满石头，再把肚皮缝好。"),
        ("大灰狼醒来，羞愧地逃进森林，再也不敢害人了。",
         "大灰狼醒来，羞愧地逃进森林，再也不敢害人了。"),
    ]),
    dict(rate=-4, music="bgm_story.wav", hold=3.0, lines=[
        ("夕阳西下，小红帽、外婆和猎人围坐在桌前，分着香甜的蛋糕。",
         "尾声，团圆的黄昏。夕阳西下，小红帽、外婆和猎人围坐在桌前，分着香甜的蛋糕。"),
        ("小红帽记住了妈妈的话：不要轻信不认识的人，也不要离开大路。",
         "小红帽记住了妈妈的话：不要轻信不认识的人，也不要离开大路。"),
        ("—— 故事完 ——",
         "故事完。"),
    ]),
]

# 音效时间点: (音效文件, 第几句(0起), 相对该句开始的秒数, 增益)
SFX_CUES = {
    2: [("sfx_growl.wav", 0, 0.05, 0.9), ("sfx_howl.wav", 3, 1.1, 0.95)],
    3: [("sfx_chomp.wav", 2, 0.45, 1.0), ("sfx_fall.wav", 2, 1.45, 1.0)],
    4: [("sfx_knock.wav", 0, 2.55, 1.0), ("sfx_knock.wav", 0, 3.15, 1.0), ("sfx_chomp.wav", 1, 1.15, 1.0)],
    5: [("sfx_whoosh.wav", 1, 0.25, 1.0), ("sfx_growl.wav", 1, 3.55, 0.85)],
    6: [("sfx_chime.wav", 1, 0.15, 1.0), ("sfx_fanfare.wav", 3, 3.4, 0.95)],
    7: [("sfx_fanfare.wav", 2, 0.5, 1.0)],
}


# ---------------------------------------------------------------------------
# 2. 语音合成 (Windows 自带中文语音 Microsoft Huihui)
# ---------------------------------------------------------------------------
def synth_clip(voice, name, rate, text):
    """合成一句旁白 -> 裁剪静音、峰值归一 -> tools/voice_build/<name>.wav"""
    wav_path = os.path.join(VTMP, name + ".wav")
    meta_path = os.path.join(VTMP, name + ".json")
    meta = {"text": text, "rate": rate}
    if os.path.exists(wav_path) and os.path.exists(meta_path):
        try:
            if json.load(open(meta_path, encoding="utf-8")) == meta:
                return wav_path
        except Exception:
            pass

    tmp = wav_path + ".tmp.wav"
    if os.path.exists(tmp):
        os.remove(tmp)
    stream = comtypes.client.CreateObject("SAPI.SpFileStream")
    fmt = stream.Format
    fmt.Type = 34  # SAFT44kHz16BitMono（注意：30 是 32kHz，若按 44.1k 播放会快 1.38 倍！）
    stream.Format = fmt
    stream.Open(tmp, 3, False)
    voice.AudioOutputStream = stream
    voice.Rate = rate
    voice.Volume = 100
    voice.Speak(text)
    stream.Close()

    # 读入：先按文件真实采样率校验/重采样到 SR，再裁首尾静音 -> 归一 -> 首尾补 PAD
    w = wave.open(tmp, "rb")
    n = w.getnframes()
    sr0 = w.getframerate()
    nch = w.getnchannels()
    s = array.array("h")
    s.frombytes(w.readframes(n))
    w.close()
    os.remove(tmp)
    if nch != 1:
        s = array.array("h", s[::nch])
    if sr0 != SR:
        # 线性插值重采样到 SR
        m = int(round(len(s) * SR / float(sr0)))
        out = array.array("h", [0]) * m
        ratio = sr0 / float(SR)
        for i in range(m):
            pos = i * ratio
            j = int(pos)
            fr = pos - j
            a0 = s[j] if j < len(s) else 0
            a1 = s[j + 1] if j + 1 < len(s) else a0
            out[i] = int(a0 + (a1 - a0) * fr)
        s = out
    thr = 420
    a, b = 0, len(s)
    while a < b and abs(s[a]) < thr:
        a += 1
    while b > a and abs(s[b - 1]) < thr:
        b -= 1
    margin = int(SR * 0.035)
    a = max(0, a - margin)
    b = min(len(s), b + margin)
    body = s[a:b]
    peak = max(1, max(abs(x) for x in body))
    gain = 0.90 * 32767.0 / peak
    pad = int(SR * PAD)
    out = array.array("h", [0]) * pad
    out.extend(int(max(-32768, min(32767, x * gain))) for x in body)
    out.extend(array.array("h", [0]) * pad)
    w = wave.open(wav_path, "wb")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(out.tobytes())
    w.close()
    json.dump(meta, open(meta_path, "w", encoding="utf-8"), ensure_ascii=False)
    return wav_path


def read_wav_f(path, scale=1.0):
    """读 16bit 单声道 wav -> float 列表(乘 scale)"""
    w = wave.open(path, "rb")
    n = w.getnframes()
    assert w.getnchannels() == 1 and w.getsampwidth() == 2, path
    s = array.array("h")
    s.frombytes(w.readframes(n))
    w.close()
    return array.array("d", (x / 32768.0 * scale for x in s))


def wav_info(path):
    w = wave.open(path, "rb")
    n, r, c, sw = w.getnframes(), w.getframerate(), w.getnchannels(), w.getsampwidth()
    w.close()
    return n / float(r), r, c, sw


def rms(a, start=0, end=None):
    end = len(a) if end is None else min(end, len(a))
    n = max(1, end - start)
    acc = 0.0
    for i in range(start, end, 4):
        acc += a[i] * a[i]
    return math.sqrt(acc / max(1, (end - start + 3) // 4))


def write_wav_f(path, buf, peak_limit=0.97):
    """写 44.1kHz 16bit 立体声(左右声道相同) WAV。
    注意：开维引擎的 WAV 播放只按“16bit 立体声”解释数据，单声道文件会被
    当成两倍速（快一倍、音调高八度），所以交付给引擎的音频必须是立体声。"""
    peak = 0.0
    for x in buf:
        ax = x if x >= 0 else -x
        if ax > peak:
            peak = ax
    g = 1.0
    if peak > peak_limit:
        g = peak_limit / peak
    out = array.array("h", (int(max(-32768, min(32767, x * g * 32767.0))) for x in buf))
    st = array.array("h", [0]) * (len(out) * 2)
    st[0::2] = out
    st[1::2] = out
    w = wave.open(path, "wb")
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(st.tobytes())
    w.close()
    return peak, g


# ---------------------------------------------------------------------------
# 3. 混音
# ---------------------------------------------------------------------------
def build():
    global comtypes
    import comtypes.client
    voice = comtypes.client.CreateObject("SAPI.SpVoice")
    tokens = voice.GetVoices("", "")
    chosen = None
    for i in range(tokens.Count):
        tk = tokens.Item(i)
        if "Huihui" in tk.GetDescription() and "Desktop" in tk.GetDescription():
            chosen = tk
    assert chosen is not None, "Huihui voice not found"
    voice.Voice = chosen

    master = array.array("d", [0.0]) * int(SR * FADE)  # 片头留出 0.22s 对齐首次淡出
    timeline = []     # 每页 {dur, lines}
    report = []

    for pi in range(1, len(PAGES)):
        pg = PAGES[pi]
        lines = pg["lines"]
        # 逐句合成
        clips = []
        for li, (disp, spoken) in enumerate(lines):
            path = synth_clip(voice, "p%02d_l%d" % (pi, li + 1), pg["rate"], spoken)
            clips.append(read_wav_f(path))

        # 时间轴（段内相对时间）
        n_line = len(clips)
        start = [0.0] * n_line
        t = LEAD
        for li, c in enumerate(clips):
            start[li] = t
            t += len(c) / SR + (GAP if li < n_line - 1 else 0.0)
        last_end = start[-1] + len(clips[-1]) / SR
        L = last_end + pg["hold"]          # 页段长度（秒）
        nT = int(round(L * SR))
        seg = array.array("d", [0.0]) * nT

        # --- 背景音乐（循环铺满 + 语音时压低、停顿时回升）---
        bgm_raw = read_wav_f(os.path.join(SND, pg["music"]))
        bgm_rms = rms(bgm_raw)
        g_speech = 0.030 / bgm_rms
        g_gap = 0.082 / bgm_rms

        env = array.array("d", [g_speech]) * nT
        quiet = [(0.02, start[0] - 0.06)]                     # 段首（在开口前）
        for li in range(n_line - 1):
            e = start[li] + len(clips[li]) / SR
            quiet.append((e, start[li + 1]))
        quiet.append((last_end + 0.05, L - 0.30))             # 读完后的停留
        for a, b in quiet:
            ia = max(0, int(a * SR))
            ib = min(nT, int(b * SR))
            ramp = int(0.20 * SR)
            for i in range(ia, ib):
                wgt = 1.0
                if i - ia < ramp:
                    wgt = (i - ia) / float(ramp)
                if ib - i < ramp:
                    wgt = min(wgt, (ib - i) / float(ramp))
                env[i] = g_speech + (g_gap - g_speech) * wgt

        mi = 0
        f_in = int(0.30 * SR)       # 段首音乐淡入
        f_out = int(0.40 * SR)      # 段尾音乐淡出
        nb = len(bgm_raw)
        for i in range(nT):
            v = bgm_raw[mi] * env[i]
            if i < f_in:
                v *= i / float(f_in)
            if nT - i < f_out:
                v *= (nT - i) / float(f_out)
            seg[i] = v
            mi += 1
            if mi >= nb:
                mi = 0

        # --- 旁白 ---
        for li, c in enumerate(clips):
            i0 = int(round(start[li] * SR))
            for k in range(len(c)):
                if i0 + k < nT:
                    seg[i0 + k] += c[k]

        # --- 音效 ---
        for (fn, li, off, gain) in SFX_CUES.get(pi, []):
            sfx = read_wav_f(os.path.join(SND, fn), gain)
            i0 = int(round((start[li] + off) * SR))
            for k in range(len(sfx)):
                if 0 <= i0 + k < nT:
                    seg[i0 + k] += sfx[k]
                elif i0 + k >= nT:
                    break

        # 翻页风声（段首很轻的一声）
        wh = read_wav_f(os.path.join(SND, "sfx_whoosh.wav"), 0.55)
        for k in range(len(wh)):
            if k < nT:
                seg[k] += wh[k]

        master.extend(seg)
        timeline.append({
            "dur": round(L - FADE, 3),
            "lines": [round(x, 3) for x in start],
        })
        report.append((pi, L, [round(x, 2) for x in start], round(last_end + pg["hold"], 2)))

    total = len(master) / float(SR)
    peak, g = write_wav_f(os.path.join(SND, "story_full.wav"), master)
    print("story_full.wav  total=%.1fs (%.1f min)  peak=%.3f  outgain=%.3f  size=%.1fMB" % (
        total, total / 60.0, peak, g, os.path.getsize(os.path.join(SND, "story_full.wav")) / 1048576.0))

    # 封面循环音乐：原曲降音量
    cover = read_wav_f(os.path.join(SND, "bgm_story.wav"), 0.55)
    write_wav_f(os.path.join(SND, "bgm_cover.wav"), cover)
    print("bgm_cover.wav  %.2fs" % (len(cover) / float(SR)))

    for pi, L, st, endt in report:
        print("  page %d: seg=%.2fs  lines=%s  last_end=%.2fs" % (pi, L, st, endt))

    # 写入 main.js 的 TIMELINE 区块
    js_path = os.path.join(BASE, "main.js")
    js = open(js_path, encoding="utf-8").read()
    block = "// >>> TIMELINE >>>\nvar TIMELINE = " + json.dumps({"pages": [None] + timeline}, ensure_ascii=False, indent=4) + ";\n// <<< TIMELINE <<<"
    js2, n = re.subn(r"// >>> TIMELINE >>>.*?// <<< TIMELINE <<<", lambda m: block, js, flags=re.S)
    if n != 1:
        print("WARNING: TIMELINE markers not found in main.js, skip injection")
    else:
        open(js_path, "w", encoding="utf-8").write(js2)
        print("TIMELINE injected into main.js")


if __name__ == "__main__":
    build()
