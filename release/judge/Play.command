#!/bin/sh
set -eu
PACKAGE_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec "$PACKAGE_DIR/runtime/python/bin/python3" -I "$PACKAGE_DIR/launcher.py" "$@"
