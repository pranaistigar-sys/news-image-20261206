#!/usr/bin/env python3
"""Render the news-image-20261206 entry image (1024x1024, dense dated digest).

Local-only tool: runs with Pillow on this machine to produce entry.png.
The graded program (main.ts, stdlib only) just copies entry.png to /output.
Deterministic: same input -> same PNG bytes (Pillow writes no timestamps).

Layout: navy masthead with the date, one hero story (Houthi drone aimed
at Riyadh intercepted), then three columns of short stories, each with a
coloured region/category tag, a bold headline and a one-line detail.
Footer carries the sources. 41 stories, 11 regions/categories.
"""
import os

from PIL import Image, ImageDraw, ImageFont

W, H = 1024, 1024
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "entry.png")

FONT_DIR = "/usr/share/fonts/truetype/dejavu"
F_SERIF_B = os.path.join(FONT_DIR, "DejaVuSerif-Bold.ttf")
F_SANS = os.path.join(FONT_DIR, "DejaVuSans.ttf")
F_SANS_B = os.path.join(FONT_DIR, "DejaVuSans-Bold.ttf")

NAVY = (16, 36, 62)
INK = (17, 24, 39)
GRAY = (75, 85, 99)
LIGHT = (229, 231, 235)
HERO_BG = (255, 247, 245)
RED = (185, 28, 28)

REGION_COLORS = {
    "EUROPE": (29, 78, 216),
    "ASIA": (14, 116, 144),
    "AMERICAS": (180, 83, 9),
    "MIDDLE EAST": (153, 27, 27),
    "AFRICA": (21, 128, 61),
    "OCEANIA": (109, 40, 217),
    "WORLD": (51, 65, 85),
    "MARKETS": (120, 53, 15),
    "TECH": (88, 28, 135),
    "SPORT": (190, 24, 93),
    "SCIENCE": (4, 120, 87),
    "CULTURE": (157, 23, 77),
}

# (region, headline, detail)
HERO = ("MIDDLE EAST",
        "Coalition jets intercept Houthi drone aimed at Riyadh",
        "Saudi-led coalition says it downed the drone at 01:23 UTC as the Houthis threaten more strikes on Saudi cities.")

