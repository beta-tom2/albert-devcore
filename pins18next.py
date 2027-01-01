"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

SINGLE = """
stylelint/stylelint apollographql/apollo-client pixijs/pixijs cytoscape/cytoscape.js
TypeStrong/typedoc nodemailer/nodemailer video-dev/hls.js d3/d3-geo
mysqljs/mysql faker-js/faker openlayers/openlayers flatpickr/flatpickr
Hacker0x01/react-datepicker react-native-maps/react-native-maps bpmn-io/diagram-js
bvaughn/react-virtualized node-schedule/node-schedule google/zx react-native-webview/react-native-webview
sindresorhus/np jsdom/whatwg-url software-mansion/react-native-svg
d3/d3-shape webpack/webpack-dev-server kulshekhar/ts-jest
chaijs/chai-as-promised d3/d3-selection webpack/webpack-sources
jest-community/eslint-plugin-jest jsx-eslint/eslint-plugin-react
eslint-community/eslint-plugin-promise sindresorhus/eslint-plugin-unicorn
moment/moment mapbox/geojsonhint sequelize/cli
graphile/node-pg-migrate nodemailer/mailparser krisk/Fuse
nodejs/node-core-utils micromatch/micromatch
""".split()
MONO = """
mobxjs/mobx dotansimha/graphql-code-generator graphql-hive/envelop
graphql-hive/graphql-yoga apollographql/federation microsoft/tsdoc
web-infra-dev/rsbuild tanstack/store getsentry/sentry-javascript
microsoft/fast vuejs/devtools JedWatson/react-select
formkit/formkit ngrx/platform Shopify/polaris-react
pmndrs/xr vanilla-extract-css/vanilla-extract open-telemetry/opentelemetry-js-contrib
turfjs/turf software-mansion/react-native-reanimated
xyflow/xyflow nuxt/devtools
angular-architects/module-federation-plugin mui/mui-x
cloudflare/workers-sdk npm/cli facebook/relay sanity-io/sanity
graphql-hive/graphql-inspector microsoft/kiota-typescript
codesandbox/sandpack Shopify/shopify-app-js
aurelia/aurelia adobe/spectrum-web-components
sveltejs/cli medusajs/medusa solidjs/solid-start
ionic-team/stencil-ds-output-targets chakra-ui/zag
callstack/react-native-builder-bob
""".split()
assert len(SINGLE)==len(MONO)==40
CASES = [("normal","single",p) for p in SINGLE] + [("normal","mono",p) for p in MONO]
assert len({p.casefold() for _,_,p in CASES})==80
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
    if (len(paths)>9500 or n>5500 or len({p for _,q in events for p in q})>2200 or len(events)<8):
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
