from tests.conftest import load_html, load_json
from utils import parser as P
import copy
soup = load_html('cse_home.html')
class FR:
    def __init__(self,p): self._p=p
    def json(self): return copy.deepcopy(self._p)
    @property
    def headers(self): return {'Content-Type':'application/json'}
class FS:
    def __init__(self,p): self._p=p
    def post(self,*a,**k): return FR(self._p)
s=FS(load_json('cse_index_summary.json'))
d=P.parse_index_summary_cse(soup,'x','t',s)
print(len(d))