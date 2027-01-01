"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

SINGLE = '''
chalk/ansi-styles nodejs/undici discordjs/collection
d3/d3-scale d3/d3-color d3/d3-interpolate d3/d3-shape d3/d3-geo
koajs/router koajs/koa fastify/fast-json-stringify fastify/fastify-plugin
isaacs/node-glob gotenberg/gotenberg
expressjs/morgan expressjs/body-parser expressjs/compression expressjs/session
jaredhanson/passport passport-next/passport-oauth2
node-cache/node-cache OptimalBits/bull
chaijs/chai eslint/eslint-scope jquery/jquery-migrate
caolan/async sindresorhus/execa sindresorhus/p-limit sindresorhus/got
node-fetch/node-fetch axios/axios pillarjs/path-to-regexp
npm/node-semver npm/ini chalk/chalk-cli bitcoinjs/bitcoinjs-lib
zodjs/zod jquense/yup reactjs/react-transition-group 
facebook/create-react-class markdown-it/markdown-it
date-fns/date-fns dayjs/dayjs jashkenas/underscore
graphql/graphql-js mochajs/mocha mrdoob/three.js
sebastienros/jint airbnb/enzyme i18next/i18next
i18next/react-i18next typicode/json-server pugjs/pug
codemirror/codemirror5 remarkablemark/html-react-parser
webpack/webpack-cli postcss/autoprefixer
socketio/engine.io-client reduxjs/react-redux
mrmlnc/fast-glob markdown-it/linkify-it jshint/jshint
'''.split()
MONO = '''
Shopify/quilt Shopify/polaris Shopify/theme-tools
unjs/nitro unjs/unbuild unjs/unplugin 
jestjs/jest eslint/rewrite eslint-stylistic/eslint-stylistic
changesets/changesets pnpm/pnpm verdaccio/verdaccio
lerna/lerna yarnpkg/berry npm/cli
unocss/unocss ant-design/pro-components
vuejs/pinia vuejs/router vuejs/devtools vuejs/vitepress
vueuse/vueuse vuejs/vuefire nuxt/nuxt
tailwindlabs/tailwindcss mui/mui-x radix-ui/primitives 
pmndrs/react-three-fiber pmndrs/zustand
react-dnd/react-dnd remix-run/react-router vercel/swr
react-navigation/react-navigation
ionic-team/stencil angular-eslint/angular-eslint
apollographql/apollo-server urql-graphql/urql
supabase/supabase-js prisma/prisma trpc/trpc
TanStack/form TanStack/table TanStack/virtual TanStack/bling TanStack/router
facebook/lexical ueberdosis/tiptap ianstormtaylor/slate
codemirror/view codemirror/legacy-modes
reduxjs/redux-toolkit
adobe/react-spectrum microsoft/fluentui microsoft/rushstack 
floating-ui/floating-ui vercel/turborepo 
xtermjs/xterm.js typeorm/typeorm nestjs/nest
effect-ts/effect fp-ts/core angular/angular-cli 
StorybookJS/addon-svelte-csf renovatebot/renovate
redwoodjs/redwood blitz-js/blitz ts-rest/ts-rest
mswjs/msw playwright-community/playwright-extra
facebook/docusaurus eslint/espree nuxt/content 
n8n-io/n8n grafana/grafana electron/forge 
tamagui/tamagui pmndrs/react-spring stripe/stripe-js
vanilla-extract-css/vanilla-extract styled-components/styled-components
open-telemetry/opentelemetry-js 
aws-amplify/amplify-js googleapis/google-cloud-node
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
    if (len(paths)>3000 or n>3000 or len({p for _,q in events for p in q})>2200 or len(events)<15):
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18","review-git19"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
