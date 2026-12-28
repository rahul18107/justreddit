"""Render the original PaidReply motion graphic. Requires Pillow and FFmpeg."""

from functools import lru_cache
from pathlib import Path
import shutil
import subprocess

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "videos"
W, H, FPS, DURATION = 1280, 720, 30, 20
BG, PANEL, LINE = "#090909", "#121212", "#303030"
WHITE, MUTED, DIM, ACCENT = "#f5f2ed", "#a3a3a3", "#686868", "#ff6b3d"
FONTS = Path("C:/Windows/Fonts")


@lru_cache(maxsize=None)
def font(size, style="regular"):
    names = {"regular": "segoeui.ttf", "bold": "segoeuib.ttf", "serif": "georgia.ttf"}
    return ImageFont.truetype(str(FONTS / names[style]), size)


def ease(value):
    value = max(0, min(1, value))
    return 1 - (1 - value) ** 4


def text(d, xy, content, size=20, fill=WHITE, style="regular", anchor=None):
    d.text(xy, content, font=font(size, style), fill=fill, anchor=anchor)


def box(d, rect, fill=PANEL, radius=18, outline=LINE):
    d.rounded_rectangle(tuple(round(v) for v in rect), radius, fill, outline, width=1)


def check(d, x, y, progress=1, color=WHITE, size=12):
    points = [(x - size * .55, y), (x - size * .1, y + size * .45), (x + size * .65, y - size * .5)]
    if progress <= .4:
        a, b = points[:2]
        p = progress / .4
        d.line([a, (a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p)], fill=color, width=3)
    else:
        d.line(points[:2], fill=color, width=3)
        a, b = points[1:]
        p = min(1, (progress - .4) / .6)
        d.line([a, (a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p)], fill=color, width=3)


def pill(d, x, y, label, active=False):
    width = d.textlength(label, font=font(17)) + 30
    box(d, (x, y, x + width, y + 35), "#24201c" if active else "#1b1b1b", 17, "#594238" if active else LINE)
    text(d, (x + 15, y + 5), label, 17, ACCENT if active else MUTED)
    return width


def avatar(d, x, y, initials, radius=25):
    d.ellipse((x-radius, y-radius, x+radius, y+radius), fill="#252525", outline="#454545")
    text(d, (x, y-1), initials, 16, WHITE, "bold", "mm")


def arrow(d, start, end, progress):
    x, y = start
    ex, ey = end
    d.line((x, y, ex, ey), fill=LINE, width=1)
    px, py = x + (ex-x) * progress, y + (ey-y) * progress
    d.ellipse((px-4, py-4, px+4, py+4), fill=ACCENT)


def cursor(d, x, y, click=False):
    d.polygon([(x, y), (x+2, y+27), (x+9, y+20), (x+15, y+31), (x+21, y+28), (x+15, y+17), (x+25, y+16)], fill=WHITE, outline=BG, width=2)
    if click:
        d.ellipse((x-13, y-13, x+13, y+13), outline=ACCENT, width=2)


