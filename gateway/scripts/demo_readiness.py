"""Check optional local demo prerequisites without printing secrets."""
import argparse
import asyncio
import json
import ssl
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

from dotenv import load_dotenv

from services.adaption_runtime import MODEL, Provider
from services.dataset_inventory import inventory
from services.dataset_knowledge import CONCEPTS, INDEX, _load


async def listed():
    try:
        async with asyncio.timeout(12), Provider() as provider:
            models = await provider.client.models.list()
            return any(model.id == MODEL for model in models.data)
    except Exception:
        return False


def references():
    rows = inventory()
    try:
        stat = INDEX.stat()
        entries = _load(INDEX, stat.st_mtime_ns, stat.st_size)
    except (OSError, ValueError, RecursionError):
        entries = []
    return {"imports": sum(row["status"] == "IMPORTED" for row in rows),
            "valid_records": sum(row.get("valid", 0) for row in rows),
            "reference_entries": len(entries), "concepts": len({item["concept"] for item in entries})}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--gateway")
    parser.add_argument("--ca-file")
    parser.add_argument("--adaption", action="store_true")
    parser.add_argument("--references", action="store_true")
    args = parser.parse_args()
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    ok = True
    if args.gateway:
        destination = urlsplit(args.gateway)
        if (destination.scheme not in {"http", "https"} or destination.hostname not in {"localhost", "127.0.0.1"}
                or destination.username is not None or destination.path not in {"", "/"}
                or destination.query or destination.fragment):
            parser.error("--gateway must be a loopback HTTP or HTTPS origin")
        try:
            context = ssl.create_default_context(cafile=args.ca_file)
            with urlopen(args.gateway.rstrip("/") + "/ready", context=context, timeout=12) as response:
                result = json.load(response)
            print(json.dumps({"gateway_ready": result["status"] == "ready", "checks": result["checks"]}))
            ok = ok and result["status"] == "ready"
        except (OSError, ValueError, KeyError):
            print(json.dumps({"gateway_ready": False}))
            ok = False
    if args.adaption:
        result = asyncio.run(listed())
        print(json.dumps({"model": MODEL, "adaption_model_listed": result}))
        ok = ok and result
    if args.references:
        result = references()
        print(json.dumps(result))
        ok = ok and result == {"imports": 5, "valid_records": 5000, "reference_entries": 40, "concepts": len(CONCEPTS)}
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
