"""Check earlier single-project candidates by training tree, before any scoring."""
from pathlib import Path
import json
import re
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).parent / "bench" / "compare"))
import history as h

CASES = [
  [
    "gotwarlost/istanbul",
    "b69b4b9a1637f3a91c412b4461be17a5aaff9452"
  ],
  [
    "exceljs/exceljs",
    "14b9cf8dbfdbd08e1f5b5f587ded79ba7d119f0f"
  ],
  [
    "grammYjs/grammY",
    "3995bfbedb026c6c3d8b69724b99709e7821bb59"
  ],
  [
    "mishoo/UglifyJS",
    "d67daa8314c9ce9ab9df6fd810f2cd0a2909c1ed"
  ],
  [
    "sendgrid/sendgrid-nodejs",
    "f35ddc5ba08ef695995722dcd15dafdcea20c628"
  ],
  [
    "cloudinary/cloudinary_npm",
    "fb18bb252defcd0136f3f7bcb247ff651971600b"
  ],
  [
    "okta/okta-auth-js",
    "99ec5172893ea475ff5434b4aedb25670327375f"
  ],
  [
    "ngx-translate/core",
    "d16badee101b76b6fb6f3e4acfdc3aae65bc1645"
  ],
  [
    "open-cli-tools/concurrently",
    "81529a97be1d5fb3577004bf538af43c97b5b164"
  ],
  [
    "techfort/LokiJS",
    "643b05940e2be335b44a9ad251d3d24550aad66e"
  ],
  [
    "knockout/knockout",
    "909050231d16f8167579d91c60761e37818fe9b5"
  ],
  [
    "windicss/windicss",
    "6193c2de9e50d3a5fbfc5b2cc00de8c0f0e466d7"
  ],
  [
    "juliangarnier/anime",
    "ad20c2b0851a8203bf7a0647906595d04a3c3ffc"
  ],
  [
    "node-config/node-config",
    "c7634886bbe0b09335fc3eebf1b8b2c5db9f67a6"
  ],
  [
    "coreui/coreui-free-bootstrap-admin-template",
    "a27d7e47443a309b2bbde8ea066a360642623fd8"
  ],
  [
    "saadeghi/daisyui",
    "98a9d482c521fedb2f45516144b40778edeb6ec9"
  ],
  [
    "release-it/release-it",
    "4e094fcf8d98c3f2d957d2f348e6dca9e2cfb2ed"
  ],
  [
    "martpie/museeks",
    "b42526d4e602481c3e40aea98158414ef10241f2"
  ],
  [
    "cypress-io/cypress-realworld-app",
    "a221bdb42e49f52bb07944cee9b9dff3644c3bb4"
  ],
  [
    "ldapjs/node-ldapjs",
    "2939fa1fadc5f940b0b320957daeff91e5aca8f1"
  ],
  [
    "SheetJS/sheetjs",
    "9b14cc75e4df2e99dfbc8f7f94a961dcd9f78f7b"
  ],
  [
    "jwplayer/jwplayer",
    "c0efbd00112c12a0ba424c9f6e374185eb85d76e"
  ],
  [
    "lint-staged/lint-staged",
    "53bb27b0e5c9e140558527f18e729faadc65a748"
  ],
  [
    "casbin/node-casbin",
    "8e3dd5dc7264875febb0b494ef0385520a8932c3"
  ],
  [
    "johnpapa/vscode-peacock",
    "cadf9bdfe1c9700d4707c078ba620b3c0022a92d"
  ],
  [
    "SGrondin/bottleneck",
    "0117b152b57fd78690a47e606f0ee788b1e32f6b"
  ],
  [
    "magento/pwa-studio",
    "7eced81c7775d3a4f939d2a977cf6a0a297ddeb0"
  ],
  [
    "playcanvas/engine",
    "8b5019c4a1d94a37c319605ffd1c38c2b290d411"
  ],
  [
    "actions/toolkit",
    "b7a00a3203cfa62623760990f5171f9b4a2ab1a7"
  ],
  [
    "gruntjs/grunt",
    "85ba05a78ccbebf9ee035aace5e923f549bebd4c"
  ],
  [
    "gcanti/fp-ts",
    "3cc2ad0095c77216742697584fc6fd8f79235ad0"
  ],
  [
    "nightwatchjs/nightwatch",
    "ccf1a1e848c36507f65f8af9e4aa7c89a46b43a9"
  ],
  [
    "level/levelup",
    "1a835c4b287f777a16d568485ec8f58dc7f77676"
  ],
  [
    "telegraf/telegraf",
    "5fa5b5865a3d5169a7d3fbb738dfc4cbb92cdc31"
  ],
  [
    "apache/cordova-lib",
    "7f6688582aa778a5b9f0ba70b55b1479536a572e"
  ],
  [
    "madebymany/sir-trevor-js",
    "0def4154d5aab39b0882f19c8303ff3d14ab090c"
  ],
  [
    "yjs/yjs",
    "b2df311fce428460e3c376f913ccf15e47ef16ff"
  ],
  [
    "devbridge/jQuery-Autocomplete",
    "d3e62d904d1f4a80c79e2a819308d2c8fa5f9c1e"
  ],
  [
    "level/abstract-level",
    "539abd0f10bbd92ffb42d25c8db8403e5d80f764"
  ],
  [
    "pact-foundation/pact-js",
    "7278e2be38dc3e960c58db8b1a01c7d15b25ed12"
  ],
  [
    "lovell/sharp",
    "a46bccce3c6abf76d64b1b1c7b28e94cd7076bc2"
  ],
  [
    "gcanti/io-ts",
    "6c05e8e786cd27e7b2ad8bc49c94e5898876cc8e"
  ],
  [
    "anomalyco/opentui",
    "8d91cdf7093f83df59eb8f11898e744b28fc33b2"
  ],
  [
    "swagger-api/swagger-ui",
    "685cba6c70efef7dc3820bc723c26132ab9c2f6a"
  ]
]

def count(i,project,train):
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        env=h.environment(base/"home")
        env.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="http.followRedirects", GIT_CONFIG_VALUE_0="false")
        repo=base/"source"
        h.command(base,env,"git","init","-q","--bare","--template=",repo)
        def git(*args):
            return h.command(repo,env,"git",*args,timeout=42)
        git("fetch","-q","--no-tags","--no-recurse-submodules","--filter=blob:none","--depth=1","https://github.com/"+project+".git",train)
        if git("rev-parse","FETCH_HEAD").strip()!=train:
            raise ValueError("Unexpected revision")
        tree=git("ls-tree","-r","--name-only","-z",train).split("\0")
        roots={p[:-12] for p in tree if re.fullmatch(r"(?:[a-zA-Z0-9._-]+/)?(?:packages|libs|modules|projects|plugins|integrations|clients|workspaces)/[^/]+/package.json",p)}
        print("TREE "+json.dumps(dict(project=project,train=train,roots=len(roots),order=i),separators=(",",":")),flush=True)

if __name__=="__main__":
    for i,(project,train) in enumerate(CASES):
        if i%12!=int(sys.argv[1]):
            continue
        try:
            count(i,project,train)
        except Exception as e:
            print("ERROR",project,str(e).splitlines()[0][:130],flush=True)
