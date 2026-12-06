# Windows demonstration startup

The existing main demo is [localhost:3443](https://localhost:3443/overview). The isolated integration environment is [localhost:13443](https://localhost:13443/overview). Leave those services running. Both readiness routes passed when the candidate trial ended.

For a fresh checkout, install Python, Node.js and Docker Desktop. From `gateway`, create a virtual environment, install the requirements and populate the ignored `.env` from `.env.example` using private values. Set loopback dependency addresses. From `dashboard`, run `npm ci`. On a fresh local database, start infrastructure from `gateway` and run the additive migrations in order.

```powershell
docker compose up -d --wait
.\.venv\Scripts\python.exe -m migrations.phase_2
.\.venv\Scripts\python.exe -m migrations.phase_3
.\.venv\Scripts\python.exe -m migrations.phase_4
.\.venv\Scripts\python.exe -m migrations.phase_5
.\.venv\Scripts\python.exe -m migrations.phase_9
.\.venv\Scripts\python.exe -m scripts.create_user operator@example.com --role admin
```

Enter the private development password at the hidden prompt. Place the five original exports in `gateway/datasets/raw` and keep them local. Configure the Adaption key in the ignored gateway environment. Build references once for the checkout and start the candidate with the existing local infrastructure.

```powershell
.\.venv\Scripts\python.exe -m scripts.build_dataset_knowledge
.\.venv\Scripts\python.exe -m scripts.start_demo --local-http --gateway-port 18085 --dashboard-port 13005 --reuse-infrastructure --advisory
.\.venv\Scripts\python.exe -m scripts.demo_readiness --gateway http://localhost:18085 --adaption --references
```

Open [localhost:13005/overview](http://localhost:13005/overview) for loopback-only development. Use the established trusted same-origin HTTPS demo for browser credential flows beyond the host. Launchers print both PIDs. Use their actual values in the dry run below, then add `--confirm` to stop only those verified listeners and launchers.

```powershell
.\.venv\Scripts\python.exe -m scripts.stop_demo --gateway-port 18085 --dashboard-port 13005 --gateway-pid <gateway-pid> --dashboard-pid <dashboard-pid>
```

For reset, use the authenticated Arena's fresh comparison or confirmed sandbox controls. Those operate on synthetic state. Keep Docker volumes and shared services running.
