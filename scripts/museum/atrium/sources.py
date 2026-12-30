"""Prepare public, attributed source previews for the owner's local build only."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib, html, json, re, subprocess
from urllib.parse import urlparse

root=Path(".local/museum/atrium")
cache=root/"images"
cache.mkdir(parents=True, exist_ok=True)
rooms=json.loads((root/"program.json").read_text())
refs={}
def key(url):
    k=hashlib.sha256(url.encode()).hexdigest()[:14]
    refs[k]=url
    return k

def get(url):
    assert urlparse(url).hostname in {"ameblo.jp","stat.ameba.jp","img.imageimg.net"}
    return subprocess.check_output(["curl","--proto","=https","-fsS","--max-time","25","--retry","1",url],stderr=subprocess.DEVNULL)

def extract(post):
    post["images"]=[]
    if post["medium"]!="ブログ":return
    id=re.fullmatch(r'https://ameblo.jp/wasuta/entry-(\d+).html',post["url"])[1]
    file=root.parent/"sources"/("miri" if id=="12806695056" else id)
    page=file.read_text() if file.exists() else get(post["url"]).decode()
    assert re.search(r'"entry_id":(\d+)',page)[1]==id
    assert re.search(r'"entry_created_datetime":"([\d-]+)',page)[1]==post["date"]
    body=html.unescape(json.loads(re.search(r'"entry_text":("(?:[^"\\]|\\.)*")',page)[1]))
    links=list(dict.fromkeys(re.findall(r'<img[^>]+?src="(https://stat\.ameba\.jp/user_images/[^"]+/wasuta/[^"]+)"',body)))
    for n in sorted({0,1,len(links)//2,len(links)-1}):
        if 0<=n<len(links):
            post["images"].append({"key":key(links[n]),"url":links[n],"order":n+1})
for r in rooms:
    for w in r["works"]:
        for p in w["photos"]:
            assert re.fullmatch(r'https://img\.imageimg\.net/artist/tws/img/product_\d+\.jpg',p["url"])
            p["key"]=key(p["url"])
    for v in r["voices"]:
        for post in v["posts"]:extract(post)
def download(item):
    k,url=item
    path=cache/(k+".jpg")
    if path.exists():return
    for loc in dict.fromkeys([url,url.split("?")[0]]):
        try:
            data=get(loc)
            if data[:3]==b"\xff\xd8\xff" and len(data)>3000:
                path.write_bytes(data)
                return
        except subprocess.CalledProcessError:pass
    print("Missing",k,flush=True)
with ThreadPoolExecutor(5) as pool:list(pool.map(download,refs.items()))
for r in rooms:
    for v in r["voices"]:
        for p in v["posts"]:
            p["images"]=[a for a in p["images"] if (cache/(a["key"]+".jpg")).exists()]
(root/"sources.json").write_text(json.dumps(rooms,ensure_ascii=False))
print(len(refs),"requested",sum((cache/(k+".jpg")).exists() for k in refs),"available")
