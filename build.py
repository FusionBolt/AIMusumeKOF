"""Build a fully self-contained offline HTML. Release requires 8 complete atlases."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import json,sys

PROJECT=Path(__file__).resolve().parent
src=PROJECT/"src"
lab="--lab" in sys.argv
partial="--preview" in sys.argv
ids="deepseek claude grok kimi chatgpt gemini qwen glm".split()
base="idle walk crouch jump lp lk hp hk c_lp c_lk c_hp c_hk guard hit roll down victory special".split()
aliases={"walk":["walkForward"],"jump":["hop"],"victory":["win"],
    "c_lp":["crouch_lp"],"c_lk":["crouch_lk"],"c_hp":["crouch_hp"],"c_hk":["crouch_hk"]}
def url(p,mime):
    return f"data:{mime};base64,"+b64encode(p.read_bytes()).decode('ascii')

def frame_list(clip):
    return clip if isinstance(clip,list) else clip.get("frames",clip.get("sequence",[]))

def slim_frame(fr):
    if isinstance(fr,(str,int)):return {"sprite":str(fr),"ticks":6}
    if isinstance(fr,list):return {"sprite":str(fr[0]),"ticks":int(fr[1]) if len(fr)>1 else 6}
    return {"sprite":str(fr.get("sprite",fr.get("frame",fr.get("id")))),"ticks":int(fr.get("ticks",fr.get("duration",6)))}

def slim_cell(c):
    rectangle=c["rect"]
    if isinstance(rectangle,dict):
        rectangle=[rectangle["x"],rectangle["y"],rectangle.get("w",rectangle.get("width")),rectangle.get("h",rectangle.get("height"))]
    assert len(rectangle)==4 and all(isinstance(i,(int,float)) for i in rectangle)
    o=c["origin"]
    if isinstance(o,dict):o=[o["x"],o["y"]]
    cell={"rect":rectangle,"origin":o}
    anchor=c.get("anchors",{})
    keep={k:v for k,v in anchor.items() if k in ("hit","hurt","plant") and isinstance(v,list) and len(v)==(4 if k=="hurt" else 2) and all(isinstance(n,(float,int)) for n in v)}
    if keep:cell["anchors"]=keep
    return cell

def load_asset(parent,name):
    path=parent/name
    raw=json.loads((path/"atlas.json").read_text())
    anim={k:{"frames":[slim_frame(f) for f in frame_list(v)]} for k,v in raw["animations"].items()}
    sprites={key:slim_cell(cell) for key,cell in (raw["sprites"].items() if isinstance(raw["sprites"],dict)
        else ((str(v.get("id",v.get("name",k))),v) for k,v in enumerate(raw["sprites"])))}
    if not partial:
        for key in base:
            picked=next((v for k,v in [(k,anim[k]) for k in [key]+aliases.get(key,[]) if k in anim] if v["frames"]),None)
            assert picked is not None,(name,key,"missing animation")
        no_dupes={key:tuple(x["sprite"] for x in anim[next(k for k in [key]+aliases.get(key,[]) if k in anim)]["frames"]) for key in ("lp","lk","hp","hk","c_lp","c_lk","c_hp","c_hk")}
        assert len(set(no_dupes.values()))==8,(name,"reused standing pose for a different action")
    for clip in anim.values():
        assert all(r["sprite"] in sprites for r in clip["frames"]),name
    manifest={"standHeight":raw["standHeight"],"sprites":sprites,"animations":anim}
    png=path/"atlas.png"
    small=path/"atlas-release.webp"
    if png.is_file() and (not small.is_file() or small.stat().st_mtime<png.stat().st_mtime):
        from PIL import Image
        image=Image.open(png).convert("RGBA")
        image.save(small,format="WEBP",quality=92,method=4,alpha_quality=100,exact=True)
        reduced=Image.open(small).convert("RGBA")
        assert reduced.getchannel("A").tobytes()==image.getchannel("A").tobytes(),(name,"alpha changed in compression")
        image.close();reduced.close()
    assert small.is_file(),(name,"missing release image and original atlas")
    return {"manifest":manifest,"image":url(small,"image/webp")}

def script(s):
    return "<script>\n"+s.replace("</script","<\\/script")+"\n</script>"

pack={"stage":url(PROJECT/"assets"/"midnight-lantern-terminal.webp","image/webp"),"diagnostic":lab,"partial":partial,"fighters":{}}
if not lab:
    parent=PROJECT/"assets"/"characters"
    if partial and (PROJECT/"qa"/"preview-art").is_dir():parent=PROJECT/"qa"/"preview-art"
    for id_ in ids:
        if partial and not (parent/id_/"atlas.json").is_file():continue
        pack["fighters"][id_]=load_asset(parent,id_)
    expected=2 if partial else 8
    assert len(set(sha256(v["image"].encode()).digest() for v in pack["fighters"].values()))==len(pack["fighters"])>=expected
html=(src/"shell.html").read_text()
for marker,value in {
    "STYLE":"<style>\n"+(src/"style.css").read_text()+"\n</style>",
    "ASSETS":script("globalThis.ArcadeAssets="+json.dumps(pack,ensure_ascii=False,separators=(",",":"))+";"),
    "FRAMES":script((src/"frames.js").read_text()),
    "ROSTER":script((src/"roster.js").read_text()),
    "RULES":script((src/"rules.js").read_text()),
    "SUPERFX":script((src/"superfx.js").read_text()),
    "PAINTER":script((src/"paint.js").read_text()),
    "APP":script((src/"arcade.js").read_text()),
}.items():
    html=html.replace("<!--"+marker+"-->",value)
out=PROJECT/("qa/probe.html" if lab else "qa/art-preview.html" if partial else "dist/start.html")
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print(out.name,out.stat().st_size,sha256(out.read_bytes()).hexdigest(),list(pack["fighters"]))
