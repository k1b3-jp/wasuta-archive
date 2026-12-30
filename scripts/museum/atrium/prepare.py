"""Build caption cards and a private contact list. Photo aspect ratios are preserved."""
import json, subprocess
from pathlib import Path
from PIL import Image, ImageFont, ImageDraw

base=Path(".local/museum/atrium")
photos=base/"proofs"
photos.mkdir(exist_ok=True)
rows=json.loads((base/"sources.json").read_text())
# 1-based sequence numbers from each verified entry; ordering is checked below.
chosen=[
    [1,2],[1,2],[3,4],[11,1],[1],[2,1],[1,4],[1,3],[2,3],[4,3],
    [2,6,1],[5,1],[4,2,6],[5,2,8],[1,4],[1,13,2],[1,2],[2,10,18],
    [],[1,15],[],[2,1],[1,2],[1],[49,1,25],[2,1],[11,1,6]]
featured=[(2,3),(5,2),(10,2),(13,5),(24,49),(26,11)]
covers=[(0,1),(0,0),(0,1),(1,0),(0,1),(0,1)]
posts=[p for row in rows for v in row["voices"] for p in v["posts"]]
expected_ids="""12806695056 12806695075 12806712100 12806712234 12808588188
12808579476 12808584679 12808586975 12808587216 12808587668
12808588092 12808588103 12808588152 12808588210 12808588216
12808588256 12808588257 12808588277 1507734057706475524 12808588325
1557723050308616194 12808588349 12808588327 12808588350 12834675652
12853614470 12898474397""".split()
assert len(posts)==len(chosen)
assert [p["url"].split("/")[-1].removeprefix("entry-").removesuffix(".html") for p in posts]==expected_ids, "Review the updated journal sequence"
included=set()
for post,order in zip(posts,chosen):
    by_order={a["order"]:a for a in post["images"]}
    post["images"]=[by_order[k] for k in order if k in by_order]
    assert (post['medium']=="X") == (not post['images'])
    assert len(order)==len(post["images"]), "Selected photo missing. Check the source again."
    included.update(a["key"] for a in post["images"])

def card(name,title,subtitle,size=(1024,182),color="#153c42"):
    w,h=size
    sheet=Image.new("RGB",(w,h),color)
    ctx=ImageDraw.Draw(sheet)
    def text(line,y,scale,face,fill):
        fontname=f"/usr/share/fonts/opentype/noto/Noto{face}CJK-Regular.ttc"
        font=ImageFont.truetype(fontname,scale,index=0)
        if font.getlength(line)>w*.95:
            font=ImageFont.truetype(fontname,int(scale*w*.95/font.getlength(line)),index=0)
        ctx.text((w//2,y),line,font=font,anchor="mm",fill=fill)
    text(subtitle,int(h*.237),int(h*.21),"Sans","#ebc98d")
    text(title,int(h*.65),int(h*.367),"Serif","#fff7e4")
    sheet.save(photos/(name+".png"))

rows[0]["note"]=rows[0]["note"].replace("右の裾と舞台の壁に","右の裾と額上の装飾に")
rows[1]["note"]=rows[1]["note"].replace("大時計","時計")
rows[4]["note"]=rows[4]["note"].replace("左右のスピーカーの間に置いたのは","左右の額に合わせて選んだのは")
for i,r in enumerate(rows):
    for w in r["works"]:
        included.update(p["key"] for p in w["photos"])
    r["art"]=[]
    for j,(_,id,title,_) in enumerate(r["looks"]):
        p=next(w for w in r["works"] if w["id"]==id)["photos"][covers[i][j]]
        r["art"].append({"key":p["key"],"source":p["sourceUrl"],"date":p["releaseDate"],"name":title,"caption":p["caption"]})
        card(f"card{i}{j}",title,"DISCOGRAPHY     /     "+p["releaseDate"].replace("-"," . "))
    a,n=featured[i]
    post=posts[a]
    photo=next(f for f in post["images"] if f["order"]==n)
    r["art"].append({"key":photo["key"],"source":post["url"],"date":post["date"],"name":post["author"],"caption":"公式ブログ　掲載写真 "+str(n)})
    card(f"card{i}2",post["author"]+"　公式ブログ","JOURNAL     /     "+post["date"].replace("-"," . "))
    card(f"banner{i}",r["title"],"0"+str(i+1)+"      /      "+r["years"],(1024,290))
for k in sorted(included):
    # Render a compact, full-frame facsimile; never overwrite the downloaded file.
    path=photos/(k+".jpg")
    if not path.exists():
        subprocess.run(["convert",str(base/"images"/(k+".jpg")),"-auto-orient","-thumbnail","720x720>","-strip","-quality","88",str(path)],check=True)
    with Image.open(path) as im:im.verify()
(base/"catalog.json").write_text(json.dumps(rows,ensure_ascii=False))
print(len(included),"unique pictures,",sum(len(p["images"]) for p in posts),"journal placements")
