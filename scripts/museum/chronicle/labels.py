"""Typeset physical museum plaques separately from the unaltered source photos."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
out=Path(".local/museum/chronicle")
proofs=out/"proofs"
proofs.mkdir(exist_ok=True)
def card(name,title,subtitle,size=(1024,182),bg="#12393d"):
    w,h=size
    img=Image.new("RGB",size,bg)
    ctx=ImageDraw.Draw(img)
    def text(line,y,scale,face,fill):
        path=f"/usr/share/fonts/opentype/noto/Noto{face}CJK-Regular.ttc"
        font=ImageFont.truetype(path,scale,index=0)
        width=font.getlength(line)
        if width>w*.94:font=ImageFont.truetype(path,int(scale*w*.94/width),index=0)
        ctx.text((w//2,y),line,font=font,fill=fill,anchor="mm")
    text(subtitle,int(h*.233),int(h*.218),"Sans","#e9bb7b")
    text(title,int(h*.656),int(h*.379),"Serif","#fff8e8")
    img.save(proofs/(name+".png"))
for i,r in enumerate(json.loads((out/"catalog.json").read_text())):
    card(f"banner{i}",r["title"],"0"+str(i+1)+"     /     "+r['years'],(1280,342))
    for j,a in enumerate(r["art"]):
        card(f"card{i}{j}",a["name"]+"　公式ブログ",a["date"].replace("-"," . "))
    card(f"desk{i}",r["lead"],"CHRONICLE      /      "+r["years"],(1200,241))
card("listen","試聴席","SOUND",(600,196),"#462739")
card("cinema","映像と資料","FILM  &  PRESS",(600,196),"#462739")
