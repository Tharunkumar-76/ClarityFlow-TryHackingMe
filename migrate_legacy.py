"""Import trusted legacy JSON into a registered owner's private SQLite workspace."""
import argparse
import json
import sys
from pathlib import Path
from getpass import getpass
import hmac

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/"backend"))
import os
os.environ.setdefault("CF_SQLITE",str(ROOT/"backend"/"clarityflow.sqlite3"))
from app.api.lifecycle import transaction,key

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file",type=Path)
    parser.add_argument("--owner",required=True)
    args=parser.parse_args()
    records=json.loads(args.file.read_text())
    password=getpass("Owner password: ")
    with transaction() as db:
        user=db.execute("SELECT id,salt,password FROM users WHERE name=?",(args.owner,)).fetchone()
        if not user or not hmac.compare_digest(key(password,user[1]),user[2]):
            raise SystemExit("Invalid owner credentials")
        for pid,p in records.items():
            if p.get("id")!=pid or not isinstance(p.get("reqs"),dict):
                raise ValueError("Invalid legacy project")
            # Imported records retain their history. A legacy actor label is not verified identity.
            p["imported_legacy"]=True
            db.execute("INSERT INTO projects VALUES(?,?,?)",(pid,user[0],json.dumps(p)))
    print(f"Imported {len(records)} projects. Original JSON preserved.")
