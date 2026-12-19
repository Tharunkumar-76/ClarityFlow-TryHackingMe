import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture
def review(tmp_path,monkeypatch):
    monkeypatch.setenv("CF_SQLITE",str(tmp_path/"r.db"))
    return TestClient(app)

def test_flow(review):
    c=review
    d=c.post('/round3',json={'demo':True,'sources':['Five pages. No customer login.', 'Launch with eight pages and customer accounts. Next month.']}).json()
    p=d['state']
    assert [x['field'] for x in p['items'] if x['status']=='Conflict']==['Pages','Login']
    assert p['items'][0]['refs'][0]['assumed']
    for r in p['items']:
        for x in r['refs']:
            assert p['sources'][x['source']][x['start']:x['end']]==x['quote']
    def act(op,role='owner',code=200,**kw):
        nonlocal p
        res=c.post('/round3/act',headers={'X-Review':d[role]},json=dict(action=op,rev=p['rev'],actor='Demo',**kw))
        assert res.status_code==code,res.text
        if code==200:p=res.json()
    act('lock',code=409)
    for r in p['items']:
        if r['field']=='Deadline':
            act('draft',item=r['id'],answer='next month',code=422)
        a=dict(item=r['id'],answer={'Pages':'5 pages','Login':'Exclude login','Deadline':'Deferred','Asset owner':'Client'}[r['field']])
        act('draft',**a)
        act('approve',code=403,**a)
        act('approve','reviewer',**a)
    assert c.post('/round3/act',headers={'X-Review':d['reviewer']},json={'rev':0,'action':'approve'}).status_code==412
    act('draft',**a)
    act('lock',code=409)
    act('approve','reviewer',**a)
    act('lock')
    old=p['versions'][0]
    s=dict(request='Add three pages',kind='Addition',units=3,rate=1000,low=2,high=3,capacity=3,currency='INR')
    act('propose',sheet={**s,'capacity':0},code=422)
    act('propose',sheet=s)
    assert '6,000.00–9,000.00 · 2–3' in p['pending']['total']
    act('reject','reviewer')
    assert p['versions']==[old]
    act('propose',sheet=s)
    act('accept','reviewer')
    assert c.get('/round3',headers={'X-Review':d['owner']}).json()['state']==p
    assert len(p['versions'])==2 and p['versions'][0]==old

def test_edges(review):
    assert review.get('/round3',headers={'X-Review':'bogus'}).status_code==403
    assert review.post('/round3',json={'demo':True,'sources':[' ']}).status_code==422
    p=review.post('/round3',json={'demo':True,'sources':['🙂 Five pages at launch.','Eight pages next year.']}).json()['state']
    assert not any(x['status']=='Conflict' for x in p['items'])
