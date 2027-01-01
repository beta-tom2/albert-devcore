"""Audit the published line-level counts, then optionally replay with the local worker."""
import argparse
from dataclasses import asdict
from hashlib import sha256
import json
from pathlib import Path
import sys
sys.dont_write_bytecode = True
from symbol_matrix import LANGUAGES, check, measure


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify(results, replay):
    require(set(results) == {"v1.4.0", "v1.5.0", "repowise", "runtime"}, "Unexpected engines")
    for group in results.values():
        require(set(group)==set(LANGUAGES), "Missing dialect")
    for ext in LANGUAGES:
        source = check(ext)
        encoded = json.dumps(asdict(source),sort_keys=True,separators=(",",":")).encode()
        digest = sha256(encoded).hexdigest()
        oracle = results["runtime"][ext]
        require(oracle == dict(fixture=digest,verified=75), "Missing execution checks for "+ext)
        markers = {}
        for file, text in source.files.items():
            for n, line in enumerate(text.splitlines(),1):
                for i in range(101,176):
                    if str(i) in line:
                        markers.setdefault(i,[]).append((file,n))
        sites = set()
        for i,(_,src,line,target,decl) in enumerate(source.probes,101):
            require((src,line) not in sites and 1<=line<=len(source.files[src].splitlines()), "Duplicate or missing call")
            sites.add((src,line))
            require(len(markers.get(i,()))==1, "Missing or duplicate marker")
            require(markers[i][0]==(target,decl) if target else markers[i][0][0]==src, "Incorrect label")
        for mode in ("v1.4.0","v1.5.0","repowise"):
            row = results[mode][ext]
            require(row["fixture"]==digest, "Source mismatch")
            tp,fp,fn = (row[k] for k in ("correct","false_positives","false_negatives"))
            require(row["negatives"]==25 and row["positives"]==50 and tp+fn==50, "Incorrect totals")
            require(row["proposed"]==tp+fp and 0<=row["rejected"]<=25 and 25-row["rejected"]<=fp, "Incorrect proposals")
            require(row["recall"]==tp/50 and (row["precision"]==tp/(tp+fp) if tp+fp else row["precision"] is None), "Incorrect rates")
            require(all((e[1],e[2]) in sites for e in row["errors"]), "Unknown error site")
            require(sum(1 for e in row["errors"] if e[3] is not None and [e[3],e[4]] not in e[5])>=fn, "Missing error details")
            require(sum(len(e[5]) for e in row["errors"])==fp, "Unexplained extra edges")
        row = results["v1.5.0"][ext]
        require(row["precision"]>=0.95 and row["recall"]>=0.90, "Absolute target failed for "+ext)
        if replay:
            current=measure(source)
            require(current=={k:v for k,v in row.items() if k!="fixture"}, "Replay differs for "+ext)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--replay",action="store_true",help="Require the configured parser and rescore the sources")
    args=parser.parse_args()
    verify(json.loads(Path(__file__).with_name("symbol-results.json").read_text(encoding="utf-8")),args.replay)
    print("Checked all nine language and dialect results on 675 labeled call sites.")
