#!/usr/bin/env sh
# Generates the ES256 signing key for the local Supabase stack. An existing key is
# kept, because replacing it invalidates every local session.
# config.jsonc points auth.signing_keys_path at this file, so the CLI appends the
# new key to it; the file must already exist as a JSON array.
set -eu

cd "$(dirname "$0")/.."

if [ -s supabase/signing_key.json ] && grep -q '"kty"' supabase/signing_key.json; then
    echo "supabase/signing_key.json already exists, keeping it"
else
    (umask 077 && echo '[]' > supabase/signing_key.json)
    npx supabase gen signing-key --algorithm ES256 --append
fi
