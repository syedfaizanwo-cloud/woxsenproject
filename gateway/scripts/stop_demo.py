"""Stop only a known Windows demo process pair from start_demo."""
import argparse
import os
import subprocess

PRESERVED_PORTS = {3443, 13443, 18082, 18094, 13002, 13014, 5432, 6379, 8181}


def positive(value):
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("Use positive numbers.")
    return number


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("gateway-port", "dashboard-port", "gateway-pid", "dashboard-pid"):
        parser.add_argument("--" + key, type=positive, required=True)
    parser.add_argument("--confirm", action="store_true", help="Stop the verified processes.")
    args = parser.parse_args()
    ports = {args.gateway_port, args.dashboard_port}
    if os.name != "nt" or len(ports) != 2 or ports & PRESERVED_PORTS or any(p < 1024 or p > 65535 for p in ports):
        parser.error("Use two non-preserved Windows demo ports.")
    script = r"""
$ErrorActionPreference = 'Stop'
function DemoProcess([int]$Port,[int]$LaunchId,[string]$Pattern) {
  $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $Port)
  if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1') {
    throw "Expected a single loopback listener on port $Port."
  }
  $ownerId = [int]$listeners[0].OwningProcess
  $owner = Get-CimInstance Win32_Process -Filter "ProcessId=$ownerId"
  $launch = Get-CimInstance Win32_Process -Filter "ProcessId=$LaunchId"
  if (-not $owner -or -not $launch -or $launch.CommandLine -notmatch $Pattern -or
      ($ownerId -ne $LaunchId -and $owner.ParentProcessId -ne $LaunchId)) {
    throw "Listener ownership could not be verified on port $Port."
  }
  return $LaunchId, $ownerId
}
"""
    script += (
        f"\n$gateway = DemoProcess {args.gateway_port} {args.gateway_pid} 'uvicorn.*main:app.*{args.gateway_port}'"
        f"\n$dashboard = DemoProcess {args.dashboard_port} {args.dashboard_pid} 'next.*dev.*{args.dashboard_port}'"
        "\n$processes = @($dashboard) + @($gateway) | Select-Object -Unique"
        "\nWrite-Output ('Verified demo process IDs: ' + ($processes -join ', '))"
    )
    if args.confirm:
        script += "\nforeach ($processId in $processes) {\n"
        script += "  if (Get-Process -Id $processId -ErrorAction SilentlyContinue) { Stop-Process -Id $processId }\n}"
    return subprocess.call(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script])


if __name__ == "__main__":
    raise SystemExit(main())
