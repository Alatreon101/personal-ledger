#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -e .env ]; then
  umask 077
  secret=$(openssl rand -hex 32)
  (set -C; echo "JWT_SECRET=$secret" > .env)
fi
exec docker compose up --build
