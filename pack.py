"""Only the licensed, offline single-page game and its start card."""
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import sha256
from pathlib import Path
import re,json
root=Path("dist")
html=root/"start.html"
payload=html.read_bytes()
m=re.search(rb"globalThis\.ArcadeAssets=(\{.*?\});\s*</script>",payload,re.S)
assert m,"No offline asset pack"
data=json.loads(m.group(1))
assert not data["diagnostic"] and not data["partial"]
assert set(data["fighters"])==set("deepseek claude grok kimi chatgpt gemini qwen glm".split())
note=Path("START-HERE.txt").read_text(encoding="utf-8")
path=root/"LanternBout-2D-V2.2.1-Offline.zip"
with ZipFile(path,"w",ZIP_DEFLATED,compresslevel=8) as z:
    z.write(html,"start.html")
    z.writestr("START-HERE.txt",note)
with ZipFile(path) as z:
    assert z.testzip() is None and z.read("start.html")==payload
assert path.stat().st_size<19.6*1024*1024, (path,path.stat().st_size)
for p in (html,path):print(p.name,p.stat().st_size,sha256(p.read_bytes()).hexdigest())
