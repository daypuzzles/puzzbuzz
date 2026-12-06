#!/usr/bin/env python3
"""Keep AI_STYLES in index.html equal to the ids that have a recipe in worker/src/style_recipes.json."""
import json,re
R='/Users/dorhalevy/Puzzbuzz/v3/'
ids=sorted(json.load(open(R+'worker/src/style_recipes.json')).keys())
s=open(R+'index.html').read()
s2=re.sub(r"const AI_STYLES=new Set\(\[[^\]]*\]\);","const AI_STYLES=new Set(%s);"%json.dumps(ids).replace('"',"'"),s,count=1)
assert s2!=s or "const AI_STYLES=new Set(%s);"%json.dumps(ids).replace('"',"'") in s
open(R+'index.html','w').write(s2); print('AI_STYLES =',ids)
