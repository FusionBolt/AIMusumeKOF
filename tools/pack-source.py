from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root=Path.cwd()
out=root/"dist"/"LanternBout-2D-V2.2-Source.zip"
files=[root/n for n in ("build.py","pack.py","README.md","SOURCE-BUILD.txt","package.json")]
files.extend((root/"src").glob("*"))
files.extend((root/"tests").glob("*.cjs"))
files.extend(p for p in (root/"tools").glob("*") if p.is_file())
files.extend([root/"assets"/"midnight-lantern-terminal.webp",root/"qa"/"recipe-proofs.json"])
for a in sorted((root/"assets"/"characters").iterdir()):
    if not a.is_dir(): continue
    files.extend(a/n for n in ("atlas-release.webp","atlas.json","portrait.png"))
with ZipFile(out,"w",ZIP_DEFLATED,compresslevel=7) as z:
    for path in sorted(files):
        assert path.is_file(),path
        z.write(path,str(path.relative_to(root)))
with ZipFile(out) as z:
    assert z.testzip() is None
assert out.stat().st_size<19.6*1024*1024
print(out.name,out.stat().st_size,sha256(out.read_bytes()).hexdigest())
