"""Start an isolated Windows localhost HTTP demo without editing environment files."""
import argparse
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
from time import monotonic, sleep
from urllib.error import URLError
from urllib.request import urlopen
import webbrowser

GATEWAY = Path(__file__).resolve().parents[1]
DASHBOARD = GATEWAY.parent / "dashboard"


def require_open_port(port):
    with socket.socket() as listener:
        if listener.connect_ex(("127.0.0.1", port)) == 0:
            raise RuntimeError(f"Port {port} is occupied. Verify the existing stack or choose another port.")


def port(value):
    port_number = int(value)
    if not 1024 <= port_number <= 65535:
        raise argparse.ArgumentTypeError("Use an unprivileged TCP port.")
    return port_number


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local-http", required=True, action="store_true")
    parser.add_argument("--gateway-port", type=port, default=8000)
    parser.add_argument("--dashboard-port", type=port, default=3000)
    parser.add_argument("--advisory", action="store_true")
    parser.add_argument("--build-references", action="store_true")
    parser.add_argument("--reuse-infrastructure", action="store_true", help="Use the existing local services without running Compose.")
    parser.add_argument("--open-browser", action="store_true")
    args = parser.parse_args()
    api = f"http://localhost:{args.gateway_port}"
    site = f"http://localhost:{args.dashboard_port}"
    processes = []
    try:
        if args.gateway_port == args.dashboard_port:
            raise RuntimeError("Use distinct gateway and dashboard ports.")
        node = shutil.which("node")
        next_cli = DASHBOARD / "node_modules/next/dist/bin/next"
        if node is None or not next_cli.is_file():
            raise RuntimeError("Install Node.js and run npm ci in dashboard first.")
        require_open_port(args.gateway_port)
        require_open_port(args.dashboard_port)
        if not args.reuse_infrastructure:
            subprocess.run(["docker", "compose", "up", "-d", "--wait"], cwd=GATEWAY, check=True)
        if args.build_references:
            subprocess.run([sys.executable, "-B", "-m", "scripts.build_dataset_knowledge"], cwd=GATEWAY, check=True)
        env = {
            **os.environ, "AUTH_ALLOWED_ORIGINS": site, "AUTH_SECURE_COOKIES": "false",
            "NEXT_PUBLIC_AGENTLOCK_API_URL": api,
            "AGENTLOCK_API_URL": f"http://127.0.0.1:{args.gateway_port}",
        }
        if args.advisory:
            env.update(AGENTLOCK_AI_ADVISORY="true", AGENTLOCK_AI_REFERENCES="true")
        for command, directory in (
            ([sys.executable, "-B", "-m", "uvicorn", "main:app", "--host", "127.0.0.1",
              "--port", str(args.gateway_port), "--no-access-log"], GATEWAY),
            ([node, str(next_cli), "dev", "--hostname", "127.0.0.1", "--port", str(args.dashboard_port)], DASHBOARD),
        ):
            processes.append(subprocess.Popen(
                command, cwd=directory, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            ))
        deadline = monotonic() + 90
        while monotonic() < deadline:
            if any(process.poll() is not None for process in processes):
                raise RuntimeError("A newly started service exited. Use the manual startup commands to diagnose it.")
            try:
                with urlopen(api + "/ready", timeout=8) as response:
                    enabled = json.load(response)["status"] == "ready"
                if enabled:
                    with urlopen(site + "/", timeout=8) as response:
                        if response.status == 200:
                            print(f"Dashboard: {site}/overview")
                            print(f"Gateway: {api}/ready")
                            print(f"Started gateway PID {processes[0].pid}; dashboard PID {processes[1].pid}.")
                            if args.open_browser:
                                webbrowser.open(site + "/overview")
                            return 0
            except (URLError, TimeoutError, ValueError, KeyError):
                pass
            sleep(2)
        raise RuntimeError("Readiness timed out. Verify the migrations and local ports.")
    except (OSError, subprocess.CalledProcessError, RuntimeError) as error:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
        print(error if isinstance(error, RuntimeError) else "Could not start the local demo services.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
