from app.api.round3 import extract

def test_cross_currency_and_auth():
    rows=extract(["INR 5,000. No customer login. No Stripe.","USD 5000. Require customer accounts. Include Stripe."])
    fields={r['field']:r for r in rows}
    assert fields['Budget']['status']=='Unclear'
    assert fields['Payments']['status']==fields['Login']['status']=='Conflict'

def test_checkout_and_phases():
    rows=extract(['Customers can checkout without an account. Five pages at launch.', 'Every buyer must sign in. Eight pages in phase 2.'])
    assert [r['field'] for r in rows if r['status']=='Conflict']==['Checkout']

def test_private(tmp_path,monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    monkeypatch.setenv('CF_SQLITE',str(tmp_path/'users.db'))
    a,b=TestClient(app),TestClient(app)
    for c,name in [(a,'owner'),(b,'client')]:
        body=dict(name=name,password='test account password')
        assert c.post('/auth/register',json=body).is_success
        assert c.post('/auth/login',json=body).is_success
    data=a.post('/round3',json={'sources':['5 pages'],'recipient':'client'}).json()
    review={'X-Review':data['reviewer']}
    owner={'X-Review':data['owner']}
    assert a.get('/round3',headers=review).status_code==403
    payload=dict(rev=0,request_id='one',action='draft',item='R1',answer='5 pages')
    for _ in range(2):
        assert b.post('/round3/act',headers=review,json=payload).json()['rev']==1
    assert b.post('/round3/act',headers=review,json={**payload,'answer':'8 pages'}).status_code==409
    assert a.post('/round3/act',headers=owner,json=dict(rev=1,action='revoke')).is_success
    assert b.get('/round3',headers=review).status_code==403

def test_itemized_estimate():
    import pytest
    from fastapi import HTTPException
    from app.api.round3 import Sheet,price
    s=Sheet(request='Add three additional pages',kind='Addition',units=3,low=2,high=3,rate=1000,capacity=3,currency='INR',tasks=[dict(ref='QA',task='Test',units=1,low=1,high=2,rate=500)])
    assert price(s)=='7–11 h · INR 6,500.00–10,000.00 · 3–4 working days'
    s.tasks[0].ref='cr1'
    with pytest.raises(HTTPException): price(s)

def test_no_model(tmp_path,monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    monkeypatch.setenv("CF_SQLITE",str(tmp_path/"empty.db"))
    monkeypatch.delenv("CF_OLLAMA_MODEL",raising=False)
    c=TestClient(app)
    data=c.post("/round3",json=dict(demo=True,sources=["5 pages","8 pages"])).json()
    headers={"X-Review":data["owner"]}
    assert "manually" in c.post("/round3/pair",headers=headers,json=dict(item="R1")).json()["advice"]
    assert c.get("/round3",headers=headers).json()["state"]==data["state"]

def test_login_and_expiry(tmp_path,monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    monkeypatch.setenv("CF_SQLITE",str(tmp_path/"login.db"))
    c=TestClient(app)
    body=dict(name="DemoOwner",password="synthetic-only")
    assert c.get("/auth/current").status_code==401
    assert c.post("/auth/register",json=body).is_success
    assert c.post("/auth/register",json=body).status_code==409
    assert c.post("/auth/login",json=dict(body,password="wrong-password")).status_code==401
    assert c.post("/auth/login",json=body).is_success
    assert c.get("/auth/current").json()=={"name":"DemoOwner"}
    c.post("/auth/logout")
    assert c.get("/auth/current").status_code==401

def test_budget_amounts():
    from app.api.routes import web_analysis,WebIntake
    def check(other):
        return web_analysis(WebIntake(raw_text="Initial budget: $18,000.\nApproved "+other+" budget."))
    assert check("$28,000")["conflicts"][0]["statement_a"]=="$18,000"
    assert check("$28,000")["conflicts"][0]["statement_b"]=="$28,000"
    assert not check("$18000")["conflicts"]
    assert not check("INR 28000")["conflicts"]
