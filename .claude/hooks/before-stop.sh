#!/bin/bash
INPUT=$(cat)
# Endlosschleife vermeiden: nicht erneut blockieren, wenn der Stop-Hook schon aktiv war
[ "$(echo "$INPUT" | jq -r '.stop_hook_active')" = "true" ] && exit 0
# Nichts tun, wenn dotnet oder das Testprojekt fehlt (z. B. in Taskplanner)
{ command -v dotnet >/dev/null && [ -d tests/OrderPortal.Application.Tests ]; } || exit 0

if ! dotnet test tests/OrderPortal.Application.Tests --nologo -v q >/tmp/test.out 2>&1; then
  echo "Unit-Tests rot, bitte beheben:" >&2
  grep -E "Failed|error" /tmp/test.out | head -20 >&2
  exit 2
fi
exit 0
