"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

# Sort qualifying PIN rows by order. Exclude all earlier manifest project names,
# train and tip revisions (including reserves), and repeated window boundaries.
# Allow one GitHub owner across both groups and reserves. Coalesce GoogleChrome,
# firebase, angular and google-gemini as Google, and aws-amplify, aws-powertools
# as AWS. Select the first six remaining singles then six monos for T, repeat for
# U, then retain up to six additional rows of each stratum in the same order.
SINGLE = '''
zenorocha/clipboard.js checkly/checkly-cli eslint/eslint-scope
eslint-community/eslint-utils expressjs/serve-static bookshelf/bookshelf
parse-community/Parse-SDK-JS mapbox/mapbox-gl-js openlayers/openlayers
react-ga/react-ga react-grid-layout/react-grid-layout JedWatson/react-select
browserify/browserify npm/npm-package-arg npm/pacote
expressjs/morgan pillarjs/path-to-regexp http-party/node-http-proxy
forwardemail/superagent sequelize/umzug javascript-obfuscator/javascript-obfuscator
moleculerjs/moleculer express-validator/express-validator pinojs/pino-pretty
sindresorhus/ky vuejs/vue-i18n taoqf/node-html-parser
d3/d3-force recharts/recharts nock/nock
vercel/pkg vercel/ncc mswjs/msw
socketcluster/socketcluster dotenvx/dotenvx evanw/esbuild
wix/react-native-navigation software-mansion/react-native-gesture-handler wix/react-native-calendars
ionic-team/stencil react-native-camera/react-native-camera lottie-react-native/lottie-react-native
js-cookie/js-cookie mobxjs/mobx-state-tree winstonjs/logform
sinonjs/nise jaredpalmer/tsdx reduxjs/reselect
vite-pwa/vite-plugin-pwa reactstrap/reactstrap testing-library/dom-testing-library
testing-library/react-testing-library bvaughn/react-window automerge/automerge
TypeStrong/ts-node OpenAPITools/openapi-generator-cli graphql/graphql-relay-js
redocly/redoc rails/webpacker immerjs/immer
plotly/plotly.js angular-ui/ui-router auth0/node-jsonwebtoken
serverless/serverless everweij/knip fastify/fastify
hapijs/hapi remy/nodemon lovell/sharp
swagger-api/swagger-ui swagger-api/swagger-js jest-community/jest-extended
josdejong/mathjs quilljs/quill akiran/react-slick
enquirer/enquirer sveltejs/svelte-preprocess parallax/jsPDF
bpampuch/pdfmake naptha/tesseract.js
'''.split()
MONO = '''
graphql-hive/graphql-eslint graphql-hive/gateway diegomura/react-pdf
microsoft/griffel aws-amplify/amplify-backend GoogleChrome/workbox
firebase/firebase-js-sdk aws-powertools/powertools-lambda-typescript slackapi/node-slack-sdk
babel/babel-polyfills babel/minify angular/universal
gridsome/gridsome withastro/starlight pmndrs/uikit
chakra-ui/panda vue-macros/vue-macros vuepress-theme-hope/vuepress-theme-hope
wakujs/waku fullcalendar/fullcalendar fullcalendar/fullcalendar-workspace
open-wc/open-wc heroui-inc/heroui discordjs/discord.js
supabase/auth-helpers google-gemini/gemini-cli modelcontextprotocol/typescript-sdk
web-infra-dev/rslib web-infra-dev/rsdoctor web-infra-dev/rspress
facebook/metro microsoft/react-native-test-app liveblocks/liveblocks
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110","review-git111"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