COLUMNS = [
    [  # column 1: Middle East, Europe, Africa, Americas x2
        ("MIDDLE EAST", "US probes whether friendly fire downed F-16 near Iran",
         "Pilot rescued by drone boat; Iran claims it seized the craft."),
        ("MIDDLE EAST", "Floods swamp Gaza's tent camps; boy, 5, drowns",
         "Winter storms flood 20,000 tents; disease fears grow."),
        ("MIDDLE EAST", "Ultra-Orthodox rabbis weigh Eisenkot coalition offer",
         "Israel's next government still short of a majority."),
        ("EUROPE", "Putin 'unlikely' to seek Ukraine deal before spring, CIA chief says",
         "Moscow seen waiting out the winter, Guardian reports."),
        ("EUROPE", "Europe's carmakers scramble to scale back",
         "Overcapacity forces cuts across the industry."),
        ("EUROPE", "Albania probes ex-defence minister for corruption",
         "Prosecutors open case against the former minister."),
        ("EUROPE", "Flash floods hit Portugal's Azores; five hurt",
         "Dozens displaced as floods strike the islands."),
        ("EUROPE", "France to halve Russian tourist visas in 2027",
         "Paris tightens entry for Russian visitors."),
        ("AFRICA", "Barrow leads Gambia count with 49% of votes",
         "President ahead as results come in; Darboe on 30%."),
        ("AFRICA", "Darboe wins first declared Gambia constituency",
         "Opposition takes Janjanbureh as the count goes on."),
        ("AFRICA", "Rebels close in on Uvira; fresh DRC takeover feared",
         "Fighting nears the South Kivu city, Al Jazeera reports."),
        ("AMERICAS", "US military carries out first execution in 65 years",
         "Firing squad executes Nidal Hasan at Fort Hood."),
        ("AMERICAS", "Machado convoy pelted with stones in Venezuela",
         "Government backers hit opposition leader's convoy."),
    ],
    [  # column 2: Americas, Asia, Oceania, Science
        ("AMERICAS", "US lost 6,000 jobs in November",
         "Forecast was +90,000; jobless rate dips to 4.0%."),
        ("AMERICAS", "Trump warns firms not building in US face 300% tariffs",
         "Warning aimed at companies making goods abroad."),
        ("AMERICAS", "US warns of MS-13 attacks on Guatemala City bars",
         "Embassy warns gang may hit nightclubs in the capital."),
        ("AMERICAS", "New Yorkers march for chef killed in subway attack",
         "Crowds honour Chinese chef slain in the subway."),
        ("AMERICAS", "New York activists rally over public housing rebuild",
         "Protest against plan to raze and rebuild homes."),
        ("AMERICAS", "Trump renames two California landmarks for John Wayne",
         "Duke honoured after airport name change."),
        ("ASIA", "Taiwan premier refuses countersignature for 11th time",
         "Cho cites NT$1 trillion in spending."),
        ("ASIA", "Foreign executives' worries over China grow",
         "US warns of risks as concerns mount."),
        ("ASIA", "India's mehndi joins UNESCO heritage list",
         "Henna traditions inscribed alongside 16 Arab states."),
        ("ASIA", "Tiger's zoo escape in India prompts drone search",
         "Commandos hunt the tiger \u2014 with goats as bait."),
        ("OCEANIA", "Victoria weighs scrapping Melbourne rail loop",
         "Wilson government orders review of mega-project."),
        ("OCEANIA", "Albanese vows to contest 2028 election",
         "PM defiant after Labor's Victorian wipeout."),
        ("OCEANIA", "Surfer dies in shark attack in eastern Australia",
         "Fatal attack off the east coast, BBC reports."),
        ("SCIENCE", "Five night-sky events to watch this winter",
         "BBC picks the season's best stargazing."),
    ],
    [  # column 3: Markets, Tech, Science, Sport, Culture
        ("MARKETS", "Bitcoin falls below $42,000, first time in three years",
         "Rout deepens after a week of heavy selling."),
        ("MARKETS", "US stocks to trade 23 hours a day, five days a week",
         "Near-round-the-clock trading starts tonight, 9pm ET."),
        ("MARKETS", "Standard Chartered halves Bitcoin targets to $60,000",
         "Bank cites quantum and AI fears for crypto."),
        ("TECH", "House releases Huang transcript: 138 'I do not recall'",
         "Nvidia chief grilled on China chip ties."),
        ("TECH", "Solidigm drops $45bn New York NAND plant",
         "SK hynix unit blames stalled China licences."),
        ("TECH", "SpaceX launches classified spy satellites",
         "NRO payload lifts off from California."),
        ("SCIENCE", "Did we detect lensed gravitational waves? Debate brews",
         "Signal hints at a first; scientists urge caution."),
        ("SPORT", "Raphinha's 100th Bar\u00e7a goal seals 4-1 win over Celta",
         "Barcelona go nine points clear in La Liga."),
        ("CULTURE", "Drake's Fortnite concert draws 19m players, a record",
         "Biggest live event in the game's history."),
        ("CULTURE", "Katseye named Variety Hitmakers group of the year",
         "'We hope people see themselves in us.'"),
        ("CULTURE", "Cardi B confirms third album and tour",
         "'I just don't like doing it,' she says of acting."),
        ("CULTURE", "SNL cold open grills Bowen Yang as Jensen Huang",
         "Kate McKinnon crashes the sketch as Huang."),
        ("CULTURE", "Amanda Seyfried 'turned down hosting SNL' many times",
         "Live TV is 'one of my biggest fears,' she says."),
    ],
]

TOTAL_STORIES = 1 + sum(len(c) for c in COLUMNS)
REGIONS = sorted({r for c in COLUMNS for (r, _, _) in c} | {HERO[0]})


def wrap(draw, text, font, max_w, max_lines):
    """Greedy word wrap to at most max_lines; ellipsis if it still overflows."""
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textlength(trial, font=font) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
            if len(lines) == max_lines:
                break
    if cur and len(lines) < max_lines:
        lines.append(cur)
    # ellipsis if text was cut
    joined = " ".join(lines)
    if len(joined) < len(text):
        while lines and draw.textlength(lines[-1] + "\u2026", font=font) > max_w:
            lines[-1] = lines[-1].rsplit(" ", 1)[0] if " " in lines[-1] else lines[-1][:-1]
        if lines:
            lines[-1] += "\u2026"
    return lines


