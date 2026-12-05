#!/usr/bin/env python3
"""Rebuild the site's screenshots, icons and social image from the MeterForge app.

Optional: the site works without ever running this. Use it when the app's look changes
and you want fresh screenshots.

    python3 tools/make-images.py            # render new snapshots, then rebuild everything
    python3 tools/make-images.py --no-render # rebuild from the PNGs already in the work folder

Needs Python 3 with Pillow (pip3 install pillow) and a developer build of MeterForge
(the --snapshot command is only in builds made with MF_DEV_TOOLS on).
"""
import argparse
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SITE = Path(__file__).resolve().parent.parent
# the app repo, expected next to this site folder (or set MF_APP_REPO)
APP_REPO = Path(os.environ.get("MF_APP_REPO", SITE.parent / "MeterForge"))
CANDIDATE_BINARIES = [
    APP_REPO / "build/MeterForge_artefacts/Release/MeterForge.app/Contents/MacOS/MeterForge",
    Path("/Applications/MeterForge.app/Contents/MacOS/MeterForge"),
]
WORK = Path(tempfile.gettempdir()) / "meterforge-site-shots"
IMG = SITE / "assets" / "img"
ICONS = SITE / "assets" / "icons"

# name -> snapshot flags. Each is rendered twice, once per theme (--theme dark|light), as
# <name>-dark.png and <name>-light.png. The main window is 1440 x 920 unless --size says otherwise.
THEMES = ("dark", "light")
SHOTS = {
    "song": ["--audio-demo"],
    "bank": ["--audio-demo", "--riff-bank"],
    "meter": ["--meter-popover", "--meter", "7/8", "--demo-song"],
    "cycle": ["--starter", "1", "--cycle-open", "--circle-mode", "1"],
    "groove78": ["--starter", "0"],
    "newsong": [],
    "tempo": ["--tempo-demo"],
    "mixer": ["--audio-demo", "--drawer-full"],
    "export": ["--audio-demo", "--export-dialog"],
    "seedmenu": ["--seed-menu"],
    # the docked Seed panel with a tribute style chosen (18 is the Meshuggah style; the index is the row in seedStyleInfo in the app's PatternLibrary.cpp)
    "seedpanel": ["--audio-demo", "--seed-panel", "--seed-style", "18"],
    "hotkeys": ["--hotkeys", "--size", "1100x640", "--select", "seed"],
}

# Every image becomes up to four files, so each visitor gets the one that suits them:
#   <name>.webp          desktop, dark         <name>-light.webp          desktop, light
#   <name>-m.webp        phone crop, dark      <name>-m-light.webp        phone crop, light
# The phone crops are wider parts of the same screen (see PHONE_MAX_W below). The page picks between them with <picture> (see index.html).
#
# name -> dict(shot, box = crop (left, top, right, bottom) or None, widths = output widths,
#              phone = crop box for the phone version, or a list of boxes stacked top to bottom, or None)
# Phone crops are wide on purpose: each keeps the whole area a feature section talks about (lane names,
# headers, the controls above and beside it) and is scaled down to at most PHONE_MAX_W pixels wide.
# Where the full screenshot already reads at phone width (or cannot be cropped without losing the point),
# phone is None and the page uses the desktop file; tap-to-enlarge shows the detail.
PHONE_MAX_W = 760
IMAGES = {
    # most of the window: transport, arrangement, both riff tracks, Seed row and the step grid (circle view cropped)
    "hero":    dict(shot="song", box=None, widths=[1440, 960], phone=(0, 0, 1100, 860)),
    "meters":  dict(shot="meter", box=(352, 72, 800, 528), widths=[448], phone=None),
    # bar header, the 23-step cycle lane and the drum lanes, with the Seed row above
    "cycles":  dict(shot="cycle", box=(0, 326, 1440, 884), widths=[1200], phone=(0, 326, 1100, 664)),
    "circle":  dict(shot="groove78", box=(1098, 326, 1440, 884), widths=[342], phone=None),
    # the Seed button in the transport bar and the docked Seed panel (style, Seed button, density, style gallery);
    # the phone crop is just the panel
    "seed":    dict(shot="seedpanel", box=(500, 0, 1440, 920), widths=[940], phone=(1068, 56, 1440, 900)),
    # section strip, tempo lane and both riff tracks with their headers and clips
    "riffs":   dict(shot="song", box=(0, 56, 1440, 400), widths=[1200], phone=(0, 56, 860, 400)),
    # the whole Riff bank panel, header to Insert button
    "bank":    dict(shot="bank", box=(0, 0, 1440, 920), widths=[1200], phone=(1036, 56, 1440, 920)),
    "tempo":   dict(shot="tempo", box=(0, 56, 1440, 200), widths=[1200], phone=(0, 56, 1100, 200)),
    # the whole mixer is used at phone width too (a cut-down mixer hides the point)
    "mixer":   dict(shot="mixer", box=(0, 56, 1440, 885), widths=[1000], phone=None),
    "export":  dict(shot="export", box=(416, 206, 1026, 476), widths=[610], phone=None),
    "starter": dict(shot="newsong", box=(290, 358, 806, 850), widths=[516], phone=None),
    "hotkeys": dict(shot="hotkeys", box=(20, 14, 1081, 626), widths=[1000], phone=None),
    "seedmenu": dict(shot="seedmenu", box=None, widths=[420], phone=None),
}


