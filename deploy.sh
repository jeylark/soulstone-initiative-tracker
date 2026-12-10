#!/usr/bin/env bash
#
# Installs a release bundle on this host. Run it from the extracted bundle folder:
#
#   ./deploy.sh [--from <previous-release-dir>]
#
# With --from, the script copies only data/config from the previous release folder and stops its
# stack first, because both releases publish 127.0.0.1:8080. If the new stack does not become
# healthy, the script prints the container logs and the commands that restore the previous release.
# It never rolls back on its own and never changes the previous folder.

set -euo pipefail

readonly COMPOSE_FILE="docker-compose.release.yml"
readonly ENDPOINT="http://127.0.0.1:8080/"
readonly CONTAINER_UID=1000

previous_dir=""
previous_compose=""
release_dir=""
previous_stopped=false
start_attempted=false

usage() {
  echo "Usage: ./deploy.sh [--from <previous-release-dir>]" >&2
}

die() {
  echo "deploy.sh: $*" >&2
  exit 1
}

# Prints diagnostics and the manual rollback commands once the previous stack has been stopped.
report_failure() {
  local status=$?
  trap - EXIT
  if [ "${status}" -eq 0 ]; then
    return 0
  fi

  echo "" >&2
  echo "deploy.sh: the deployment failed." >&2
  if [ "${start_attempted}" = true ]; then
    echo "" >&2
    echo "Container logs of the new release:" >&2
    (cd "${release_dir}" && docker compose -f "${COMPOSE_FILE}" logs --tail=200) >&2 || true
  fi
  if [ "${previous_stopped}" = true ]; then
    echo "" >&2
    echo "Nothing was rolled back. To restore the previous release, run:" >&2
    echo "  cd '${release_dir}' && docker compose -f ${COMPOSE_FILE} down" >&2
    echo "  cd '${previous_dir}' && docker compose -f ${previous_compose} up -d --wait" >&2
  fi
  exit "${status}"
}

parse_arguments() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --from)
        [ "$#" -ge 2 ] || { usage; die "--from needs a directory."; }
        previous_dir="$2"
        shift 2
        ;;
      -h | --help)
        usage
        exit 0
        ;;
      *)
        usage
        die "unknown argument: $1"
        ;;
    esac
  done
}

check_prerequisites() {
  command -v docker > /dev/null 2>&1 || die "Docker is not installed."
  docker info > /dev/null 2>&1 || die "Docker is not running, or this user cannot reach it."
  docker compose version > /dev/null 2>&1 || die "The Docker Compose plugin is not installed."
  command -v curl > /dev/null 2>&1 || die "curl is not installed."

  local file
  for file in image.tar "${COMPOSE_FILE}" SHA256SUMS metadata.json; do
    [ -f "${file}" ] || die "${file} is missing. Run deploy.sh from the extracted bundle folder."
  done
}

verify_checksums() {
  echo "Verifying checksums..."
  if command -v sha256sum > /dev/null 2>&1; then
    sha256sum --check --quiet SHA256SUMS || die "Checksum verification failed."
  elif command -v shasum > /dev/null 2>&1; then
    shasum --algorithm 256 --check --quiet SHA256SUMS || die "Checksum verification failed."
  else
    die "Neither sha256sum nor shasum is installed."
  fi
}

resolve_previous() {
  [ -n "${previous_dir}" ] || return 0

  [ -d "${previous_dir}" ] || die "The previous release folder ${previous_dir} does not exist."
  previous_dir="$(cd "${previous_dir}" && pwd)"
  [ "${previous_dir}" != "${release_dir}" ] || die "--from must name a different folder."

  if [ -f "${previous_dir}/${COMPOSE_FILE}" ]; then
    previous_compose="${COMPOSE_FILE}"
  elif [ -f "${previous_dir}/docker-compose.yml" ]; then
    previous_compose="docker-compose.yml"
  else
    die "${previous_dir} has no ${COMPOSE_FILE} or docker-compose.yml."
  fi
}

prepare_data_directories() {
  mkdir -p data/config data/logs
  chmod 755 data/config

  if [ -n "${previous_dir}" ] && [ -d "${previous_dir}/data/config" ]; then
    echo "Copying configuration from ${previous_dir}/data/config..."
    cp -a "${previous_dir}/data/config/." data/config/
  fi

  # The container runs as the unprivileged node user, UID 1000.
  local current_uid
  current_uid="$(id -u)"
  if [ "${current_uid}" -eq "${CONTAINER_UID}" ]; then
    :
  elif [ "${current_uid}" -eq 0 ]; then
    chown "${CONTAINER_UID}:${CONTAINER_UID}" data/logs
  elif command -v sudo > /dev/null 2>&1 && sudo -n true 2> /dev/null; then
    sudo chown "${CONTAINER_UID}:${CONTAINER_UID}" data/logs
  else
    die "data/logs must be writable by UID ${CONTAINER_UID}. Run: sudo chown ${CONTAINER_UID}:${CONTAINER_UID} '${release_dir}/data/logs'"
  fi
}

stop_previous() {
  [ -n "${previous_dir}" ] || return 0

  echo "Stopping the previous release in ${previous_dir}..."
  previous_stopped=true
  (cd "${previous_dir}" && docker compose -f "${previous_compose}" down)
}

main() {
  parse_arguments "$@"

  release_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  cd "${release_dir}"

  check_prerequisites
  verify_checksums
  resolve_previous

  echo "Loading the image..."
  docker load --input image.tar

  prepare_data_directories

  trap report_failure EXIT
  stop_previous
  echo "Starting the release..."
  start_attempted=true
  docker compose -f "${COMPOSE_FILE}" up -d --wait --no-build

  echo "Checking ${ENDPOINT}..."
  curl --fail --silent --show-error --retry 10 --retry-delay 2 --retry-connrefused \
    --output /dev/null "${ENDPOINT}"

  trap - EXIT
  echo "Release is running at ${ENDPOINT}"
}

main "$@"
