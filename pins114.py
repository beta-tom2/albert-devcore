"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

# Use the first 12 eligible singles and 12 monorepos for AC, then AD,
# then six reserves per stratum. Up to 12 other projects with a change
# of 97+ files form an independent, descriptive stress sample.
# Compare every qualifying commit ID against earlier projects and each
# other in metadata selection before scoring any project.
SINGLE = '''
darkreader/darkreader maptalks/maptalks.js liriliri/eruda
sortablejs/Sortable automerge/automerge goldfire/howler.js
naptha/tesseract.js final-form/react-final-form ag-grid/ag-grid
riot/riot mqttjs/MQTT.js trufflesuite/ganache
mailchimp/mailchimp-marketing-node realworld-dev/react-redux-realworld-example-app auth0/express-openid-connect
elk-zone/elk nosir/cleave.js jonschlinkert/micromatch
kimmobrunfeldt/progressbar.js niklasvh/html2canvas TiddlyWiki/TiddlyWiki5
Hoppscotch/hoppscotch qriousjs/qrious radareorg/radare2-webui
nolimits4web/swiper livekit/client-sdk-js dataarts/dat.gui
fast-check/fast-check katspaugh/wavesurfer.js heartbeats/gulp-cached
wix/react-native-calendars stone-jin/vite-plugin-qiankun serverless/serverless
bpampuch/pdfmake docsifyjs/docsify swimlane/ngx-datatable
formio/formio.js node-red/node-red auth0/node-auth0
papaparse/papaparse n8n-io/n8n rsms/markdown-wasm
yabwe/medium-editor Vincit/objection.js digitalbazaar/forge
mishoo/UglifyJS ONLYOFFICE/sdkjs ChartistJS/chartist
open-cli-tools/concurrently braintree/braintree-web kaltura/playkit-js
gulpjs/gulp madebymany/sir-trevor-js qdrant/qdrant-js
trekhleb/javascript-algorithms reactstrap/reactstrap quilljs/quill
release-it/release-it mendix/atlas-ui-framework swagger-api/swagger-ui
cloudinary/cloudinary_npm SGrondin/bottleneck parallax/jsPDF
panva/jose twilio/twilio-node wix/react-native-navigation
palantir/tslint node-config/node-config adonisjs/core
googlemaps/js-markerclusterer apache/cordova-lib devbridge/jQuery-Autocomplete
yjs/yjs johnnyreilly/ts-loader parquetjs/parquetjs
node-sqlite3/node-sqlite3 OpenZeppelin/openzeppelin-contracts BabylonJS/Babylon.js
greensock/GSAP jasmine/jasmine magento/pwa-studio
jwplayer/jwplayer anomalyco/opentui remarkablemark/html-react-parser
pact-foundation/pact-js prismjs/prism lint-staged/lint-staged
gotwarlost/istanbul cash-dom/cash vite-pwa/vite-plugin-pwa
techfort/LokiJS protocolbuffers/protobuf-javascript webtorrent/webtorrent
okta/okta-auth-js testcafe/testcafe-hammerhead harshzalavadiya/react-select-search
johnpapa/vscode-peacock core-js/core-js casbin/node-casbin
mattboldt/typed.js testing-library/react-testing-library frappe/datatable
mailgun/mailgun.js gruntjs/grunt mammothjs/mammoth.js
couchbase/couchnode feross/buffer josdejong/mathjs
frappe/charts mozilla/pdf.js sizzlejs/sizzle
typedoc-plugin-markdown/typedoc-plugin-markdown node-schedule/node-schedule twbs/bootstrap
SheetJS/sheetjs sails/sails ngx-translate/core
stdlib-js/stdlib cypress-io/cypress-realworld-app windicss/windicss
level/levelup jhipster/generator-jhipster actions/toolkit
coreui/coreui-free-bootstrap-admin-template telegraf/telegraf gcanti/io-ts
lokesh/lightbox2 socketcluster/socketcluster-client nordhealth/nord
immortal-db/immortal-db systemjs/systemjs testing-library/dom-testing-library
easyui/jquery-easyui juliangarnier/anime karma-runner/karma
openseadragon/openseadragon tiptap/tiptap motiondivision/motion
martpie/museeks janl/mustache.js bower/bower
azu/release-changelog node-redis/node-redis sanniassin/react-input-mask
DavidAnson/markdownlint playcanvas/engine skidding/flatris
nightwatchjs/nightwatch hyperledger/fabric-sdk-node locomotivejs/locomotive
ldapjs/node-ldapjs puffinsoft/prism-react-renderer knockout/knockout
tinymce/tinymce sortables/Sortable grpc/grpc-node
effector/effector infusion/jQuery-webcam jspm/systemjs
gcanti/fp-ts openpgpjs/openpgpjs chrisvfritz/prerender-spa-plugin
saadeghi/daisyui avajs/ava exceljs/exceljs
eemeli/yaml gajus/eslint-plugin-jsdoc grammYjs/grammY
browserstate/history.js bramp/js-sequence-diagrams bullmq/bullmq
meteor/meteor handsoncode/hyperformula alvarotrigo/fullPage.js
sendgrid/sendgrid-nodejs stripe/stripe-node lovell/sharp
level/abstract-level denoland/fresh
'''.split()
MONO = '''
cypress-io/cypress material-components/material-web openreplay/openreplay
pnp/pnpjs MetaMask/metamask-sdk rjsf-team/react-jsonschema-form
medikoo/es5-ext particles-bg/particles-bg uber/baseweb
stagewise-io/stagewise vega/vega opensearch-project/oui
modelcontextprotocol/typescript-sdk ethereumjs/ethereumjs-monorepo posthog/posthog-js
solana-foundation/solana-web3.js tinyhttp/tinyhttp reatom/reatom
mosaic-design-system/mosaic getsentry/sentry-react-native arto-app/Arto
home-assistant/frontend NomicFoundation/hardhat aidenybai/million
tauri-apps/tauri base-ui/base-ui vaadin/web-components
monaco-editor/monaco-vscode-api run-llama/llamaindexts react-page/react-page
semantic-release/semantic-release directus/directus MetaMask/sdk
safe-global/safe-core-sdk mantinedev/mantine aws-samples/aws-serverless-express
capricorn86/happy-dom apache/echarts metamask/snaps
enterprise-angular/ngx-admin web3-storage/w3up imba/imba
vuelidate/vuelidate Primefaces/primevue elysiajs/elysia
shopware/frontends solana-program/token-2022 onflow/flow-js-testing
cssinjs/styled-jss instructure/instructure-ui graphql-nexus/nexus
storybookjs/storybook rudderlabs/rudder-sdk-js swagger-api/swagger-js
godaddy/terminus melt-ui/melt-ui TypeCellOS/BlockNote
brick-design/react-visual-editor nrwl/nx datadog/browser-sdk
sanisoclem/docusaurus surveyjs/survey-library wyw-in-js/wyw-in-js
trufflesuite/truffle dfinity/agent-js mjackson/remix
oclif/oclif andrewbranch/arethetypeswrong.github.io primer/react
oclif/core SeleniumHQ/selenium rocket-tools/rocket
rx-angular/rx-angular saleor/saleor-dashboard ecomfe/san
nozzle/react-static hey-api/openapi-ts stoplightio/spectral
directus/sdk popmotion/popmotion apify/crawlee
nx-tools/nx-tools lingui/js-lingui coinbase/coinbase-wallet-sdk
strapi/strapi bugsnag/bugsnag-js utopia-group/utopia
wordpress/gutenberg stripe/stripe-react-native amannn/next-intl
carbon-design-system/carbon zeplin/connected-components reka-ui/reka-ui
appwrite/sdk-for-web supabase/auth-helpers feathersjs/feathers
stoplightio/elements mjmlio/mjml drizzle-team/drizzle-orm
anchor-protocol/anchor.js denoland/dnt ecomfe/vue-echarts
seek-oss/braid-design-system graphprotocol/graph-tooling graphql-editor/graphql-editor
yahoo/serialize-javascript liveblocks/liveblocks berstend/puppeteer-extra
graphile/graphile-engine reown-com/appkit liferay/liferay-frontend-projects
openshift/console ChainSafe/web3.js material-components/material-components-web
btc-vision/btc-vision ethereum/remix-project lukeautry/tsoa
primefaces/primereact shadcn-ui/ui convex-dev/convex-js
neon-tech/neon apollo-elements/apollo-elements getsentry/sentry-javascript
polkadot-js/api analogjs/analog onflow/fcl-js
nerdbord/react-native-ui-lib palantir/blueprint cssinjs/jss
styled-system/styled-system huntabyte/shadcn-svelte Vant-ui/vant
graphile/crystal capawesome-team/capacitor-plugins medusajs/medusa
honkit/honkit rainbow-me/rainbowkit surveyjs/survey-creator
spinnaker/deck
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
                mass_queries=sum(large),commits=[cid for cid,_ in events],order=order,skip=0,paths=len(paths))

def probe(order,category,group,project):
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        env=h.environment(base/"home")
        env.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="http.followRedirects", GIT_CONFIG_VALUE_0="false")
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110","review-git111","confirm-git111","review-git112","confirm-git112","review-git113"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
