#!/usr/bin/env python3
"""Extract full contact page structure from live HTML for porting."""
from pathlib import Path
import re
import json
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "design/ref/exlathena"
REF.mkdir(parents=True, exist_ok=True)
html_path = REF / "pages/contact.html"

# Refresh from live if possible
try:
    with urllib.request.urlopen("https://www.exlathena.com/contact", timeout=20) as r:
        html_path.write_bytes(r.read())
        print("downloaded", html_path.stat().st_size)
except Exception as e:
    print("download failed, using cache:", e)

html = html_path.read_text(errors="ignore")

# Save main content between page-hero and footer
start = html.find('class="page-hero"')
# include opening tag
start = html.rfind("<", 0, start)
end = html.lower().find("<footer")
chunk = html[start:end] if start >= 0 and end > start else html
frag = REF / "pages/contact-main.fragment.html"
frag.write_text(chunk)
print("fragment", len(chunk))

# Extract SVG maps
svgs = re.findall(r"(<svg[\s\S]*?</svg>)", chunk, re.I)
for i, svg in enumerate(svgs):
    p = REF / f"pages/contact-map-{i}.svg"
    # wrap if needed
    p.write_text(svg)
    print("svg", i, len(svg))

# Extract form attributes
form = re.search(r"<form([\s\S]*?)</form>", chunk, re.I)
if form:
    attrs = form.group(1).split(">")[0]
    print("FORM_ATTRS", attrs[:300])
    fields = re.findall(
        r'<(input|select|textarea)([^>]*)(?:/>|>([\s\S]*?)</\1>)',
        form.group(0),
        re.I,
    )
    for f in fields:
        print("FIELD", f[0], f[1][:160].replace("\n", " "))

# Location tabs markup
for m in re.finditer(r'class="([^"]*loc[^"]*)"', chunk):
    print("LOC_CLASS", m.group(1))

# Download CSS if needed
css_urls = sorted(set(re.findall(r'href="([^"]+\.css[^"]*)"', html)))
print("CSS", css_urls)
for u in css_urls:
    if u.startswith("/"):
        u = "https://www.exlathena.com" + u
    if not u.startswith("http"):
        continue
    name = u.split("/")[-1].split("?")[0] or "styles.css"
    try:
        with urllib.request.urlopen(u, timeout=20) as r:
            (REF / "css" / name).write_bytes(r.read())
            print("css saved", name)
    except Exception as e:
        print("css fail", u, e)

# Pull contact-related CSS rules
css = (REF / "css/styles.css").read_text(errors="ignore") if (REF / "css/styles.css").exists() else ""
keys = [
    ".page-hero",
    ".form",
    ".form-row",
    ".form-note",
    ".loc-",
    ".contact-map",
    ".faq",
    ".panel",
    ".split",
    ".section",
    ".container",
    ".eyebrow",
    ".btn-primary",
    ".spark",
    ".stars",
]
# dump matched blocks roughly
out = []
for key in keys:
    for m in re.finditer(re.escape(key) + r"[^{]*\{[^}]*\}", css):
        out.append(m.group(0))
    # also multi-line with nested? skip
(REF / "pages/contact-related.css").write_text("\n\n".join(out))
print("css rules", len(out))

# JS files
js_urls = sorted(set(re.findall(r'src="([^"]+\.js[^"]*)"', html)))
print("JS", js_urls)
