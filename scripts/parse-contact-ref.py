from pathlib import Path
import re

html = Path("design/ref/exlathena/pages/contact.html").read_text(errors="ignore")
for pat in [
    "page-hero",
    "contact",
    "form",
    "locations",
    "faq",
    "Direct",
    "Request",
    "Interest",
    "Mercu",
    "Chennai",
    "Mumbai",
    "expect",
]:
    print(pat, html.lower().count(pat.lower()))

print("---classes---")
classes = sorted(set(re.findall(r'class="([^"]+)"', html)))
for c in classes:
    if any(
        k in c
        for k in (
            "contact",
            "page",
            "form",
            "hero",
            "faq",
            "loc",
            "card",
            "tab",
            "aside",
            "grid",
        )
    ):
        print(c)

print("---text---")
texts = re.findall(r">([^<]{6,180})<", html)
seen = set()
for t in texts:
    t = re.sub(r"\s+", " ", t).strip()
    if not t or t in seen:
        continue
    if any(
        k in t.lower()
        for k in (
            "demo",
            "expect",
            "kuala",
            "chennai",
            "mumbai",
            "linkedin",
            "workshop",
            "interest",
            "direct",
            "location",
            "faq",
            "happen",
            "phone",
            "email",
            "name",
            "company",
            "message",
            "submit",
            "mercu",
            "call",
            "+60",
            "+91",
        )
    ):
        seen.add(t)
        print(t[:180])