def find_binary():
    for b in CANDIDATE_BINARIES:
        if b.exists():
            return b
    sys.exit("MeterForge binary not found; edit CANDIDATE_BINARIES at the top of this script")


def render():
    binary = find_binary()
    WORK.mkdir(parents=True, exist_ok=True)
    for name, flags in SHOTS.items():
        for theme in THEMES:
            out = WORK / f"{name}-{theme}.png"
            out.unlink(missing_ok=True)  # never crop a stale picture if this render fails
            # a fresh settings folder every time, so one shot's saved state (such as the Riff bank
            # panel being open) never leaks into the next
            with tempfile.TemporaryDirectory() as settings:
                cmd = [str(binary), "--snapshot", str(out), "--settings-dir", settings, "--theme", theme] + flags
                res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
            print(name, theme, res.stdout.strip().splitlines()[-1:] or res.returncode)
            if res.returncode != 0 or not out.exists() or out.stat().st_size == 0:
                sys.exit(f"Snapshot failed for {name} ({theme}), exit code {res.returncode}:\n{res.stderr.strip()[-500:]}")


def save_webp(im, path, quality=82):
    im.save(path, "WEBP", quality=quality, method=6)
    print("wrote", path.relative_to(SITE), im.size, f"{path.stat().st_size // 1024} KB")


def resized(im, w):
    return im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def stacked(parts):
    """Stack crops top to bottom (used to cut the middle out of a tall strip)."""
    out = Image.new("RGB", (parts[0].width, sum(p.height for p in parts)))
    y = 0
    for p in parts:
        out.paste(p, (0, y))
        y += p.height
    return out


def build_screens():
    IMG.mkdir(parents=True, exist_ok=True)
    for name, spec in IMAGES.items():
        for theme in THEMES:
            tail = "-light" if theme == "light" else ""
            full = Image.open(WORK / f"{spec['shot']}-{theme}.png").convert("RGB")
            im = full.crop(spec["box"]) if spec["box"] else full
            for i, w in enumerate(spec["widths"]):
                extra = "" if i == 0 else f"-{w}"
                save_webp(resized(im, w), IMG / f"{name}{extra}{tail}.webp")
            ph = spec["phone"]
            if ph:
                boxes = ph if isinstance(ph, list) else [ph]
                pim = stacked([full.crop(b) for b in boxes])
                if pim.width > PHONE_MAX_W:
                    pim = resized(pim, PHONE_MAX_W)
                save_webp(pim, IMG / f"{name}-m{tail}.webp")


