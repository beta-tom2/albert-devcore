#!/usr/bin/env bash
# Execute only the generated fixtures. All test dependencies are temporary.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export IMPACT_TOOLS="$work"
for stack in "${@:-jest pytest junit go}"; do
  for runner in $stack; do
    case "$runner" in
      jest) npm --prefix "$work" install --ignore-scripts --no-audit --no-fund --save-exact jest@29.7.0 ;;
      pytest)
        python3 -m venv "$work/venv"
        "$work/venv/bin/python" -m pip install -q pytest==8.3.5 coverage==7.8.2 ;;
      junit)
        mvnroot=https://repo.maven.apache.org/maven2/org
        curl -fsSL --retry 3 "$mvnroot/junit/platform/junit-platform-console-standalone/1.11.4/junit-platform-console-standalone-1.11.4.jar" -o "$work/junit.jar"
        curl -fsSL --retry 3 "$mvnroot/jacoco/org.jacoco.agent/0.8.12/org.jacoco.agent-0.8.12-runtime.jar" -o "$work/agent.jar"
        curl -fsSL --retry 3 "$mvnroot/jacoco/org.jacoco.cli/0.8.12/org.jacoco.cli-0.8.12-nodeps.jar" -o "$work/cli.jar" ;;
      go) go version ;;
      *) exit 2 ;;
    esac
    python3 -B impact_replay.py "$runner"
  done
done
