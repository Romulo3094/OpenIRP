#!/bin/sh
set -eu
# Explicit tools-profile command only; no migration runs when the API starts.
export ConnectionStrings__OpenIRP="$(cat /run/secrets/owner_connection)"
exec dotnet ef database update --project OpenIRP.Infrastructure --startup-project OpenIRP.Api --configuration Release
