"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

SINGLE = """
graphql/dataloader ramda/ramda expressjs/cors sinonjs/fake-timers highlightjs/highlight.js expressjs/multer
reactjs/react-modal sindresorhus/p-limit react-syntax-highlighter/react-syntax-highlighter
vuejs/vuex blueimp/JavaScript-MD5 jakearchibald/idb JedWatson/classnames js-cookie/js-cookie
redis/ioredis reduxjs/reselect feross/simple-peer jquense/react-big-calendar
paulmillr/chokidar jquery/jquery mscdex/ssh2 reduxjs/redux-thunk evanw/node-source-map-support
chaijs/chai jprichardson/node-fs-extra Leaflet/Leaflet nodejs/node-gyp
react-grid-layout/react-grid-layout axios/axios-mock-adapter microsoft/tslib
""".split()
MONO = """
reduxjs/redux-devtools TanStack/form react-hook-form/devtools
angular-eslint/angular-eslint graphql/graphiql eslint/rewrite
wevm/wagmi sveltejs/language-tools Milkdown/milkdown
sveltejs/vite-plugin-svelte vitejs/vite-plugin-vue open-telemetry/opentelemetry-js
graphql-hive/graphql-tools remix-run/remix TanStack/pacer
vercel/ai modern-js-dev/modern.js sanity-io/visual-editing
mui/base-ui mswjs/interceptors redwoodjs/redwood
shopify/quilt facebook/docusaurus unjs/unplugin
""".split()
BULK = """
mono:jestjs/jest mono:react-native-community/cli
mono:Effect-TS/effect mono:react-pdf-viewer/react-pdf-viewer mono:facebook/lexical
mono:verdaccio/verdaccio mono:unocss/unocss
mono:drizzle-team/drizzle-orm mono:necolas/react-native-web single:ionic-team/stencil
mono:vuejs/language-tools mono:react-native-elements/react-native-elements
mono:puppeteer/puppeteer single:recharts/recharts
mono:tailwindlabs/tailwindcss mono:mermaid-js/mermaid single:jsplumb/community-edition
mono:mdx-js/mdx mono:t3-oss/create-t3-app mono:pmndrs/react-three-rapier
mono:directus/directus mono:mantinedev/mantine mono:chakra-ui/ark
mono:tanstack/router mono:styled-system/styled-system mono:elastic/eui
mono:webdriverio/webdriverio mono:pmndrs/leva single:bpmn-io/bpmn-js
mono:redis/node-redis mono:ionic-team/ionic-framework mono:expo/expo-cli
mono:backstage/backstage mono:ReactiveX/rxjs mono:keystonejs/keystone
mono:ionic-team/capacitor
""".split()
# Candidate order is fixed before scoring.
CASES = ([("normal","single",p) for p in SINGLE] + [("normal","mono",p) for p in MONO] +
         [("mass", *p.split(":")) for p in BULK])
WINDOW = 200

def count(repo, env, category, group, project, order):
    def git(*args):
        return h.command(repo, env, "git", *args, timeout=55)
    depth = 2401 if category == "mass" else 201
    hashes = git("rev-list","--first-parent",f"--max-count={depth+100}","FETCH_HEAD").splitlines()
    if len(hashes)<301:
        return
    starts = [0]
    if category=="mass":
        # Screen non-overlapping windows by modified file counts only.
        raw = git("log","--first-parent","--no-merges","--format=%x01%H","-z","--name-only",
                  "--no-ext-diff","--no-textconv","--no-renames","--diff-filter=M",
                  hashes[min(2400,len(hashes)-1)]+".."+hashes[0],"--")
        big = {l[:40] for l in raw.split("\x01") if len(re.findall(r"\.[cm]?[jt]sx?\x00",l))>=97}
        starts = [i for i in range(0,min(2400,len(hashes)-300),200)
                  if big.intersection(hashes[i:i+200])]
    best = None
    for start in starts:
        train,tip=hashes[start+200],hashes[start]
        paths,events=h.split(repo,env,train,tip,window=WINDOW)
        names=[len(q) for _,q in events]
        n=sum(names)
        large=[v for v in names if v>=97]
        if (len(paths)>9500 or n>5500 or len({p for _,q in events for p in q})>2200
            or len(events)<8 or (category=="mass" and not large)):
            continue
        row=dict(category=category,project=project,group=group,train=train,tip=tip,
                 window=WINDOW,events=len(events),queries=n,large=len(large),
                 mass_queries=sum(large),order=order,skip=start,paths=len(paths))
        if best is None or row["large"]>best["large"]:
            best=row
    return best

def probe(order,category,group,project):
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        env=h.environment(base/"home")
        repo=base/"source"
        h.command(base,env,"git","init","-q","--bare","--template=",repo)
        depth=2700 if category=="mass" else 350
        h.command(repo,env,"git","fetch","-q","--no-tags","--no-recurse-submodules",
                  "--filter=blob:none",f"--depth={depth}","https://github.com/"+project+".git","HEAD",timeout=42)
        row=count(repo,env,category,group,project,order)
        if row:
            print("PIN "+json.dumps(row,separators=(",",":")),flush=True)
        else:
            print("SKIP",project,flush=True)

if __name__=="__main__":
    known={p.casefold() for p in h.SPLITS}
    home=Path(h.__file__).parent
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
