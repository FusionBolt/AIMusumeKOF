from PIL import Image,ImageDraw,ImageFont,ImageOps
from pathlib import Path
from hashlib import sha256
import json
f=sorted(Path('/usr/share/fonts').glob('**/NotoSansCJK-Regular.ttc'))
def ft(n):
    if f:return ImageFont.truetype(str(f[0]),n,index=2)
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",n)
proof=json.loads(Path("qa/final-roster-proof.json").read_text())
assert proof['build']==sha256(Path('dist/start.html').read_bytes()).hexdigest()
D=Image.new('RGB',(1600,1120),'#171f32')
d=ImageDraw.Draw(D)
head="夜灯对决 · 八人确认" if f else "Lantern Bout · All eight fighters"
sub="离线同构建的实际人物选择截图 · 8 位独立可选 · "+proof['build'][:12] if f else "Actual screens from the same offline build · 8 selectable · "+proof['build'][:12]
d.text((32,19),head,font=ft(42),fill='#fff1d4')
d.text((35,78),sub,font=ft(21),fill='#bacce4')
who=[('DeepSeek','Claude'),('Grok','Kimi'),('ChatGPT 白龙' if f else 'ChatGPT White Dragon','Gemini'),('千问 Qwen' if f else 'Qwen','智谱 GLM' if f else 'GLM')]
for i,p in enumerate(who):
 x=32+(i%2)*783;y=128+(i//2)*475
 d.rounded_rectangle((x,y,x+747,y+459),radius=8,fill='#202d45',outline='#ac9a86')
 d.text((x+13,y+9),p[0],font=ft(22),fill='#f4d5a6')
 d.text((x+735-d.textlength(p[1],font=ft(22)),y+9),p[1],font=ft(22),fill='#cadcfd')
 t=Image.open("qa/roster-pair-"+str(i)+".png").convert('RGB')
 amp=ImageOps.contain(t,(730,413),method=Image.Resampling.LANCZOS)
 D.paste(amp,(x+8,y+38))
D.save('dist/LanternBout-2D-Roster8.jpg',quality=90,optimize=True)
print("Roster visual saved",proof['build'])
