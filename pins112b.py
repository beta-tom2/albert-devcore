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
# as AWS. Select the first six remaining singles then six monos for X, repeat for
# Y, then retain up to six additional rows of each stratum in the same order.
SINGLE = '''
mljs/matrix mathjax/MathJax-src KaTeX/KaTeX
marijnh/tern jonschlinkert/gray-matter benjamn/ast-types
Constellation/escodegen jquery/jquery-migrate qunitjs/qunit
fb55/htmlparser2 fastify/fastify-swagger expressjs/compression
adamwdraper/Numeral-js MikeMcl/decimal.js josdejong/jsoneditor
foliojs/pdfkit Hopding/pdf-lib mozilla/pdf.js
d3/d3-brush d3/d3-transition d3/d3-hierarchy
bigskysoftware/htmx reactjs/react-autocomplete react-component/tree
react-component/picker react-component/upload react-component/tooltip
react-component/cascader grommet/grommet Semantic-Org/Semantic-UI-React
AlaSQL/alasql preactjs/preact-render-to-string preactjs/preact-router
developit/microbundle Tencent/vConsole liriliri/eruda
eslint/eslintrc webpack-contrib/postcss-loader webpack-contrib/html-loader
webpack-contrib/mini-css-extract-plugin webpack-contrib/file-loader webpack-contrib/url-loader
webpack-contrib/less-loader motdotla/dotenv node-config/node-config
open-cli-tools/concurrently lint-staged/lint-staged typicode/json-server
typicode/husky avajs/ava node-tap/node-tap
testdouble/testdouble.js webdriverio/expect-webdriverio cucumber/cucumber-js
pact-foundation/pact-js level/levelup level/abstract-level
Automattic/kue WiseLibs/better-sqlite3 Vincit/objection.js
fastify/fastify-cli debug-js/debug mapbox/supercluster
niklasvh/html2canvas vercel/serve vercel/serve-handler
vercel/micro mholt/PapaParse exceljs/exceljs
feross/buffer nodejs/node-addon-api hyperledger/fabric-sdk-node
netlify/netlify-cli electron/asar electron/packager
neutralinojs/neutralino.js moxystudio/node-cross-spawn
'''.split()
MONO = '''
SBoudrias/Inquirer.js inikulin/parse5 module-federation/core
netlify/build netlify/sdk serverless/components
intlify/bundle-tools antfu/eslint-config skeletonlabs/skeleton
huntabyte/bits-ui melt-ui/melt-ui sveltejs/svelte.dev
corvudev/corvu kobaltedev/kobalte Shopify/react-native-skia
Shopify/flash-list callstack/react-native-testing-library expo/eas-cli
nativewind/nativewind wix/react-native-ui-lib toss/slash
vuestic/vuestic-ui primefaces/primeng elastic/elastic-charts
arco-design/arco-design arco-design/arco-design-vue TDesignOteam/tdesign-vue-next
douyinfe/semi-design youzan/vant varletjs/varlet
alibaba/lowcode-engine alibaba/ice umijs/plugins
antvis/X6 antvis/L7 antvis/G
antvis/S2 visactor/VChart visactor/VTable
visgl/luma.gl visgl/loaders.gl visgl/math.gl
visgl/react-map-gl keplergl/kepler.gl styled-system/styled-system
seek-oss/braid-design-system seek-oss/treat primer/react
primer/primitives palantir/blueprint uber/baseweb
carbon-design-system/carbon vaadin/web-components motiondivision/motion
pmndrs/react-three-xr pixijs/filters ethereumjs/ethereumjs-monorepo
solana-foundation/solana-web3.js solana-labs/wallet-adapter MetaMask/core
MetaMask/sdk metamask/snaps thirdweb-dev/js
thirdweb-dev/sdk safe-global/safe-core-sdk rainbow-me/rainbowkit
polkadot-js/api polkadot-js/common near/near-api-js
graphql-hive/hive apollo-elements/apollo-elements graphql-hive/mesh
tinyhttp/tinyhttp loopbackio/loopback-next adonisjs/core
Directus/directus feathersjs/feathers NangoHQ/nango
neon-bindings/neon firebase/extensions datadog/browser-sdk
openfeature/js-sdk launchdarkly/js-core growthbook/growthbook
posthog/posthog-js apify/crawlee aws-amplify/amplify-ui
aws-amplify/amplify-category-api googleapis/gax-nodejs parcel-bundler/parcel
rolldown/rolldown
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110","review-git111","confirm-git111","review-git112"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
