#!/usr/bin/env bash
# Fresh installation only. Default is read-only preflight; --apply starts ERA Lab.
set -Eeuo pipefail
umask 077
die() { printf 'STOP: %s\n' "$*" >&2; exit 1; }
mode=check
case "$#" in
  0) ;;
  1) [[ "$1" == --apply ]] || die "Usage: bash scripts/deploy-oracle.sh [--apply]"; mode=apply ;;
  *) die "Usage: bash scripts/deploy-oracle.sh [--apply]" ;;
esac
cd -- "$(dirname -- "$0")/.."
[[ -f compose.yaml && -f scripts/setup.mjs && -f .env.example ]] || die "Run from an ERA Lab checkout."
[[ "$(uname -m)" == aarch64 ]] || die "Expected the Oracle ARM64 host."
[[ "$(nproc)" -ge 2 ]] || die "Not enough CPU capacity."
for bin in docker awk df ss curl node; do
  command -v "$bin" >/dev/null || die "Missing $bin; use the existing authorized server runtime. Nothing installed."
done
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) process.exit(1)' || die "Node 24+ required; do not replace the shared host runtime."
[[ -S /var/run/docker.sock ]] || die "The local Docker socket is unavailable."
# Do not use an inherited remote Docker context or Compose variable overrides.
d() { env -i PATH="$PATH" HOME="$HOME" docker --host unix:///var/run/docker.sock "$@"; }
c() { d compose --project-name eralab --env-file .env -f compose.yaml "$@"; }
d compose version
docker_root=$(d info --format '{{.DockerRootDir}}') || die "No authorized local Docker access."
[[ "$docker_root" == /* && -d "$docker_root" ]] || die "Cannot verify local Docker storage path."
check_disk() {
  local path="$1" gib="$2" available inodes
  available=$(df -Pk -- "$path" | awk 'END {print $4}')
  inodes=$(df -Pi -- "$path" | awk 'END {print $4}')
  [[ "$available" =~ ^[0-9]+$ && "$inodes" =~ ^[0-9]+$ ]] || die "Cannot measure filesystem $path."
  printf 'Disk %s: %s KiB free; %s free inodes\n' "$path" "$available" "$inodes"
  (( available >= gib * 1024 * 1024 && inodes >= 10000 )) || die "Need at least $gib GiB and 10000 free inodes on $path."
}
check_resources() {
  local gib="$1" available
  available=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
  [[ "$available" =~ ^[0-9]+$ ]] || die "Cannot measure available RAM."
  printf 'Available RAM: %s KiB\n' "$available"
  (( available >= 3 * 1024 * 1024 )) || die "Less than 3 GiB available RAM."
  check_disk / "$gib"
  check_disk "$PWD" "$gib"
  check_disk "$docker_root" "$gib"
  if [[ -d /var/lib/containerd ]]; then check_disk /var/lib/containerd "$gib"; fi
}
check_fresh() {
  local listeners containers networks volumes all_volumes all_networks
  [[ ! -e .env && ! -L .env && ! -e silo.env && ! -L silo.env ]] || die "Existing configuration; use the manual guide rather than overwriting secrets."
  listeners=$(ss -H -ltn 'sport = :15173') || die "Cannot check port 15173."
  [[ -z "$listeners" ]] || die "Port 15173 already in use."
  containers=$(d ps -aq --filter label=com.docker.compose.project=eralab)
  networks=$(d network ls -q --filter label=com.docker.compose.project=eralab)
  volumes=$(d volume ls -q --filter label=com.docker.compose.project=eralab)
  all_volumes=$(d volume ls --format '{{.Name}}')
  all_networks=$(d network ls --format '{{.Name}}')
  [[ -z "$containers$networks$volumes" ]] || die "Existing ERA Lab Docker resources; inspect them manually."
  if grep -Eq '^eralab_(postgres_data|uploads_data)$' <<< "$all_volumes"; then die "Existing named ERA Lab volume."; fi
  if grep -Fxq eralab_default <<< "$all_networks"; then die "Existing named ERA Lab network."; fi
}
check_resources 15
check_fresh
printf 'Existing container resource usage (read only):\n'
d stats --no-stream
printf 'Preflight passed. Proposed limits: 1.5 CPU total, 2 GiB RAM; loopback port 15173.\n'
if [[ "$mode" == check ]]; then
  printf 'No resources changed. Re-run with --apply only when the host has spare capacity.\n'
  exit 0
fi
command -v flock >/dev/null || die "flock is required for the first-install lock."
# Local lock does not affect other Compose projects.
exec 9> .deploy-oracle.lock
flock -n 9 || die "Another deployment is in progress."
check_fresh
check_resources 15
node scripts/setup.mjs
grep -Fxq 'KANEO_CLIENT_URL=http://localhost:5173' .env || die "Unexpected setup template; no containers started."
sed -i 's|^KANEO_CLIENT_URL=http://localhost:5173$|KANEO_CLIENT_URL=http://localhost:15173|' .env
printf '\nKANEO_HOST_PORT=15173\nERALAB_APP_CPUS=1.0\nERALAB_APP_MEMORY=1536m\nERALAB_DB_CPUS=0.5\nERALAB_DB_MEMORY=512m\nERALAB_DB_POOL_MAX=5\n' >> .env
chmod 600 .env silo.env
c config --quiet
# Pull only the two services, not optional storage. Native ARM64 only.
c pull postgres kaneo
for image in postgres:16-alpine ghcr.io/usekaneo/kaneo:2.50.0; do
  [[ "$(d image inspect --format '{{.Os}}/{{.Architecture}}' "$image")" == linux/arm64 ]] || die "Image is not native ARM64: $image"
done
check_resources 10
[[ -z "$(ss -H -ltn 'sport = :15173')" ]] || die "Port 15173 is no longer free."
# The project was verified fresh above. If startup fails, stop only these services,
# preserve all volumes and configuration, and require a manual review.
if ! c up -d --wait --wait-timeout 300 postgres kaneo || ! curl -fsS --max-time 15 -o /dev/null http://127.0.0.1:15173/api/health; then
  c stop kaneo postgres || true
  die "Startup or health check failed. Only ERA Lab stopped; data retained. Inspect logs using the manual guide."
fi
c ps
for service in kaneo postgres; do
  id=$(c ps -q "$service")
  d inspect --format '{{.Name}} memory={{.HostConfig.Memory}} nanoCPUs={{.HostConfig.NanoCpus}} oomKilled={{.State.OOMKilled}}' "$id"
done
printf 'ERA Lab is healthy on VM loopback. Finish private first-admin setup through SSH port forwarding.\n'
printf 'Do not publish the domain before completing administrator setup. See docs/ORACLE.md.\n'
