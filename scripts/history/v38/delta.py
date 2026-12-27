from pathlib import Path
import difflib,re
a=Path('../v37/overlay/host/next-host/static/chunks/mt-sync-1936e.js').read_text('utf8')
b=next(Path('overlay').rglob('mt-picker*.js')).read_text('utf8')
r=Path('reference/MTBatchPicker.js').read_text('utf8').strip()
print(r in b)
def split(x):return re.findall(r'.{1,240}?[;,{}]|.{1,240}',x)
for l in difflib.unified_diff(split(a),split(b.replace(r,'')),n=0):
 if l.startswith(('+','-')): print(l[:150])