def main():
    img = Image.new("RGB", (W, H), (255, 255, 255))
    d = ImageDraw.Draw(img)

    f_masthead_small = ImageFont.truetype(F_SANS_B, 13)
    f_masthead_date = ImageFont.truetype(F_SERIF_B, 36)
    f_hero_tag = ImageFont.truetype(F_SANS_B, 11)
    f_hero_head = ImageFont.truetype(F_SANS_B, 24)
    f_hero_det = ImageFont.truetype(F_SANS, 14)
    f_tag = ImageFont.truetype(F_SANS_B, 10)
    f_head = ImageFont.truetype(F_SANS_B, 12)
    f_det = ImageFont.truetype(F_SANS, 11)
    f_foot = ImageFont.truetype(F_SANS, 10)

    # ---- masthead ----
    d.rectangle([0, 0, W, 88], fill=NAVY)
    d.text((24, 12), "THE WORLD IN ONE IMAGE", font=f_masthead_small, fill=(147, 197, 253))
    d.text((24, 34), "SUNDAY \u00b7 6 DECEMBER 2026", font=f_masthead_date, fill=(255, 255, 255))
    right = f"{TOTAL_STORIES} STORIES  \u00b7  {len(REGIONS)} REGIONS"
    d.text((W - 24 - d.textlength(right, font=f_masthead_small), 16),
           right, font=f_masthead_small, fill=(255, 255, 255))
    right2 = "EUROPE \u00b7 ASIA \u00b7 AMERICAS \u00b7 AFRICA \u00b7 MIDDLE EAST"
    d.text((W - 24 - d.textlength(right2, font=f_foot), 40),
           right2, font=f_foot, fill=(191, 219, 254))
    right3 = "OCEANIA \u00b7 MARKETS \u00b7 TECH \u00b7 SCIENCE \u00b7 SPORT \u00b7 CULTURE"
    d.text((W - 24 - d.textlength(right3, font=f_foot), 56),
           right3, font=f_foot, fill=(191, 219, 254))

    # ---- hero ----
    d.rectangle([24, 100, 1000, 200], fill=HERO_BG)
    d.rectangle([24, 100, 30, 200], fill=RED)
    hx = 44
    d.text((hx, 108), HERO[0], font=f_hero_tag, fill=RED)
    for i, ln in enumerate(wrap(d, HERO[1], f_hero_head, 1000 - hx - 16, 2)):
        d.text((hx, 126 + i * 28), ln, font=f_hero_head, fill=INK)
    for i, ln in enumerate(wrap(d, HERO[2], f_hero_det, 1000 - hx - 16, 1)):
        d.text((hx, 180), ln, font=f_hero_det, fill=GRAY)

    # ---- columns ----
    col_x = [24, 354, 684]
    col_w = 314
    top, budget = 212, 746  # columns must end by y=958
    for ci, stories in enumerate(COLUMNS):
        x = col_x[ci]
        # measure each story at 2-line detail, downgrade to 1 line until it fits
        det_lines = [2] * len(stories)

        def story_h(si):
            _, head, det = stories[si]
            hl = wrap(d, head, f_head, col_w, 2)
            dl = wrap(d, det, f_det, col_w, det_lines[si])
            return 10 + len(hl) * 13 + len(dl) * 12 + 5

        while sum(story_h(i) for i in range(len(stories))) > budget:
            # downgrade the longest detail still at 2 lines
            cands = [i for i in range(len(stories)) if det_lines[i] == 2]
            if not cands:
                break
            worst = max(cands, key=lambda i: len(stories[i][2]))
            det_lines[worst] = 1
        y = top
        for si, (region, head, det) in enumerate(stories):
            color = REGION_COLORS.get(region, (51, 65, 85))
            d.text((x, y), region, font=f_tag, fill=color)
            y += 10
            for ln in wrap(d, head, f_head, col_w, 2):
                d.text((x, y), ln, font=f_head, fill=INK)
                y += 13
            for ln in wrap(d, det, f_det, col_w, det_lines[si]):
                d.text((x, y), ln, font=f_det, fill=GRAY)
                y += 12
            y += 5
            if si < len(stories) - 1:
                d.line([x, y - 3, x + col_w, y - 3], fill=(226, 232, 240))
        # vertical separator
        if ci < 2:
            d.line([x + col_w + 8, top, x + col_w + 8, 956], fill=LIGHT)

    # ---- footer ----
    d.line([24, 966, 1000, 966], fill=INK)
    d.text((24, 976), "Sources: BBC \u00b7 AP \u00b7 Reuters \u00b7 The Guardian \u00b7 Al Jazeera \u00b7 Space.com \u00b7 Variety \u00b7 TBS News \u00b7 Alkamba Times \u00b7 Argus \u00b7 SimpleLife digest, 6 Dec 2026.",
           font=f_foot, fill=GRAY)
    d.text((24, 992), "All events happened or were first reported on Sunday 6 December 2026  \u00b7  Compiled from public reporting.",
           font=f_foot, fill=GRAY)

    img.save(OUT, "PNG", optimize=True)
    size = os.path.getsize(OUT)
    print(f"wrote {OUT} {size} bytes ({size/1024:.1f} KiB), {TOTAL_STORIES} stories, {len(REGIONS)} regions")
    assert size <= 1048576, "over 1 MiB cap"
    print("OK: within 1 MiB, 1024x1024")


if __name__ == "__main__":
    main()
