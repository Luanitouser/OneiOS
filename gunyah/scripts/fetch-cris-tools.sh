#!/bin/bash
# SPDX-License-Identifier: Apache-2.0
# Fetch Cris's Python build helpers from the pinned commit of crisazas/OneOS (gunyah/VERSIONS.env) into
# out/ios/src/crisazas-OneOS. OneiOS tracks no Python, so these stay other-project pinned code, as UniXNU's do.
#   gunyah/scripts/fetch-cris-tools.sh [DEST]   prints the folder that holds the helpers
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
# shellcheck source=/dev/null
source "${REPO_ROOT}/gunyah/VERSIONS.env"
DEST="${1:-${REPO_ROOT}/out/ios/src/crisazas-OneOS}"
TOOLS="build-root-policies.py patch-adt-trustcache.py build-droidvm-storage-linux.py vnc-snap.py"

have_all() {
    local t
    [ "$(git -C "${DEST}" rev-parse HEAD 2>/dev/null)" = "${CRIS_ONEOS_COMMIT}" ] || return 1
    for t in ${TOOLS}; do [ -f "${DEST}/ios/scripts/${t}" ] || return 1; done
}

if ! have_all; then
    rm -rf "${DEST:?}"
    mkdir -p "${DEST}"
    git -C "${DEST}" init -q
    git -C "${DEST}" remote add origin "${CRIS_ONEOS_URL}"
    git -C "${DEST}" fetch -q --depth 1 --filter=blob:none origin "${CRIS_ONEOS_COMMIT}"
    git -C "${DEST}" sparse-checkout set --no-cone /ios/scripts/
    git -C "${DEST}" checkout -q --detach FETCH_HEAD
    have_all || { echo "fetch-cris-tools: ${CRIS_ONEOS_COMMIT} lacks one of: ${TOOLS}" >&2; exit 1; }
fi
echo "${DEST}/ios/scripts"
