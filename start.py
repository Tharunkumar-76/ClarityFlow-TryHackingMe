"""Launch both bundled applications locally. Ctrl+C stops both."""
import os
import socket
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
if __name__ == "__main__":
    children = []
    try:
        for port in (8765, 8766):
            with socket.socket() as probe:
                probe.bind(("127.0.0.1", port))
        env = dict(os.environ, CLARITYFLOW_BIND="127.0.0.1")
        children.append(subprocess.Popen([sys.executable, "backend/app/main.py"], cwd=ROOT/"studio", env=env))
        children.append(subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--port", "8766", "--host", "127.0.0.1"], cwd=ROOT/"backend",env=env))
        for port, route in [(8765,"healthz"),(8766,"health")]:
            for attempt in range(80):
                if any(child.poll() is not None for child in children):
                    raise SystemExit("A service stopped. See the startup error above.")
                try:
                    with urlopen(f"http://127.0.0.1:{port}/{route}",timeout=1): break
                except OSError:
                    time.sleep(.25)
            else: raise SystemExit("Local service startup timed out")
        print("Builder: http://127.0.0.1:8765/   Lifecycle: http://127.0.0.1:8766/",flush=True)
        webbrowser.open("http://127.0.0.1:8766/")
        while all(child.poll() is None for child in children): time.sleep(1)
    except KeyboardInterrupt:
        pass
    except OSError as exc:
        raise SystemExit(f"Local startup failed: {exc}. Check ports 8765 and 8766.")
    finally:
        for child in children:
            if child.poll() is None: child.terminate()
        for child in children: child.wait()
