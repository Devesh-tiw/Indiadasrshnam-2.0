"""Build a single HTML demo with embedded assets. Run from the project root."""

import base64, json, mimetypes, re, sys
from pathlib import Path


def read(f):
    return Path(f).read_text(encoding="utf8")


def b64(p):
    return base64.b64encode(Path(p).read_bytes()).decode()


def safe(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace(
        "<", "\\u003c"
    )


def code(f):
    text = read(f)
    names = re.findall(r"^export (?:async )?(?:const|function) ([\w$]+)", text, re.M)
    text = re.sub(r"^export ", "", text, flags=re.M)
    text = re.sub(
        r"^import\s+(\{[^}]*\})\s+from\s+['\"][^'\"]*?/([a-z]+)\.js['\"];?",
        r"const \1=bd_\2;",
        text,
        flags=re.M,
    )
    text = re.sub(r"^import \* as atlas .*", "const atlas=bd_map;", text, flags=re.M)
    text = text.replace("./vendor/icons.svg#", "#")
    text = text.replace("'./public' + site.image", "imageURL(site.image)")
    return (
        "const bd_"
        + Path(f).stem
        + "=(()=>{\n"
        + text
        + "\nreturn {"
        + ",".join(names)
        + "}})();\n"
    )


html = read("index.html")
css = read("vendor/leaflet.css") + read("style.css").replace(
    "./vendor/manrope.woff2", "data:font/woff2;base64," + b64("vendor/manrope.woff2")
)
html = (
    html[: html.index("    <link")]
    + "<style>"
    + css
    + "</style>\n"
    + html[html.index("  </head>") :]
)
icons = read("vendor/icons.svg").replace("<svg ", '<svg style="display:none" ', 1)
images = {
    "/images/" + p.name: [mimetypes.guess_type(p)[0], b64(p)]
    for p in Path("public/images").glob("*")
}
data = {
    "./vendor/ayodhya.json": json.loads(read("vendor/ayodhya.json")),
    "./vendor/land.json": json.loads(read("vendor/land.json")),
    "./atlas/index.json": json.loads(read("atlas/index.json")),
}
for i in data["./atlas/index.json"]["cells"]:
    f = "./atlas/cells/" + i + ".json"
    data[f] = json.loads(read(f))
js = (
    """(function(){
const pictures="""
    + safe(images)
    + """
const urls={}
function imageURL(path){
 if(!urls[path]){
   const [type,raw]=pictures[path]
   urls[path]=URL.createObjectURL(new Blob([Uint8Array.from(atob(raw),x=>x.charCodeAt(0))],{type}))
 }
 return urls[path]
}
const files="""
    + safe(data)
    + """
let nameIndex
const fetch=async (path,options)=>{
 if(path.startsWith('./atlas/names/')){
   const bucket=Number(path.split('/').pop().split('.')[0])
   if(!nameIndex){
     nameIndex=Array.from({length:251},()=>[])
     for(const id of Object.keys(files['./atlas/index.json'].cells)){
       for(const row of files['./atlas/cells/'+id+'.json']){
         const buckets=new Set()
         for(const name of [row[1],...row[5]]){
           const [a,b]=[...bd_catalog.key(name)]
           if(b)buckets.add((a.codePointAt(0)*31+b.codePointAt(0))%251)
         }
         for(const k of buckets)nameIndex[k].push(row)
       }
     }
   }
   return {ok:true,json:async()=>nameIndex[bucket]}
 }
 if(Object.hasOwn(files,path))return {ok:true,json:async()=>files[path]}
 return window.fetch(path,options)
}
"""
)
js += (
    "".join(
        code(f)
        for f in (
            "src/data/destinations.js",
            "js/ui.js",
            "js/catalog.js",
            "js/hills.js",
            "js/map.js",
            "js/app.js",
        )
    )
    + "})();"
)
licenses = (
    read("SOURCES.md")
    + "\n"
    + "\n".join(read(f) for f in Path("vendor").glob("*LICENSE*"))
)
body = (
    icons
    + '<script type="application/json" id="credits">'
    + safe(licenses)
    + "</script><script>"
    + read("vendor/leaflet.js")
    + "\n</script><script>"
    + js.replace("</script", "<\\/script")
    + "</script>"
)
Path(sys.argv[1]).write_text(html.replace("</body>", body + "</body>"), encoding="utf8")
