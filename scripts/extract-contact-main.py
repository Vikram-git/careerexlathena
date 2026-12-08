from pathlib import Path
import re

html = Path("design/ref/exlathena/pages/contact.html").read_text(errors="ignore")
# Find page-hero through end of FAQ-ish content
start = html.find('class="page-hero"')
end = html.find("<footer")
chunk = html[start:end] if start >= 0 else html
Path("design/ref/exlathena/pages/contact-main.fragment.html").write_text(chunk)
print("wrote", len(chunk), "chars")
# print a cleaned outline
text = re.sub(r"<script[\s\S]*?</script>", "", chunk, flags=re.I)
text = re.sub(r"<style[\s\S]*?</style>", "", text, flags=re.I)
# keep tags of interest
for m in re.finditer(
    r"<(h[1-4]|p|label|option|summary|a|button|li)([^>]*)>([\s\S]*?)</\1>",
    text,
    re.I,
):
    tag = m.group(1).lower()
    inner = re.sub(r"<[^>]+>", " ", m.group(3))
    inner = re.sub(r"\s+", " ", inner).strip()
    if 2 < len(inner) < 260:
        print(f"{tag}: {inner}")
