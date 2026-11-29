#!/bin/bash
FILE=$(jq -r '.tool_input.file_path // empty')
[ -z "$FILE" ] && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
BIN=node_modules/.bin

case "$FILE" in
  *.cs)
    command -v dotnet >/dev/null || exit 0
    dotnet format --include "$FILE" >/dev/null 2>&1
    if ! dotnet build --nologo -v q >/tmp/build.out 2>&1; then
      echo "Build fehlgeschlagen nach Änderung an $FILE:" >&2
      grep -E "error" /tmp/build.out | head -20 >&2
      exit 2
    fi ;;
  *.ts|*.tsx)
    # Nur lokal installierte Werkzeuge nutzen, damit npx nichts nachlädt.
    [ -x "$BIN/prettier" ] && "$BIN/prettier" --write "$FILE" >/dev/null 2>&1
    if [ -x "$BIN/tsc" ] && [ -f tsconfig.json ]; then
      if ! "$BIN/tsc" --noEmit >/tmp/tsc.out 2>&1; then
        echo "TypeScript-Fehler:" >&2
        head -20 /tmp/tsc.out >&2
        exit 2
      fi
    fi ;;
esac
exit 0
