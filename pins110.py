"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

SINGLE = '''
jquery/jquery-validation babel/babel-loader 
postcss/postcss-import postcss/postcss-load-config
websockets/ws sindresorhus/query-string
reduxjs/redux-thunk lodash/lodash-cli axios/axios-mock-adapter
react-dropzone/react-dropzone react-hook-form/resolvers
validatorjs/validator.js josephg/baobab
cheeriojs/cheerio cheeriojs/dom-serializer
moment/luxon axios/axios-retry
benjamn/recast estree/estree acornjs/acorn
chaijs/chai-spies facebook/jscodeshift
Marak/colors.js dompurify/dompurify cure53/DOMPurify
nodejs/readable-stream nodejs/node-gyp nodejs/nodejs.org
ljharb/qs node-formidable/formidable
nodejs/require-in-the-middle jprichardson/node-fs-extra
jaredhanson/passport-oauth2 yargs/yargs-parser
unjs/ofetch unjs/defu unjs/ufo unjs/h3
vuejs/vuex vuejs/vue-router
flatpickr/flatpickr lodash/lodash.com
sweetalert2/sweetalert2 sweetalert/sweetalert
react-component/select react-component/table
uuidjs/uuid immerjs/immutable-js
winstonjs/winston expressjs/cors fastify/fast-json-stringify
node-schedule/node-schedule sequelize/cli
brianc/node-pg-cursor postalsys/nodemailer
graphql/express-graphql googleapis/nodejs-common
graphql/graphql-playground balderdashy/sails
Leaflet/Leaflet Leaflet/Leaflet.draw
hammerjs/hammer.js jonschlinkert/gray-matter
novnc/noVNC MobXjs/mobx-react
Handlebars-Lang/handlebars.js eslint/espree
adrai/flowchart.js chalk/ansi-regex
markedjs/marked-terminal rollup/rollup-plugin-commonjs
serverless/serverless-rest-api-with-dynamodb
rails/webpacker sideway/joi
hapi/hapi hapijs/hapi
webpack-contrib/css-loader webpack-contrib/style-loader webpack-contrib/sass-loader
webpack-contrib/terser-webpack-plugin webpack-contrib/copy-webpack-plugin
webpack-contrib/html-webpack-plugin jantimon/html-webpack-plugin
rollup/rollup-plugin-node-resolve svg/svgo
openlayers/openlayers highlightjs/highlight.js
videojs/video.js videojs/http-streaming
nodejs/node-semver redis/ioredis redis/node-redis
conventional-changelog/commitlint
svgdotjs/svg.js mezzoblue/csszengarden 
zenorocha/clipboard.js date-fns/tz dotenv-org/dotenv-vault
ramda/ramda Ramda/ramda-fantasy
checkly/checkly-cli immerjs/use-immer
'''.split()
MONO = '''
vite-pwa/vite-plugin-pwa unplugin/unplugin-vue-components
vercel/ai vercel/commerce vercel/turbo 
changesets/action typescript-eslint/typescript-eslint
angular/angular-devkit angular/ng-packagr
pnpm/action-setup sveltejs/language-tools sveltejs/kit
sveltejs/svelte-eslint-parser sveltejs/eslint-plugin-svelte
sveltejs/vite-plugin-svelte
QwikDev/qwik SolidJS/solid solidjs/solid-primitives solidjs/solid-router
redwoodjs/sdk shopify/flash-list shopify/react-native-skia
TanStack/query TanStack/ranger tanstack/pacer tanstack/store tanstack/config
tanstack/intent tanstack/cli tanstack/hotkeys tanstack/ai
remix-run/remix remix-run/history react-hook-form/react-hook-form 
reactjs/reactjs.org 
storybookjs/addon-designs
graphql-kit/graphql-voyager graphql-hive/graphql-tools dotansimha/graphql-tools
graphql-hive/graphql-code-generator apollographql/apollo-tooling
emotion-js/emotion chakra-ui/ark chakra-ui/chakra-ui
mui/base-ui mui/material-ui mui/toolpad
adobe/helix-shared
microsoft/vscode-eslint microsoft/playwright microsoft/vscode-languageserver-node
microsoft/vscode-js-debug microsoft/TypeScript-React-Starter
microsoft/react-native-windows microsoft/fast microsoft/kiota-abstractions-js
electron/packager electron/electron-builder electron/quick-start
prisma/prisma-client-js prisma/language-tools
drizzle-team/drizzle-orm mikro-orm/mikro-orm
typeorm/typeorm-model-generator sequelize/sequelize
brianc/node-postgres socketio/socket.io nestjs/graphql nestjs/schematics
honojs/hono honojs/middleware honojs/website
express-validator/express-validator fastify/fastify
trpc/examples-next-prisma-starter
ionic-team/capacitor-plugins ionic-team/ionic-native
expo/router react-native-community/cli 
software-mansion/react-native-reanimated 
software-mansion/react-native-screens
react-native-webview/react-native-webview
react-native-community/react-native-masked-view
react-native-elements/react-native-render-html
react-native-community/react-native-windows
react-native-documents/document-picker
sanity-io/ui sanity-io/cli portabletext/editor 
tinacms/tinacms strapi/strapi
directus/directus payloadcms/payload 
mui/mui-base
backstage/backstage polarisjs/polaris
prismicio/slice-machine
tiptap/tiptap ckeditor/ckeditor5
facebook/relay-compiler 
unifiedjs/unified remarkjs/remark remarkjs/remark-lint
rehypejs/rehype rehypejs/rehype-minify
micromark/micromark
pmndrs/drei pmndrs/react-three-fiber
visgl/react-map-gl deck-gl/deck.gl visgl/deck.gl visgl/luma.gl
vitest-dev/vitest vitejs/vite-plugin-react vitejs/vite-plugin-vue
vitejs/vite-plugin-vue2 
rspack-contrib/rsbuild web-infra-dev/rsbuild 
webpack/webpack-dev-middleware webpack/webpack.js.org
stylelint/stylelint-config-standard antfu/eslint-config
storybookjs/test-runner storybookjs/storybook-test
nuxt/modules nuxt/ui nuxt-modules/i18n
vuejs/vue-loader vuejs/vetur vuejs/core
NervJS/taro alibaba/ice umijs/umi
keplergl/kepler.gl dataform-co/dataform
vuepress/core vuepress/ecosystem
framer/motion motiondivision/motion 
formatjs/formatjs lodash/lodash 
effect-ts/schema modern-js-dev/modern.js 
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19","confirm-git19"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
