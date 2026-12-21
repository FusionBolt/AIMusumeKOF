"""Chart the actual issued atlas frames on source coordinates; only QA output."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
col,row=474,526
s=Image.new("RGB",(col*4,row*2),"#1b2539")
d=ImageDraw.Draw(s)
for j,name in enumerate(("claude","qwen")):
    path=Path("../assets/characters")/name
    info=json.loads((path/"atlas.json").read_text())
    atlas=Image.open(path/"atlas.png").convert("RGBA")
    for i,attack in enumerate(("lp","lk","hp","hk")):
        t=3
        for f in info["animations"][attack]["frames"]:
            ticks=f["ticks"]
            if t<ticks:break
            t-=ticks
        p=info["sprites"][f["sprite"]]
        x,y,w,h=p["rect"];ox,oy=p["origin"]
        img=atlas.crop((x,y,x+w,y+h))
        mask=img.getchannel("A")
        x0=i*col+4;y0=j*row+38
        s.paste(img,(x0,y0),mask)
        xx=i*col;yy=j*row
        over=Image.new("RGBA",s.size,(0,0,0,0))
        od=ImageDraw.Draw(over)
        d.text((xx+6,yy+3),f"{name} {attack} · {f['sprite']} · origin {ox},{oy}",fill="#fff4a3")
        for nx in range(0,w,40):
            od.line((x0+nx,y0,x0+nx,y0+h),fill=(166,166,166,81))
            od.text((x0+nx+3,y0+4),str(nx),fill=(255,225,172,220))
        for ny in range(0,h,40):
            od.line((x0,y0+ny,x0+w,y0+ny),fill=(166,166,166,81))
            od.text((x0+4,y0+ny+3),str(ny),fill=(255,225,172,220))
        od.line((x0+ox-8,y0+oy,x0+ox+8,y0+oy),fill=(100,255,210,255),width=2)
        od.line((x0+ox,y0+oy-8,x0+ox,y0+oy+8),fill=(100,255,210,255),width=2)
        s.paste(over,(0,0),over)
    atlas.close()
s.save("qa/v1-attack-anchors.jpg",quality=90)
