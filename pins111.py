"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

SINGLE = '''
react-component/table graphql/express-graphql googleapis/nodejs-common
graphql/graphql-playground Leaflet/Leaflet.draw hammerjs/hammer.js
novnc/noVNC MobXjs/mobx-react webpack-contrib/css-loader
webpack-contrib/style-loader webpack-contrib/sass-loader webpack-contrib/terser-webpack-plugin
webpack-contrib/copy-webpack-plugin jantimon/html-webpack-plugin svg/svgo
videojs/http-streaming conventional-changelog/commitlint svgdotjs/svg.js
zenorocha/clipboard.js checkly/checkly-cli
'''.split()
MONO = '''
umijs/umi vuepress/core shopify/hydrogen
Shopify/shopify-app-js Shopify/shopify-api-js vercel/vercel
vercel/turborepo modernweb-dev/web lit/lit
Polymer/tools angular/components lucide-icons/lucide
airbnb/visx FormidableLabs/victory plouc/nivo
BuilderIO/builder BuilderIO/mitosis algolia/instantsearch
algolia/autocomplete algolia/algoliasearch-client-javascript contentful/rich-text
sanity-io/sanity ant-design/pro-components ant-design/ant-design-icons
segmentio/analytics-next amplitude/Amplitude-TypeScript statsig-io/js-client-monorepo
graphql-hive/graphql-eslint graphql-hive/gateway graphql-hive/graphql-mesh
apollographql/federation diegomura/react-pdf react-pdf-viewer/react-pdf-viewer
marmelab/react-admin microsoft/teams-ai microsoft/monaco-editor
microsoft/griffel aws-amplify/amplify-backend GoogleChrome/workbox
firebase/firebase-js-sdk aws-powertools/powertools-lambda-typescript slackapi/node-slack-sdk
getsentry/sentry-javascript prisma/prisma babel/babel-polyfills
babel/minify mdn/yari bolt-design-system/bolt
angular/angular-cli angular/universal nrwl/nx
denoland/fresh microsoft/rushstack microsoft/tsdoc
gridsome/gridsome withastro/starlight cloudflare/templates
pmndrs/react-three-rapier pmndrs/react-xr pmndrs/uikit
devtools-ds/devtools-ds stylable/stylable rocketseat/unform
chakra-ui/panda nuxt/content vue-macros/vue-macros
vuepress-theme-hope/vuepress-theme-hope nrwl/nx-console wakujs/waku
nitrojs/nitro remotion-dev/remotion fullcalendar/fullcalendar
fullcalendar/fullcalendar-workspace open-wc/open-wc adobe/spectrum-css
mantinedev/mantine heroui-inc/heroui primefaces/primereact
primefaces/primevue elastic/eui discordjs/discord.js
node-red/node-red sveltejs/sites supabase/supabase-js
supabase/auth-helpers google-gemini/gemini-cli modelcontextprotocol/typescript-sdk
web-infra-dev/rspack web-infra-dev/rslib web-infra-dev/rsdoctor
web-infra-dev/rspress facebook/metro microsoft/react-native-test-app
liveblocks/liveblocks FormidableLabs/spectacle
'''.split()
CASES = [('normal','single',p) for p in SINGLE] + [('normal','mono',p) for p in MONO]
assert len({p.casefold() for _,_,p in CASES})==len(CASES)
WINDOW = 200
def count(repo, env, category, group, project, order):
    def git(*args):
        return h.command(repo, env, "git", *args, timeout=55)
    hashes = git("rev-list","--first-parent","--max-count=301","FETCH_HEAD").splitlines()
    if len(hashes)<301:
        return
    train,tip=hashes[200],hashes[0]
    paths,events=h.split(repo,env,train,tip,window=WINDOW)
    if group=="mono":
        tree=git("ls-tree","-r","--name-only","-z",train).split("\0")
        roots={p[:-12] for p in tree if re.fullmatch(r"(?:[a-zA-Z0-9._-]+/)?(?:packages|libs|modules|projects|plugins|integrations|clients|workspaces)/[^/]+/package.json",p)}
        if len(roots)<2:
            return
    names=[len(q) for _,q in events]
    n=sum(names)
    large=[v for v in names if v>=97]
    if (len(paths)>3000 or n>3200 or len({p for _,q in events for p in q})>2200 or len(events)<12):
        return
    return dict(category=category,project=project,group=group,train=train,tip=tip,
                window=WINDOW,events=len(events),queries=n,large=len(large),
                mass_queries=sum(large),order=order,skip=0,paths=len(paths))

def probe(order,category,group,project):
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        env=h.environment(base/"home")
        repo=base/"source"
        h.command(base,env,"git","init","-q","--bare","--template=",repo)
        depth=350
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