def icon_square(size, background=None):
    """The app icon with the macOS margin trimmed off, at `size` pixels."""
    src = Image.open(APP_REPO / "assets/icon/icon.png").convert("RGBA")
    m = round(src.width * 100 / 1024)
    src = src.crop((m, m, src.width - m, src.height - m)).resize((size, size), Image.LANCZOS)
    if background:
        bg = Image.new("RGBA", src.size, background)
        bg.alpha_composite(src)
        return bg
    return src


def build_icons():
    ICONS.mkdir(parents=True, exist_ok=True)
    svg = (APP_REPO / "assets/meterforge-icon.svg").read_text()
    svg = svg.replace('width="1024" height="1024" viewBox="0 0 1024 1024"', 'width="824" height="824" viewBox="100 100 824 824"', 1)
    (ICONS / "favicon.svg").write_text(svg)
    icon_square(48).save(SITE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    icon_square(180, "#0f1013").convert("RGB").save(ICONS / "apple-touch-icon.png", optimize=True)
    for s in (192, 512):
        icon_square(s).save(ICONS / f"icon-{s}.png", optimize=True)
    icon_square(96).save(ICONS / "logo-96.png", optimize=True)
    icon_square(256).save(ICONS / "logo-256.png", optimize=True)
    print("wrote icons")


def font(size, weight=b"Bold", mono=False):
    path = "/System/Library/Fonts/SFNSMono.ttf" if mono else "/System/Library/Fonts/SFNS.ttf"
    f = ImageFont.truetype(path, size)
    try:
        f.set_variation_by_name(weight)
    except Exception:
        pass
    return f


def rounded(im, r):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255)
    out = im.convert("RGBA")
    out.putalpha(mask)
    return out


def build_og():
    W, H = 1200, 630
    og = Image.new("RGBA", (W, H), "#0f1013")
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((620, -120, 1400, 640), fill=(255, 90, 31, 46))
    og.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))

    shot = Image.open(WORK / "song-dark.png").convert("RGB").crop((0, 0, 1100, 920))
    shot = shot.resize((round(shot.width * 0.62), round(shot.height * 0.62)), Image.LANCZOS)
    shot = rounded(shot, 14)
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((560, 86, 560 + shot.width, 86 + shot.height), 14, fill=(0, 0, 0, 200))
    og.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(24)))
    og.alpha_composite(shot, (548, 70))

    d = ImageDraw.Draw(og)
    og.alpha_composite(icon_square(112), (64, 72))
    d.text((64, 214), "MeterForge", font=font(76, b"Heavy"), fill="#e6e8ee")
    d.text((66, 310), "Odd-meter drum programmer", font=font(32, b"Semibold"), fill="#e6e8ee")
    d.text((66, 352), "for metal, djent and beyond.", font=font(32, b"Semibold"), fill="#8b919e")
    label, lf = "COMING SOON  ·  MAC + WINDOWS", font(19, b"Bold", mono=True)
    tw = d.textlength(label, font=lf)
    d.rounded_rectangle((66, 430, 66 + tw + 48, 480), 25, fill="#ff5a1f")
    d.text((90, 455), label, font=lf, fill="#0b0c0f", anchor="lm")
    d.text((66, 548), "7/8 as 2+2+3  ·  23-step cycles", font=font(18, b"Medium", mono=True), fill="#8b919e")
    og.convert("RGB").save(IMG / "og-image.jpg", quality=88, optimize=True, progressive=True)
    print("wrote og-image.jpg")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-render", action="store_true", help="reuse the snapshots already in the work folder")
    ap.add_argument("--work", help="folder for the raw snapshots (default: a folder in the system temp folder)")
    a = ap.parse_args()
    if a.work:
        WORK = Path(a.work)
    if not a.no_render:
        render()
    build_screens()
    build_icons()
    build_og()
