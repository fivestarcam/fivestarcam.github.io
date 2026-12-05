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

# name -> snapshot flags (each renders the 1440 x 920 main window unless it says otherwise)
SHOTS = {
    "song": ["--audio-demo"],
    "meter": ["--meter-popover", "--meter", "7/8", "--demo-song"],
    "cycle": ["--starter", "1", "--cycle-open", "--circle-mode", "1"],
    "groove78": ["--starter", "0"],
    "newsong": [],
    "tempo": ["--tempo-demo"],
    "mixer": ["--audio-demo", "--drawer-full"],
    "export": ["--audio-demo", "--export-dialog"],
}

# output name -> (shot, crop box (left, top, right, bottom) or None, widths to write)
CROPS = {
    "hero": ("song", None, [1440, 960]),
    "meters": ("meter", (352, 72, 800, 528), [448]),
    "cycles": ("cycle", (0, 366, 1440, 884), [1200]),
    "circle": ("groove78", (1098, 368, 1440, 884), [342]),
    "seed": ("groove78", (0, 282, 1094, 620), [1094]),
    "riffs": ("song", (0, 56, 1440, 400), [1200]),
    "tempo": ("tempo", (0, 56, 1440, 200), [1200]),
    "mixer": ("mixer", (0, 56, 1440, 885), [1000]),
    "export": ("export", (416, 206, 1026, 476), [610]),
    "starter": ("newsong", (312, 402, 788, 848), [476]),
}


def find_binary():
    for b in CANDIDATE_BINARIES:
        if b.exists():
            return b
    sys.exit("MeterForge binary not found; edit CANDIDATE_BINARIES at the top of this script")


def render():
    binary = find_binary()
    WORK.mkdir(parents=True, exist_ok=True)
    settings = WORK / "settings"
    settings.mkdir(exist_ok=True)
    for name, flags in SHOTS.items():
        out = WORK / f"{name}.png"
        cmd = [str(binary), "--snapshot", str(out), "--settings-dir", str(settings)] + flags
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        print(name, res.stdout.strip().splitlines()[-1:] or res.returncode)


def save_webp(im, path, quality=84):
    im.save(path, "WEBP", quality=quality, method=6)
    print("wrote", path.relative_to(SITE), im.size, f"{path.stat().st_size // 1024} KB")


def build_screens():
    IMG.mkdir(parents=True, exist_ok=True)
    for out, (shot, box, widths) in CROPS.items():
        im = Image.open(WORK / f"{shot}.png").convert("RGB")
        if box:
            im = im.crop(box)
        for i, w in enumerate(widths):
            scaled = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            suffix = "" if i == 0 else f"-{w}"
            save_webp(scaled, IMG / f"{out}{suffix}.webp")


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

    shot = Image.open(WORK / "song.png").convert("RGB").crop((0, 0, 1100, 920))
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