def scene(index, t):
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    # An airy, fixed frame holds the four moving product moments together.
    box(d, (48, 34, 84, 70), BG, 9, "#464646")
    text(d, (66, 51), "PR", 14, WHITE, "bold", "mm")
    text(d, (96, 42), "PaidReply", 19, WHITE, "bold")
    text(d, (1230, 49), "SAMPLE WALKTHROUGH", 13, MUTED, anchor="rm")
    d.line((48, 90, 1232, 90), fill="#202020")

    title_y = 158 + 16 * (1-ease(t / .8))
    titles = ["Your brief. A disclosed placement.", "The right creators, connected.", "Their voice. Partnership disclosed.", "48 hours live. Creator paid."]
    text(d, (640, title_y), titles[index], 47, WHITE, "serif", "mm")
    labels = ["01 / NOTHING CHARGED UPFRONT", "02 / ONE PLACEMENT PER CREATOR", "03 / ONE EXISTING THREAD", "04 / CONFIRM DELIVERY"]
    text(d, (640, 219), labels[index], 13, MUTED, anchor="mm")
    lift = 30 * (1-ease((t-.15) / .8))
    layer = Image.new("RGB", (W, H), BG)
    c = ImageDraw.Draw(layer)

    if index == 0:
        box(c, (330, 278, 950, 575))
        text(c, (362, 303), "Sample brief", 17, MUTED)
        text(c, (362, 340), "Answer an existing thread.", 25, WHITE, "bold")
        pill(c, 362, 391, "Target subreddit", True)
        pill(c, 552, 391, "Existing thread")
        c.line((362, 450, 918, 450), fill=LINE)
        text(c, (362, 473), "$50", 35, WHITE, "bold")
        text(c, (454, 490), "2 placements", 18, MUTED)
        funded = t > 2.8
        box(c, (716, 479, 918, 531), WHITE, 26, WHITE)
        text(c, (817, 504), "Brief ready" if funded else "Prepare brief", 17, BG, "bold", "mm")
        p = ease((t-1.4)/1.2)
        cursor(c, 980-115*p, 580-65*p, 2.7 < t < 2.95)
        if funded:
            c.ellipse((887, 308, 911, 332), fill="#252525")
            check(c, 899, 320, ease((t-2.8)/.3), size=9)

    elif index == 1:
        # Traveling signals and staggered cards communicate the matching step.
        box(c, (184, 362, 352, 485), "#161616")
        text(c, (268, 403), "Your brief", 22, WHITE, "bold", "mm")
        text(c, (268, 445), "2 placements / $50", 15, MUTED, anchor="mm")
        arrow(c, (352, 397), (545, 353), (t*.5) % 1)
        arrow(c, (352, 450), (545, 498), (t*.5+.5) % 1)
        for j, (name, sub, karma, initials) in enumerate([
            ("Vetted creator", "Target subreddit", "Illustration only", "C"),
            ("Vetted creator", "Target subreddit", "Illustration only", "C"),
        ]):
            offset = 24 * (1-ease((t-.3-j*.25)/.9))
            y = 294+j*145+offset
            box(c, (545, y, 1095, y+120))
            avatar(c, 595, y+47, initials)
            text(c, (638, y+24), name, 22, WHITE, "bold")
            text(c, (638, y+56), karma, 14, MUTED)
            text(c, (638, y+81), "Creator: 95% posts / 80% comments", 15, MUTED)
            if t > 1.4+j*.6:
                c.ellipse((1036, y+38, 1064, y+66), fill="#292929")
                check(c, 1050, y+52, ease((t-1.4-j*.6)/.4), size=10)

    elif index == 2:
        box(c, (300, 278, 980, 577))
        avatar(c, 350, 323, "s1", 20)
        text(c, (386, 298), "Existing thread", 21, WHITE, "bold")
        text(c, (386, 331), "Illustration / creator's own account", 15, MUTED)
        text(c, (336, 379), "Paid partnership: I’m working with this brand.", 22, WHITE, "bold")
        for j, width in enumerate([558, 514, 385]):
            p = ease((t-.6-j*.28)/1.1)
            if p > 0:
                c.rounded_rectangle((336, 435+j*20, 336+width*p, 441+j*20), 3, fill="#424242" if j == 0 else "#2d2d2d")
        c.line((336, 512, 944, 512), fill=LINE)
        text(c, (341, 531), "↑", 22, ACCENT, "bold")
        text(c, (370, 534), "Disclosed placement", 17, WHITE)
        text(c, (610, 534), "Charged on go-live", 15, MUTED)
        if t > 2:
            pill(c, 810, 528, "Published", True)

    else:
        box(c, (208, 290, 606, 569))
        box(c, (634, 290, 1072, 569))
        text(c, (240, 315), "DELIVERY", 13, MUTED)
        text(c, (240, 352), "2 placements / 48h live", 24, WHITE, "bold")
        for j, label in enumerate(["Placement 1 / verified", "Placement 2 / verified"]):
            y = 414+j*64
            box(c, (240, y, 574, y+48), "#181818", 9)
            text(c, (257, y+11), label, 17, MUTED)
            check(c, 550, y+24, ease((t-.6-j*.3)/.5), size=10)
        text(c, (670, 315), "CREATOR PAYOUT", 13, MUTED)
        text(c, (670, 348), "95% / 80%", 58, WHITE, "serif")
        text(c, (674, 431), "After the 48-hour delivery check.", 18, MUTED)
        c.rounded_rectangle((674, 485, 1032, 493), 4, fill="#303030")
        fill = 340*ease((t-.5)/1.5)
        if fill > 8:
            c.rounded_rectangle((674, 485, 674+fill, 493), 4, fill=WHITE)
        text(c, (674, 516), "Posts / comments", 15, WHITE)
        text(c, (1032, 516), "Platform 5% / 20%", 15, MUTED, anchor="ra")
        text(c, (640, 592), "Charged on go-live / Automatic full refund if removed inside 48h", 14, MUTED, anchor="mm")

    im.paste(layer.crop((0, 260, W, 610)), (0, 260+round(lift)))
    d = ImageDraw.Draw(im)
    # Four quiet progress marks, built into the film rather than page copy.
    for j, label in enumerate(["Brief", "Match", "Publish", "Payout"]):
        x = 358+j*150
        d.rounded_rectangle((x, 640, x+114, 643), 1, fill="#2b2b2b")
        progress = 1 if j < index else min(1, t/5) if j == index else 0
        if progress > 0:
            d.rounded_rectangle((x, 640, x+max(2, 114*progress), 643), 1, fill=WHITE)
        text(d, (x+57, 663), label, 14, WHITE if j == index else DIM, anchor="mm")
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise SystemExit("FFmpeg is required to render the explainer.")
    scene(0, 1.4).save(OUT / "how-it-works-poster.jpg", quality=92)
    command = [ffmpeg, "-y", "-loglevel", "error", "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(OUT / "how-it-works.mp4")]
    encoder = subprocess.Popen(command, stdin=subprocess.PIPE)
    try:
        for frame in range(FPS * DURATION):
            seconds = frame / FPS
            index, local = min(3, int(seconds / 5)), seconds % 5
            image = scene(index, local)
            # A short dissolve joins the moving scenes, including the loop seam.
            if local > 4.55:
                blend = (local-4.55)/.45
                image = Image.blend(image, scene((index+1) % 4, 0), blend)
            encoder.stdin.write(image.tobytes())
            if frame % (FPS*5) == 0:
                print(f"Rendered scene {index+1}/4", flush=True)
    finally:
        encoder.stdin.close()
    if encoder.wait() != 0:
        raise SystemExit("Video encoding failed.")
    print(f"Saved {OUT / 'how-it-works.mp4'}", flush=True)


if __name__ == "__main__":
    main()
