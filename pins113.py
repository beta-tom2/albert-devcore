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
# as AWS. Select the first twelve remaining singles then twelve monos for AA, repeat for
# AB, then retain up to six additional rows of each stratum in the same order.
SINGLE = '''
jonobr1/two.js atomiks/tippyjs primus/primus
eta-dev/eta olifolkerd/tabulator panva/openid-client
agenda/agenda msgpack/msgpack-javascript typestack/class-validator
element-hq/matrix-js-sdk dash-industry-forum/dash.js yeoman/generator
brix/crypto-js jorgebucaran/hyperapp taskforcesh/bullmq
shaka-project/shaka-player yeoman/yo paulmillr/noble-hashes
pkief/vscode-material-icon-theme mithriljs/mithril.js follow-redirects/follow-redirects
browserify/resolve paperjs/paper.js ritwickdey/vscode-live-server
amark/gun oframe/ogl chartist-js/chartist
dracula/visual-studio-code WebReflection/uhtml semantic-release/semantic-release
octokit/core.js unplugin/unplugin-vue-components redhat-developer/vscode-yaml
catppuccin/vscode willmendesneto/ngx-skeleton-loader github/relative-time-element
wojtekmaj/react-pdf peer/peerjs Wojtekmaj/react-calendar
terser/terser BootstrapVue/bootstrap-vue apexcharts/apexcharts.js
vueform/multiselect interactjs/interact.js jitsi/jitsi-meet
vitaly-t/pg-promise streetsidesoftware/vscode-spell-checker paulmillr/noble-curves
goldfire/howler.js cypress-io/cypress-realworld-app playcanvas/engine
dcastil/tailwind-merge casbin/node-casbin gruntjs/grunt
rough-stuff/rough mishoo/UglifyJS breejs/bree
saadeghi/daisyui dailymotion/hls.js digitalbazaar/forge
release-it/release-it knockout/knockout formulahendry/vscode-code-runner
gotwarlost/istanbul livekit/client-sdk-js Tonejs/Tone
techfort/LokiJS frappe/datatable gajus/eslint-plugin-jsdoc
eemeli/yaml RxDB/rxdb s-yadav/react-number-format
janl/mustache.js fabricjs/fabric.js sails/sails
riot/riot twbs/bootstrap trekhleb/javascript-algorithms
PrismJS/prism katspaugh/wavesurfer.js gcanti/fp-ts
panva/jose juliangarnier/anime processing/p5.js
johnpapa/vscode-peacock DavidAnson/markdownlint swimlane/ngx-datatable
mrmlnc/fast-glob observablehq/plot typestack/class-transformer
windicss/windicss cloudinary/cloudinary_npm openpgpjs/openpgpjs
mermaid-js/mermaid gcanti/io-ts gulpjs/gulp
darkreader/darkreader final-form/react-final-form
'''.split()
MONO = '''
commercetools/commercetools-sdk-typescript libp2p/js-libp2p superfaceai/one-sdk
Salesforce/cli farcasterxyz/miniapps gitpod-io/gitpod
langfuse/langfuse-js alpinejs/alpine trufflesuite/truffle
CopilotKit/CopilotKit nxext/nx-extensions nativescript-community/ui-drawer
appwrite/sdk-for-web vendure-ecommerce/vendure backstage/backstage
rancher/dashboard blockprotocol/blockprotocol honeycombio/honeycomb-opentelemetry-web
shadcn-ui/ui vidstack/player appium/appium
MetaMask/metamask-sdk logaretm/vee-validate mrousavy/react-native-vision-camera
jimp-dev/jimp ipfs/helia emberjs/data
fabian-hiller/valibot anza-xyz/kit RooCodeInc/Roo-Code
dexie/Dexie.js fp-ts/core mermaid-js/zenuml
lucia-auth/lucia gutenye/denodb tolgee/tolgee-js
storyblok/monoblok design-systems/cli stenciljs/output-targets
cline/cline honeybadger-io/honeybadger-js ariakit/ariakit
taiga-family/taiga-ui uniforms-community/uniforms tsed/tsed
xaviergonz/mobx-keystone theatre-js/theatre ngxs/store
shikijs/shiki asyncapi/generator ng-select/ng-select
convex-dev/convex-js toeverything/AFFiNE toss/es-toolkit
epicmaxco/vuestic-ui FlowiseAI/Flowise continuedev/continue
cosmjs/cosmjs stylexjs/stylex wyw-in-js/wyw-in-js
nozzle/react-static sinclairzx81/typebox ant-design/ant-design-mobile
capawesome-team/capacitor-plugins openlayers/ol-mapbox-style gutenye/ocr.js
hatemhosny/livecodes chainapsis/keplr-wallet shopware/frontends
ibm/plex meteor/meteor assistant-ui/assistant-ui
lingui/js-lingui popmotion/popmotion graphql-nexus/nexus
nstudio/nativescript-plugins emberjs/ember.js ngneat/elf
chromaui/chromatic-cli stoplightio/spectral supertokens/supertokens-auth-react
scalar/scalar middyjs/middy pouchdb/pouchdb
storyblok/storyblok-js-client rudderlabs/rudder-sdk-js platejs/plate
vega/vega run-llama/llamaindexts exodusmovement/exodus-hydra
ipfs/js-ipfs eclipse-theia/theia modelcontextprotocol/servers
coinbase/onchainkit TypeCellOS/BlockNote surveyjs/survey-creator
analogjs/analog graphql-compose/graphql-compose reown-com/appkit
markuplint/markuplint vuelidate/vuelidate effector/patronum
rjsf-team/react-jsonschema-form embroider-build/embroider graphql-editor/graphql-editor
web3/web3.js cssinjs/jss surveyjs/survey-library
backstage/community-plugins NomicFoundation/hardhat gvergnaud/ts-pattern
arktypeio/arktype cucumber/messages bugsnag/bugsnag-js
getsentry/sentry-react-native bigcommerce/checkout-sdk-js golemfactory/golem-js
finos/perspective kysely-org/kysely huntabyte/shadcn-svelte
lukeautry/tsoa primefaces/primeuix codemod/codemod
clerk/javascript AzureAD/microsoft-authentication-library-for-js devexpress/testcafe
nuxt-modules/i18n svelte-add/svelte-add mjmlio/mjml
marko-js/marko Uniswap/sdks amannn/next-intl
swc-project/swc stoplightio/elements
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19","review-git110","review-git111","confirm-git111","review-git112","confirm-git112"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
