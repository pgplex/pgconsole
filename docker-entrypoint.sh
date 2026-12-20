#!/bin/sh
set -e

CONFIG_PATH="/etc/pgconsole.toml"

# Inline configuration takes precedence in the image. Keep it in memory so
# its contents cannot use file includes or overwrite a mounted configuration.
if [ -z "$PGCONSOLE_CONFIG" ] && [ -f "$CONFIG_PATH" ]; then
  exec node dist/server.mjs --config "$CONFIG_PATH"
fi
exec node dist/server.mjs
