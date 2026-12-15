import argparse, hashlib, json, re, zipfile
import sys
from pathlib import Path
from html.parser import HTMLParser
from xml.etree import ElementTree as ET
from pypdf import PdfReader

class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        self.parts.append(data)

parser = argparse.ArgumentParser()
sys.stdout.reconfigure(encoding="utf-8")
parser.add_argument("source")
parser.add_argument("output")
args = parser.parse_args()
source, output = Path(args.source), Path(args.output)
output.mkdir(parents=True, exist_ok=True)
units = []
metadata = {}
if source.suffix.lower() == ".pdf":
    pdf = PdfReader(source)
    metadata = dict(pdf.metadata or {})
    for i, page in enumerate(pdf.pages):
        units.append({"id": i+1, "text": page.extract_text() or ""})
else:
    with zipfile.ZipFile(source) as archive:
        container = ET.fromstring(archive.read("META-INF/container.xml"))
        opf = next(x.attrib["full-path"] for x in container.iter() if x.tag.endswith("rootfile"))
        root = ET.fromstring(archive.read(opf))
        base = Path(opf).parent
        items = {x.attrib["id"]: x.attrib for x in root.iter() if x.tag.endswith("}item")}
        metadata = {x.tag.split("}")[-1]: x.text for x in root.iter() if x.tag.split("}")[-1] in ["title","creator","publisher","language","identifier"]}
        for x in root.iter():
            if x.tag.endswith("itemref"):
                item = items[x.attrib["idref"]]
                path = (base / item["href"]).as_posix()
                text = Text()
                text.feed(archive.read(path).decode("utf-8"))
                units.append({"id": path, "text": "\n".join(s.strip() for s in text.parts if s.strip())})
        cover_id = next((x.attrib.get("content") for x in root.iter() if x.attrib.get("name") == "cover"), None)
        if cover_id in items:
            item = items[cover_id]
            cover = base / item["href"]
            (output / ("cover" + cover.suffix)).write_bytes(archive.read(cover.as_posix()))
result = {"sha256": hashlib.sha256(source.read_bytes()).hexdigest(), "metadata": metadata, "units": units}
(output / "corpus.json").write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
(output / "fulltext.txt").write_text("\n\n".join(f"=== {u['id']} ===\n{u['text']}" for u in units), encoding="utf-8")
print(json.dumps({"metadata":metadata, "units":len(units), "characters":sum(len(u["text"]) for u in units), "empty":sum(not u["text"].strip() for u in units)}, ensure_ascii=False))
for u in units[:12]:
    print(str(u["id"]) + " " + u["text"][:900].replace("\n", " "))
