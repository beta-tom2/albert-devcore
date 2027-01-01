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
# as AWS. Select the first six remaining singles then six monos for V, repeat for
# W, then retain up to six additional rows of each stratum in the same order.
SINGLE = '''
chartjs/chartjs-plugin-annotation konvajs/konva maplibre/maplibre-gl-js
kubernetes-client/javascript visjs/vis-network visjs/vis-timeline
cytoscape/cytoscape.js airbnb/react-dates reactjs/react-tabs
gpbl/react-day-picker Hacker0x01/react-datepicker react-icons/react-icons
unjs/consola asciidoctor/asciidoctor.js showdownjs/showdown
prettier/prettier-eslint eslint-community/eslint-plugin-promise stylus/stylus
Unitech/pm2 tediousjs/tedious tediousjs/node-mssql
sidorares/node-mysql2 TypeStrong/ts-loader TypeStrong/fork-ts-checker-webpack-plugin
babel/babel-eslint dividab/tsconfig-paths kulshekhar/ts-jest
nodemailer/mailparser jaredhanson/passport node-schedule/node-schedule
kelektiv/node-cron hapijs/boom expressjs/cors
restify/node-restify facebook/draft-js yahoo/serialize-javascript
feross/simple-peer webtorrent/webtorrent socketcluster/socketcluster-client
octokit/rest.js stripe/stripe-node sendgrid/sendgrid-node
twilio/twilio-node auth0/express-openid-connect googleapis/google-auth-library-nodejs
request/request mqttjs/MQTT.js reworkcss/css
apache/echarts telegraf/telegraf grammYjs/grammY
yjs/yjs apache/cordova-lib angular/angular.js
palantir/tslint webpack/enhanced-resolve chalk/chalk
pmndrs/drei tweenjs/tween.js greensock/GSAP
slickgrid/slickgrid asyncapi/parser-js paulmillr/chokidar
'''.split()
MONO = '''
excalidraw/excalidraw tldraw/tldraw xyflow/xyflow
react-pdf-viewer/react-pdf-viewer formilyjs/formily refinedev/refine
medusajs/medusa strapi/strapi remotion-dev/remotion
inngest/inngest-js gluestack/gluestack-ui langchain-ai/langchainjs
Effect-TS/effect drizzle-team/drizzle-orm nestjs/terminus
nestjs/cli middleapi/orpc openai/openai-agents-js
hey-api/openapi-ts orval-labs/orval redocly/redocly-cli
openapi-ts/openapi-typescript webdriverio/webdriverio nextauthjs/next-auth
better-auth/better-auth supabase/supabase-js triggerdotdev/trigger.dev
ionic-team/capacitor NativeScript/NativeScript invertase/react-native-firebase
software-mansion/react-native-screens wix/Detox prisma/prisma
apollographql/federation vuejs/vue-cli vuetifyjs/vuetify
vuepress/ecosystem solidjs-community/solid-primitives salesforce/lwc
stitchesjs/stitches akveo/nebular grafana/plugin-tools
sanity-io/sanity mastra-ai/mastra effector/effector
nanostores/nanostores onflow/fcl-js toss/overlay-kit
logto-io/logto airtable/blocks berstend/puppeteer-extra
payloadcms/payload tailwindlabs/tailwindcss-intellisense elastic/apm-agent-rum-js
elastic/eui opensearch-project/oui WalletConnect/walletconnect-monorepo
ethers-io/ethers.js ChainSafe/web3.js dataform-co/dataform
unleash/unleash apache/arrow-js BuilderIO/partytown
microsoft/fluentui-react-native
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110","review-git111","confirm-git111"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
