import json
from tree_sitter_language_pack import get_parser
for lang,(ext,src,call) in json.load(open("samples.json")).items():
    try:
        p=get_parser(lang)
        print("CASE",lang,*[str(p.parse((code+'\n').encode()).root_node)[:480] for code in (src,call)])
    except Exception as e:
        print("SKIP",lang,str(e)[:100])