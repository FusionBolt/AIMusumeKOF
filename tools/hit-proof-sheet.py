from PIL import Image,ImageDraw,ImageFont,ImageOps
from pathlib import Path
from hashlib import sha256
import json
f=sorted(Path('/usr/share/fonts').glob('**/NotoSansCJK-Regular.ttc'))
def ft(n):
    if f:return ImageFont.truetype(str(f[0]),n,index=2)
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",n)
record=json.loads(Path("qa/e2e-geometry-release.json").read_text())
a=record["pairs"][0];c=record["combo"]
acc=(a["damage"],c["hits"],c["damage"])
sha=sha256(Path("dist/start.html").read_bytes()).hexdigest()[:12]
pics=[("旧：接触画面却 0 扣血","qa/v1-jab-face-right.png"),
 ("新：相同身距，轻拳扣 "+str(acc[0]),"qa/v2-old-gap-face-right.png"),
 ("实际键盘三连：蹲轻腿 → 蹲轻拳 → 必杀","qa/v2-crouch-chain-complete.png")]
if not f:pics=[("Old: art overlapped, no damage",pics[0][1]),("New: identical distance, 40 damage",pics[1][1]),("Real 3-hit route: low kick, crouch punch, special",pics[2][1])]
image=Image.new('RGB',(1800,700),'#151f31')
draw=ImageDraw.Draw(image)
draw.text((35,19),"夜灯对决 · 命中与真连" if f else "Lantern Bout — hit and combo proof",font=ft(40),fill='#ffeacf')
draw.text((37,79),f"138.45 px · {acc[1]} HIT · {acc[2]} DMG · {sha}",font=ft(24),fill='#c3d0e6')
for i,(desc,name) in enumerate(pics):
 x=30+i*590
 draw.rounded_rectangle((x,145,x+560,610),radius=8,fill='#202b42',outline='#a99689')
 draw.text((x+11,160),desc,font=ft(19),fill='#f6d8a6')
 t=Image.open(name).convert('RGB')
 # Keep most of the active player area with the whole HUD where present.
 t=ImageOps.contain(t,(542,320),method=Image.Resampling.LANCZOS)
 image.paste(t,(x+9,209))
draw.text((37,642),"实际浏览器画面，旧版和新版在相同身距重现。新版来源于命中帧锚点与受击框相交。" if f else "Actual browser captures. Real contact frames and hurtboxes.",font=ft(20),fill='#bdd6e8')
image.save('dist/LanternBout-2D-HitProof.jpg',quality=90,optimize=True)
print("Hit proof visual saved",sha)
