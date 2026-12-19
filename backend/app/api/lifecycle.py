"""Authenticated SQLite project lifecycle for the local application."""
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from typing import Literal

from fastapi import APIRouter, Cookie, Header, Depends, HTTPException, Response
from pydantic import BaseModel, Field

router = APIRouter()
DELIVERY = ["not_started", "in_progress", "implemented", "verified", "accepted"]
schema = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE, salt BLOB, password BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER REFERENCES users, expires REAL);
CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, owner INTEGER REFERENCES users, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS invites(token TEXT PRIMARY KEY, project TEXT REFERENCES projects, recipient INTEGER REFERENCES users, expires REAL, revoked INTEGER DEFAULT 0);
PRAGMA user_version=1;
"""


@contextmanager
def transaction():
    default_db = "/tmp/clarityflow.sqlite3" if os.getenv("VERCEL") else "clarityflow.sqlite3"
    db = sqlite3.connect(os.getenv("CF_SQLITE", default_db), timeout=10)
    try:
        db.execute("PRAGMA foreign_keys=ON")
        db.executescript(schema)
        db.execute("BEGIN IMMEDIATE")
        yield db
        db.commit()
    finally:
        db.close()


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def key(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)


class Credentials(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=10, max_length=256)


@router.post("/auth/register")
def register(data: Credentials):
    salt = secrets.token_bytes(16)
    with transaction() as db:
        try:
            db.execute("INSERT INTO users(name,salt,password) VALUES(?,?,?)",
                       (data.name, salt, key(data.password, salt)))
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Username unavailable")
    return {"registered": True}


@router.post("/auth/login")
def login(data: Credentials, response: Response):
    with transaction() as db:
        row = db.execute("SELECT id,salt,password FROM users WHERE name=?", (data.name,)).fetchone()
        if not row or not hmac.compare_digest(key(data.password, row[1]), row[2]):
            raise HTTPException(401, "Invalid credentials")
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions VALUES(?,?,?)", (digest(token), row[0], time.time()+28800))
    cookie_samesite = os.getenv("CF_COOKIE_SAMESITE", "lax")
    cookie_secure = os.getenv("CF_COOKIE_SECURE", "true" if os.getenv("VERCEL") else "").lower() == "true"
    response.set_cookie("cf_session", token, httponly=True, samesite=cookie_samesite, secure=cookie_secure, max_age=28800)
    return {"name": data.name}


def identity(cf_session: str = Cookie(default="")):
    with transaction() as db:
        row = db.execute("SELECT uid FROM sessions WHERE token=? AND expires>?", (digest(cf_session), time.time())).fetchone()
    if not row:
        raise HTTPException(401, "Sign in first")
    return row[0]


@router.post("/auth/logout")
def logout(response: Response, cf_session: str = Cookie(default="")):
    with transaction() as db:
        db.execute("DELETE FROM sessions WHERE token=?", (digest(cf_session),))
    response.delete_cookie("cf_session")
    return {"ok": True}


class Project(BaseModel):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,80}$")
    source: str = Field(min_length=1, max_length=25000)


class Requirement(BaseModel):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,80}$")
    title: str = Field(min_length=1,max_length=300)
    quote: str | None = None
    evidence: Literal["confirmed","unclear","missing"] = "missing"
    priority: Literal["P1","P2","P3"] = "P2"


class Decision(BaseModel):
    req_id: str
    agreement: Literal["approved","rejected"]
    answer: str = Field(default="",max_length=4000)


class Progress(BaseModel):
    req_id: str
    to: Literal["in_progress","implemented","verified","accepted"]
    evidence_note: str = Field(default="",max_length=4000)


class Invitation(BaseModel):
    name: str
    hours: int = Field(default=24,ge=1,le=168)


def owned(db,pid,uid):
    row=db.execute("SELECT data FROM projects WHERE id=? AND owner=?", (pid,uid)).fetchone()
    if not row: raise HTTPException(404,"Project unavailable")
    return json.loads(row[0])


def reviewed(db,token,uid):
    row=db.execute("""SELECT p.data FROM projects p JOIN invites i ON i.project=p.id
                      WHERE i.token=? AND i.recipient=? AND i.revoked=0 AND i.expires>?""",
                   (digest(token),uid,time.time())).fetchone()
    if not row: raise HTTPException(404,"Review unavailable or expired")
    return json.loads(row[0])


def save(db,p,uid,action,ref):
    p["audit"].append(dict(actor=uid,action=action,ref=ref,time=time.time()))
    db.execute("UPDATE projects SET data=? WHERE id=?", (json.dumps(p),p["id"]))


def texts(p):
    return [p["source"]]+[m["text"] for m in p.get("messages",[])]


class Message(BaseModel):
    text: str = Field(min_length=3,max_length=25000)


@router.post("/projects/{pid}/messages")
def add_message(pid:str,data:Message,uid=Depends(identity)):
    with transaction() as db:
        p=owned(db,pid,uid)
        p.setdefault("messages",[]).append(dict(id=len(p.get("messages",[]))+2,text=data.text,time=time.time()))
        save(db,p,uid,"message",str(len(p["messages"])+1))
        return dict(messages=len(texts(p)))


@router.post("/projects/{pid}/analyze")
def analyze_all(pid:str,uid=Depends(identity)):
    """Local rule-based analysis across ALL stored messages. Read-only: never changes agreement or scope."""
    from app.services.analysis_service import analyze_messages
    with transaction() as db:
        return analyze_messages(texts(owned(db,pid,uid)))


def requirement(p,rid):
    if rid not in p["reqs"]: raise HTTPException(404,"Requirement not found")
    return p["reqs"][rid]


@router.post("/projects")
def create(data: Project, uid=Depends(identity)):
    p=dict(id=data.id,source=data.source,reqs={},baselines=[],changes=[],audit=[])
    with transaction() as db:
        try: db.execute("INSERT INTO projects VALUES(?,?,?)",(data.id,uid,json.dumps(p)))
        except sqlite3.IntegrityError: raise HTTPException(409,"Project ID already exists")
        save(db,p,uid,"create",data.id)
    return p


@router.get("/projects")
def projects(uid=Depends(identity)):
    with transaction() as db:
        return [r[0] for r in db.execute("SELECT id FROM projects WHERE owner=? ORDER BY id",(uid,))]


@router.get("/projects/{pid}")
def read(pid:str,uid=Depends(identity)):
    with transaction() as db: return owned(db,pid,uid)


@router.post("/projects/{pid}/requirements")
def add(pid:str,data:Requirement,uid=Depends(identity)):
    with transaction() as db:
        p=owned(db,pid,uid)
        if data.id in p["reqs"]: raise HTTPException(409,"Requirement ID already exists")
        r=data.model_dump()
        if r["evidence"]=="confirmed" and (not data.quote or not any(data.quote in m for m in texts(p))): r["evidence"]="unclear"
        r.update(agreement="awaiting",delivery="not_started")
        p["reqs"][data.id]=r
        save(db,p,uid,"add",data.id)
        return r


@router.post("/projects/{pid}/invite")
def invite(pid:str,data:Invitation,uid=Depends(identity)):
    with transaction() as db:
        owned(db,pid,uid)
        row=db.execute("SELECT id FROM users WHERE name=?",(data.name,)).fetchone()
        if not row or row[0]==uid: raise HTTPException(422,"Select another registered user")
        token=secrets.token_urlsafe(32)
        db.execute("INSERT INTO invites(token,project,recipient,expires) VALUES(?,?,?,?)",(digest(token),pid,row[0],time.time()+3600*data.hours))
        return {"url":"/review.html#"+token}


@router.post("/projects/{pid}/revoke")
def revoke(pid:str,uid=Depends(identity)):
    with transaction() as db:
        owned(db,pid,uid)
        db.execute("UPDATE invites SET revoked=1 WHERE project=?",(pid,))
    return {"revoked":True}


@router.get("/review")
def review(token:str=Header(alias="X-Review-Token"),uid=Depends(identity)):
    with transaction() as db:
        p=reviewed(db,token,uid)
        return {k:p[k] for k in ("id","source","reqs","baselines","changes")}


@router.post("/projects/{pid}/decisions")
def decide(pid:str,data:Decision,token:str=Header(alias="X-Review-Token"),uid=Depends(identity)):
    with transaction() as db:
        p=reviewed(db,token,uid)
        if p["id"]!=pid: raise HTTPException(404,"Project unavailable")
        r=requirement(p,data.req_id)
        if r["agreement"]!="awaiting": raise HTTPException(409,"Decision already recorded")
        if data.agreement=="approved" and r["evidence"]!="confirmed" and not data.answer.strip():
            raise HTTPException(422,"A concrete clarification is required")
        r.update(agreement=data.agreement,answer=data.answer)
        save(db,p,uid,"decision",data.req_id)
        return r


@router.post("/projects/{pid}/baseline")
def baseline(pid:str,uid=Depends(identity)):
    with transaction() as db:
        p=owned(db,pid,uid)
        if any(r["priority"]=="P1" and r["agreement"]=="awaiting" for r in p["reqs"].values()):
            raise HTTPException(409,"Resolve P1 decisions first")
        scope=[dict(r) for r in p["reqs"].values() if r["agreement"]=="approved"]
        if not scope: raise HTTPException(409,"Approve requirements first")
        snapshot=dict(version=len(p["baselines"])+1,requirements=scope,created=time.time(),locked=True)
        p["baselines"].append(snapshot)
        save(db,p,uid,"baseline",snapshot["version"])
        return snapshot


@router.post("/projects/{pid}/delivery")
def delivery(pid:str,data:Progress,token:str=Header(default="",alias="X-Review-Token"),uid=Depends(identity)):
    with transaction() as db:
        p=reviewed(db,token,uid) if data.to=="accepted" else owned(db,pid,uid)
        if p["id"]!=pid: raise HTTPException(404,"Project unavailable")
        r=requirement(p,data.req_id)
        if r["agreement"]!="approved" or DELIVERY.index(data.to)!=DELIVERY.index(r["delivery"])+1:
            raise HTTPException(409,"Approve scope and follow the delivery sequence")
        if data.to=="verified" and not data.evidence_note.strip(): raise HTTPException(422,"Supply verification evidence")
        if data.to=="verified": r["verification"]=data.evidence_note
        r["delivery"]=data.to
        save(db,p,uid,"delivery",data.req_id)
        return r


class Asset(BaseModel):
    name: str = Field(min_length=1,max_length=200)
    responsible: str = Field(min_length=1,max_length=150)
    state: Literal["requested","received","approved"]
    requirement: str


@router.post("/projects/{pid}/assets")
def record_asset(pid:str,data:Asset,uid=Depends(identity)):
    with transaction() as db:
        p=owned(db,pid,uid)
        requirement(p,data.requirement)
        p.setdefault("assets",{})[data.name]=data.model_dump()
        save(db,p,uid,"asset",data.name)
        return data


@router.post("/projects/{pid}/ai-analysis")
def ai_analysis(pid:str,uid=Depends(identity)):
    from urllib.request import Request,urlopen
    from urllib.error import HTTPError,URLError
    with transaction() as db:
        source=owned(db,pid,uid)["source"]
    request=Request("http://127.0.0.1:8765/analyze",data=json.dumps({"text":source}).encode(),
                    headers={"Content-Type":"application/json","Origin":"http://127.0.0.1:8765"})
    try:
        with urlopen(request,timeout=65) as response: return json.load(response)
    except HTTPError as err:
        raise HTTPException(502,"Studio analysis failed. Check the server model key, permissions and quota.")
    except (TimeoutError,URLError):
        raise HTTPException(503,"Studio is unavailable. Start both services.")


class Estimate(BaseModel):
    version: int = Field(ge=1)
    hours: int = Field(ge=1,le=100000)
    hourly_cents: int = Field(ge=1,le=10000000)
    currency: Literal["INR","USD","EUR","GBP"]


class ChangeRequest(BaseModel):
    version: int = Field(ge=1)
    message: str = Field(min_length=1,max_length=4000)
    proposal: str = Field(min_length=1,max_length=2000)


class ChangeDecision(BaseModel):
    decision: Literal["approved","rejected","deferred"]


def current_scope(project,version):
    if not project["baselines"] or project["baselines"][-1]["version"]!=version:
        raise HTTPException(409,"Refresh and select the current approved baseline")


@router.post("/projects/{pid}/estimates")
def estimate(pid:str,data:Estimate,uid=Depends(identity)):
    with transaction() as db:
        project=owned(db,pid,uid)
        current_scope(project,data.version)
        item=dict(**data.model_dump(),total_cents=data.hours*data.hourly_cents,created=time.time())
        project.setdefault("estimates",[]).append(item)
        save(db,project,uid,"estimate",data.version)
        return item


@router.post("/projects/{pid}/changes")
def propose_change(pid:str,data:ChangeRequest,uid=Depends(identity)):
    with transaction() as db:
        project=owned(db,pid,uid)
        current_scope(project,data.version)
        if not data.message.strip() or not data.proposal.strip():
            raise HTTPException(422,"Supply a client message and concrete scope change")
        item=dict(**data.model_dump(),id=secrets.token_hex(8),status="awaiting")
        project["changes"].append(item)
        save(db,project,uid,"propose_change",item["id"])
        return item


@router.post("/projects/{pid}/changes/{cid}/decision")
def review_change(pid:str,cid:str,data:ChangeDecision,token:str=Header(alias="X-Review-Token"),uid=Depends(identity)):
    with transaction() as db:
        project=reviewed(db,token,uid)
        if pid!=project["id"]: raise HTTPException(404,"Project unavailable")
        item=next((x for x in project["changes"] if x.get("id")==cid),None)
        if not item: raise HTTPException(404,"Change unavailable")
        if item["status"] not in ("awaiting","deferred"): raise HTTPException(409,"Decision already recorded")
        current_scope(project,item["version"])
        if data.decision=="approved":
            rid="CR-"+cid
            project["reqs"][rid]=dict(id=rid,title=item["proposal"],quote=item["message"],evidence="confirmed",
                answer=item["proposal"],priority="P2",agreement="approved",delivery="not_started")
            previous=project["baselines"][-1]
            project["baselines"].append(dict(version=previous["version"]+1,created=time.time(),locked=True,
                requirements=previous["requirements"]+[dict(project["reqs"][rid])]))
        item["status"]=data.decision
        save(db,project,uid,"change_"+data.decision,cid)
        return item

@router.get("/auth/current")
def current_account(uid: int = Depends(identity)):
    with transaction() as db:
        return {"name": db.execute("SELECT name FROM users WHERE id=?", (uid,)).fetchone()[0]}
