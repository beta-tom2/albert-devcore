"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

# AI and AJ use 12 single projects and 12 monorepos each, plus
# two reserves per stratum. Exclude prior projects and owner families.
# Classify both groups on the immutable training tree before scoring.
CASES = '''
nestjsx/crud farm-fe/farm actions/toolkit
TDesignOteam/tdesign-react calcom/cal.com typicode/husky
apache/cordova-lib growthbook/growthbook aave/aave-utilities
typicode/json-server potree/potree Iconify/iconify
MrRio/jsPDF element-plus/element-plus xyflow/xyflow
getstream/stream-chat-react openapitools/openapi-generator-cli rollbar/rollbar.js
TwentyHQ/twenty ckeditor/ckeditor5 totaljs/framework
bigcommerce/checkout-js ricky0123/vad leaverou/awesomplete
dolanmiu/docx metaplex-foundation/umi configcat/js-sdk
dropzone/dropzone multiformats/js-multiformats ably/ably-js
wavesurfer-js/wavesurfer.js carbon-design-system/carbon-for-ibm-dotcom nocobase/nocobase
ng-bootstrap/ng-bootstrap jpudysz/react-native-unistyles plane-dev/plane
react-native-google-signin/google-signin lovell/sharp typeorm/typeorm
level/abstract-level transloadit/uppy nrwl/nx-console
ether/etherpad-lite ledgerhq/ledger-live react-native-webrtc/react-native-webrtc
isomorphic-git/isomorphic-git grapesjs/grapesjs aptos-labs/aptos-ts-sdk
nightwatchjs/nightwatch coinbase/onchainkit prismjs/prism
Tonejs/Tone pouchdb/pouchdb tusen-ai/naive-ui
zeego/zeego mebjas/html5-qrcode react-icons/react-icons
nuxt-modules/i18n storybookjs/addon-svelte-csf neondatabase/serverless
layui-vue/layui-vue anomalyco/opentui slevithan/regex
marko-js/marko ionorg/ion-sdk-js primefaces/primeNG
juliangruber/brace-expansion sendbird/sendbird-uikit-react salesforce/lwc
mozilla/pdf.js typefox/monaco-languageclient pothos-graphql/pothos
biomejs/biome retejs/rete gregberge/svgr
jsplumb/jsplumb node-cache/node-cache libsql/libsql-client-ts
level/levelup xtermjs/xterm.js WalletConnect/walletconnect-monorepo
headlamp-k8s/headlamp json5/json5 quilljs/quill
commitizen/cz-cli whatwg/fetch postmanlabs/postman-runtime
Mermaid-Chart/mermaid-chart-extensions wundergraph/wundergraph bee-queue/bee-queue
keplergl/kepler.gl kelektiv/node-cron typedoc2md/typedoc-plugin-markdown
react-native-tvos/react-native-tvos swc-project/swc pocketbase/js-sdk
NervJS/taro pqina/filepond byteds/iconpark
unleash/unleash gitbrent/PptxGenJS nteract/nteract
devbridge/jQuery-Autocomplete park-ui/park-ui triplit-dev/triplit
graphql-compose/graphql-compose blueimp/JavaScript-Load-Image daybrush/moveable
electric-sql/electric eclipse-theia/theia polkadot-api/polkadot-api
launchdarkly/js-core cloudscape-design/components parcel-bundler/parcel
apache/arrow-js foalts/foal pubnub/javascript
plotly/plotly.js remarkablejs/remarkable styletron/styletron
unovue/reka-ui SushiSwap/sushi react-native-svg/react-native-svg
josephg/ShareJS cds-snc/platform-forms-client ag-grid/ag-charts
typesense/typesense-js dygraphs/dygraphs nodegit/nodegit
fengyuanchen/cropperjs remotion-dev/remotion outline/outline
soldair/node-qrcode rolldown/rolldown highcharts/highcharts
neo4j/neo4j-javascript-driver medplum/medplum SAP/ui5-webcomponents
wikimedia/VisualEditor near-wallet-selector/wallet-selector resend/react-email
thirdweb-dev/js openseadragon/openseadragon appsmithorg/appsmith
tsed/tsed floating-vue/floating-vue Uniswap/sdks
tanem/react-svg theme-ui/theme-ui typegoose/typegoose
near/near-api-js privatenumber/tsx yaireo/tagify
payloadcms/payload hyperlane-xyz/hyperlane-monorepo ffmpegwasm/ffmpeg.wasm
react-native-device-info/react-native-device-info oxc-project/oxc observablehq/plot
prosemirror/prosemirror knocklabs/javascript pubkey/rxdb
Vant-ui/vant nimiq/qr-scanner mifi/lossless-cut
yjs/yjs eggjs/egg telegraf/telegraf
bitcoinjs/bitcoinjs-lib ethereum-optimism/optimism NomicFoundation/hardhat
ts-essentials/ts-essentials rome/tools mxgraph/mxgraph
tldraw/tldraw lowdefy/lowdefy napi-rs/napi-rs
magento/pwa-studio mcollina/autocannon swagger-api/swagger-ui
toss/slash effect-ts/effect nocodb/nocodb
jupyter/notebook archiverjs/node-archiver authzed/authzed-node
css-hooks/css-hooks callstackincubator/react-native-builder-bob slidevjs/slidev
veramo/veramo react-native-video/react-native-video ibm/carbon-addons-iot-react
prevwong/craft.js visactor/vchart cytoscape/cytoscape.js
popmotion/popmotion hagopj13/node-express-boilerplate phosphor-icons/react
ant-design/pro-components davidshimjs/qrcodejs nhn/tui.editor
madebymany/sir-trevor-js loopbackio/loopback-next code-hike/codehike
node-schedule/node-schedule udecode/plate chromaui/chromatic-cli
pact-foundation/pact-js graphcommerce-org/graphcommerce fp-ts/core
tabler/tabler-icons pixijs-userland/spine toeverything/blocksuite
vikejs/vike nestjs-mod/nestjs-mod activepieces/activepieces
mdx-editor/editor mongodb-js/compass Shoelace-style/shoelace
dcloudio/uni-app vue-email/vue-email jupyter-widgets/ipywidgets
agenda/agenda vendure-ecommerce/vendure refinedev/refine
jupyterlite/jupyterlite tooljet/tooljet froala/wysiwyg-editor
nativewind/nativewind matrix-org/matrix-js-sdk swagger-api/swagger-js
lottie-react-native/lottie-react-native Nozbe/WatermelonDB jonschlinkert/micromatch
cosmos-kit/cosmos-kit clauderic/dnd-kit hotwired/stimulus
iarna/toml summernote/summernote ethers-io/ethers.js
react-native-async-storage/async-storage mermaid-js/mermaid editor-js/list
nitrojs/nitro windmill-labs/windmill strongloop/loopback
openlayers/openlayers novuhq/novu astro-community/astro-embed
NethermindEth/starknet.js goldbergyoni/nodebestpractices formbricks/formbricks
terra-money/terra.js lightning-js/renderer mystenlabs/sui
hasura/graphql-engine svelte-add/svelte-add pusher/pusher-js
kysely-org/kysely patternfly/patternfly-react zxing-js/library
capawesome-team/capacitor-plugins react-native-picker/picker graphql-markdown/graphql-markdown
CesiumGS/cesium Handsontable/hyperformula adazzle/react-data-grid
directus-labs/extensions triggerdotdev/trigger.dev drawdb-io/drawdb
steveukx/git-js
'''.split()
WINDOW = 200
def count(repo, env, project, order):
    def git(*args):
        return h.command(repo, env, "git", *args, timeout=55)
    hashes = git("rev-list","--first-parent","--max-count=301","FETCH_HEAD").splitlines()
    if len(hashes)<301:
        return
    train,tip=hashes[200],hashes[0]
    paths,events=h.split(repo,env,train,tip,window=WINDOW)
    tree=git("ls-tree","-r","--name-only","-z",train).split("\0")
    roots={p[:-12] for p in tree if re.fullmatch(r"(?:[a-zA-Z0-9._-]+/)?(?:packages|libs|modules|projects|plugins|integrations|clients|workspaces)/[^/]+/package.json",p)}
    group="mono" if len(roots)>=2 else "single"
    names=[len(q) for _,q in events]
    n=sum(names)
    large=[v for v in names if v>=97]
    if (len(paths)>3000 or n>3200 or len({p for _,q in events for p in q})>2200 or len(events)<12):
        return
    return dict(category="normal",roots=len(roots),project=project,group=group,train=train,tip=tip,
                window=WINDOW,events=len(events),queries=n,large=len(large),
                mass_queries=sum(large),commits=[cid for cid,_ in events],order=order,skip=0,paths=len(paths))

def probe(order,project):
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        env=h.environment(base/"home")
        env.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="http.followRedirects", GIT_CONFIG_VALUE_0="false")
        repo=base/"source"
        h.command(base,env,"git","init","-q","--bare","--template=",repo)
        depth=350
        h.command(repo,env,"git","fetch","-q","--no-tags","--no-recurse-submodules",
                  "--filter=blob:none",f"--depth={depth}","https://github.com/"+project+".git","HEAD",timeout=42)
        row=count(repo,env,project,order)
        if row:
            print("PIN "+json.dumps(row,separators=(",",":")),flush=True)
        else:
            print("SKIP",project,flush=True)

if __name__=="__main__":
    known={p.casefold() for p in h.SPLITS}
    home=Path(h.__file__).parent
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110","review-git111","confirm-git111","review-git112","confirm-git112","review-git113","review-git114","mass-git114","review-git115","review-git116"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,project in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
