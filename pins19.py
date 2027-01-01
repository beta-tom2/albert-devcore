"""One-time metadata-only discovery. No indexer or ranking code is invoked."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

SINGLE = '''
eslint/eslintrc eslint/js sinonjs/nise sinonjs/samsam eslint-community/eslint-utils
postcss/postcss-selector-parser d3/d3-array d3/d3-time d3/d3-format d3/d3-hierarchy
select2/select2 jquery/jquery-ui jquery-validation/jquery-validation
tweenjs/tween.js chartjs/chartjs-plugin-zoom 
angular-ui/bootstrap mongodb/node-mongodb-native 
downshift-js/downshift nodejs/node-addon-api 
chalk/chalk expressjs/serve-static expressjs/cookie-parser

graphql/dataloader graphql/graphql-relay-js
d3/d3-shape d3/d3-selection webpack/webpack-dev-server
jest-community/eslint-plugin-jest jsx-eslint/eslint-plugin-react
sindresorhus/eslint-plugin-unicorn moment/moment krisk/Fuse
nodejs/node-core-utils micromatch/micromatch immerjs/immer
vitest-dev/coverage-istanbul remix-run/history jashkenas/coffeescript
facebook/regenerator visionmedia/debug 
chaijs/chai-as-promised reduxjs/reselect
'''.split()
MONO = '''
graphql-hive/graphql-inspector microsoft/kiota-typescript codesandbox/sandpack
aurelia/aurelia adobe/spectrum-web-components sveltejs/cli solidjs/solid-start
ionic-team/stencil-ds-output-targets chakra-ui/zag callstack/react-native-builder-bob
react-native-elements/react-native-elements 
tailwindlabs/headlessui angular/components storybookjs/storybook
vuejs/language-tools sveltejs/vite-plugin-svelte-inspector
testing-library/dom-testing-library vuejs/vitepress
ionic-team/capacitor react-native-community/react-native-tab-view
sanity-io/sanity vuejs/vue-cli nrwl/nx
microsoft/tsdoc microsoft/TypeScript-Website
gatsbyjs/gatsby eslint/eslint-stylistic
tamagui/one TanStack/db TanStack/devtools
withastro/astro pmndrs/xr
ant-design/ant-design-mobile facebook/relay
mantinedev/mantine mdx-js/mdx
jest-community/jest-extended 
salesforce/lwc yarnpkg/website
ionic-team/ionic-framework

puppeteer/puppeteer electron-userland/electron-builder
Shopify/shopify-app-js vuejs/vue-test-utils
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
    for stem in ["pilot","cohort","forecast","confirm","review-git16","review-git17","review-git18","confirm-git18","mass-git18"]:
        known.update(r["project"].casefold() for r in json.loads((home/(stem+".json")).read_text()))
    known.update(json.loads(l)["project"].casefold() for l in (home/"field-results.jsonl").read_text().splitlines())
    for i,(category,group,project) in enumerate(CASES):
        if i%12!=int(sys.argv[1]) or project.casefold() in known:
            continue
        try:
            probe(i,category,group,project)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
