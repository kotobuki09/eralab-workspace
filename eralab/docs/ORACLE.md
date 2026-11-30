# ERA Lab on an existing Oracle VM (preferred low-cost deployment)

Use the existing ScienzaOS VM only if it has spare capacity. Do not create an OCI instance, resize the existing VM, attach a paid disk, or provision Render services for this installation.

## Resource budget

The Compose defaults cap Kaneo at 1 CPU / 1536 MiB and PostgreSQL at 0.5 CPU / 512 MiB (2 GiB total memory limits). These are limits, not measured usage or reserved resources. The database has its own persistent Docker volume, network and credentials under Compose project `eralab`. No Redis, Silo, external database or AI worker is started by the default stack. Log rotation is capped at three 10 MB files per service. Database data and images are not capped by log rotation.

Kaneo documents a minimum of 2 GB RAM and 10 GB disk for self-hosting. For a shared production VM, leave additional headroom. This guide uses a conservative initial gate of at least 3 GiB available RAM and 15 GiB free space on each relevant filesystem (including Docker's storage path), before downloading images. Check inode availability too. Do not assume the old VM inventory is current. If insufficient, stop and report the measured resource bottleneck; never run system-wide prune, delete images, remove volumes, or stop ScienzaOS automatically.


## Quick start: guarded first install

On the existing Oracle VM, from the `eralab` directory of a fresh clone, run:

```bash
bash scripts/deploy-oracle.sh
```

This is a read-only preflight. It checks local Docker access, ARM64 host, Node 24+, CPU, available RAM, disk/inodes, port 15173 and absence of an existing ERA Lab project. Review the resource usage first. If the shared host has sufficient headroom, run:

```bash
bash scripts/deploy-oracle.sh --apply
```

It generates private configuration, uses only the isolated Compose project, pulls the two native ARM64 images, rechecks disk/RAM, starts the services and checks the health endpoint. It never prunes, resizes the VM, changes existing services or creates a public domain. It stops on an existing installation rather than overriding it. If configuration or a partial installation remains after a failed attempt, inspect it manually; do not delete volumes or regenerate secrets. After a successful run, skip the manual installation below and complete private first-admin setup and bootstrap via SSH forwarding. The script has not been executed on the live VM.

## 1. Read-only preflight on the existing VM

Use your existing authorized SSH access. No credentials should enter Git or chat.

```bash
uname -m
nproc
free -h
df -h /
df -i /
docker info --format '{{.DockerRootDir}}'
docker system df
docker compose ls
docker stats --no-stream
ss -ltn
```

Check free space on the Docker root reported above and on any separate containerd data filesystem. For an ARM64 Oracle A1 VM, confirm the pinned application image and PostgreSQL image have linux/arm64 manifests, e.g. `docker buildx imagetools inspect ghcr.io/usekaneo/kaneo:2.50.0` and `docker buildx imagetools inspect postgres:16-alpine`. Do not switch to x86 emulation. Verify port 15173 is unused and that an existing Compose project named `eralab` would not be overwritten. Use a different free port if necessary.

## 2. Install in an isolated directory

Clone the repository in a dedicated directory (e.g. /opt/eralab-workspace if authorized, or your home directory). Do not clone into the ScienzaOS repository.

```bash
git clone --depth 1 https://github.com/kotobuki09/eralab-workspace.git
cd eralab-workspace/eralab
node scripts/setup.mjs
```

Requires Node.js 24 for the helper script and Docker Compose V2; do not upgrade the host's existing runtime blindly. If Node 24 is unavailable, use the documented environment setup on an authorized workstation or a separate runtime instead. The setup script refuses to overwrite existing secrets.

For the proposed port, edit the generated private .env so these entries appear exactly once:

```dotenv
KANEO_HOST_PORT=15173
KANEO_CLIENT_URL=http://localhost:15173
```

The app listens only on loopback on the VM; the PostgreSQL port is not published. Start just this stack:

```bash
docker compose config --quiet
docker compose up -d --wait --wait-timeout 300
docker compose ps
curl -fsS http://127.0.0.1:15173/api/health
docker stats --no-stream $(docker compose ps -q)
```

Use an SSH local forward to port 15173 and open http://localhost:15173 on your computer. For example, run `ssh -L 15173:127.0.0.1:15173 YOUR_EXISTING_SSH_TARGET` using your authorized SSH setup. Complete the first administrator and ERA Lab workspace privately before publishing the hostname. Use the existing API bootstrap instructions in [DEPLOYMENT.md](DEPLOYMENT.md) to load the nine projects and 24 templates.

## 3. Expose the lab without adding infrastructure

Once the app is healthy and its first administrator exists, use the existing reverse proxy or Cloudflare Tunnel to expose the proposed workspace.eralab.si hostname. If the existing tunnel runs in a container, its localhost is not the Oracle host: attach only the necessary tunnel service to the isolated app network or use an authorized reachable upstream, and route to the app on port 5173. Verify the existing tunnel topology before altering it. Do not expose the database or alter ScienzaOS routes.

Set KANEO_CLIENT_URL to the actual HTTPS origin in .env, recreate only the Kaneo container with `docker compose up -d --force-recreate kaneo`, and test sign-in and WebSockets. Use the bootstrap against the resulting HTTPS origin if necessary. Keep the private document links workflow; file storage and email are optional later.

## 4. Verify and maintain

Check resource limits with docker inspect, actual RAM and CPU with docker stats, and free disk after pulling. Watch for OOMKilled, migration errors or CPU throttling. Do not increase limits if the VM cannot spare capacity. Test task creation, reload persistence, permission boundaries, Calendar and a backup/restore as described in DEPLOYMENT.md. Backups must be encrypted, outside the VM where possible, and must not consume the last available disk space.

If there is a problem, `docker compose stop` from this directory stops only ERA Lab and preserves data. Never use `down -v` on a stack with real data.

The marginal compute cost is expected to be zero if the existing VM shape, disk allocation and network allowances stay unchanged. Existing OCI bills, traffic and extra storage/backups are not guaranteed free. This configuration has not yet been executed on the live Oracle server.
