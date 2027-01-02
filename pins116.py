"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

# AG and AH use 12 single projects and 12 monorepos each, plus
# two reserves per stratum. Exclude prior projects and owners.
SINGLE = []
MONO = '''
chromaui/chromatic-cli nrwl/nx-console parcel-bundler/parcel
farm-fe/farm napi-rs/napi-rs swc-project/swc
oxc-project/oxc rolldown/rolldown lightning-js/renderer
typegoose/typegoose typeorm/typeorm kysely-org/kysely
payloadcms/payload libsql/libsql-client-ts triplit-dev/triplit
neondatabase/serverless electric-sql/electric Nozbe/WatermelonDB
hasura/graphql-engine graphcommerce-org/graphcommerce vendure-ecommerce/vendure
calcom/cal.com TwentyHQ/twenty plane-dev/plane
medplum/medplum code-hike/codehike remeda/remeda
effect-ts/effect fp-ts/core mdx-editor/editor
ckeditor/ckeditor5 prosemirror/prosemirror tldraw/tldraw
xyflow/xyflow retejs/rete prevwong/craft.js
grapesjs/grapesjs toeverything/blocksuite typefox/monaco-languageclient
outline/outline ether/etherpad-lite ibm/carbon-addons-iot-react
carbon-design-system/carbon-for-ibm-dotcom patternfly/patternfly-react primefaces/primeNG
ng-bootstrap/ng-bootstrap TDesignOteam/tdesign-react DevExpress/devextreme-reactive
salesforce/lwc SAP/ui5-webcomponents unovue/reka-ui
nuxt-modules/i18n bootstrap-vue-next/bootstrap-vue-next element-plus/element-plus
tusen-ai/naive-ui layui-vue/layui-vue ant-design/pro-components
byteds/iconpark Iconify/iconify tabler/tabler-icons
dcloudio/uni-app NervJS/taro jpudysz/react-native-unistyles
react-native-async-storage/async-storage react-native-video/react-native-video react-native-google-signin/google-signin
react-native-picker/picker react-native-tvos/react-native-tvos react-native-device-info/react-native-device-info
theme-ui/theme-ui css-hooks/css-hooks styletron/styletron
callstackincubator/react-native-builder-bob park-ui/park-ui coreui/coreui-react
gregberge/svgr floating-vue/floating-vue Shoelace-style/shoelace
nativewind/nativewind zeego/zeego vue-email/vue-email
resend/react-email react-icons/react-icons phosphor-icons/react
inertiajs/inertia hotwired/stimulus pouchdb/pouchdb
pubkey/rxdb surrealdb/surrealdb.js pothos-graphql/pothos
graphql-compose/graphql-compose graphql-markdown/graphql-markdown wundergraph/wundergraph
loopbackio/loopback-next nestjsx/crud tsed/tsed
eggjs/egg midwayjs/midway foalts/foal
nestjs-mod/nestjs-mod oramasearch/orama typesense/typesense-js
meilisearch/instant-meilisearch searchkit/searchkit refinedev/refine
tooljet/tooljet appsmithorg/appsmith lowdefy/lowdefy
directus-labs/extensions nocobase/nocobase nocodb/nocodb
budibase/budibase formbricks/formbricks triggerdotdev/trigger.dev
activepieces/activepieces windmill-labs/windmill nitrojs/nitro
astro-community/astro-embed storybookjs/addon-svelte-csf slidevjs/slidev
qwikifiers/qwik-ui marko-js/marko svelte-add/svelte-add
vnphanquang/svelte-put toss/slash pocketbase/js-sdk
novuhq/novu knocklabs/javascript getstream/stream-chat-react
sendbird/sendbird-uikit-react ably/ably-js pusher/pusher-js
pubnub/javascript matrix-org/matrix-js-sdk metaplex-foundation/umi
coral-xyz/anchor terra-money/terra.js mystenlabs/sui
aptos-labs/aptos-ts-sdk thirdweb-dev/js WalletConnect/walletconnect-monorepo
cosmos/cosmjs cosmos-kit/cosmos-kit hyperlane-xyz/hyperlane-monorepo
Uniswap/sdks SushiSwap/sushi polkadot-api/polkadot-api
ethers-io/ethers.js NethermindEth/starknet.js coinbase/onchainkit
bitcoinjs/bitcoinjs-lib ledgerhq/ledger-live near/near-api-js
near-wallet-selector/wallet-selector aave/aave-utilities ethereum-optimism/optimism
veramo/veramo privacy-scaling-explorations/zk-kit muxinc/elements
mifi/lossless-cut remotion-dev/remotion ricky0123/vad
xtermjs/xterm.js openlayers/openlayers keplergl/kepler.gl
visactor/vchart highcharts/highcharts nteract/nteract
observablehq/plot apache/arrow-js ag-grid/ag-charts
pixijs-userland/spine CesiumGS/cesium potree/potree
authzed/authzed-node open-feature/js-sdk configcat/js-sdk
launchdarkly/js-core growthbook/growthbook unleash/unleash
postmanlabs/postman-runtime yaireo/tagify mermaid-js/mermaid
Mermaid-Chart/mermaid-chart-extensions cloudscape-design/components headlamp-k8s/headlamp
saleor/storefront bigcommerce/checkout-js zowe/zowe-cli
eclipse-theia/theia eclipse-che/che-dashboard jupyterlab/jupyterlab
jupyter-widgets/ipywidgets jupyterlite/jupyterlite jupyter-book/mystmd
jupyter/notebook cds-snc/platform-forms-client openapitools/openapi-generator-cli
multiformats/js-multiformats rollbar/rollbar.js rome/tools
biomejs/biome dsherret/ts-morph privatenumber/tsx
udecode/plate clauderic/dnd-kit ts-essentials/ts-essentials
vikejs/vike tanem/react-svg cloudinary/js-url-gen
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110","review-git111","confirm-git111","review-git112","confirm-git112","review-git113","review-git114","mass-git114","review-git115"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
