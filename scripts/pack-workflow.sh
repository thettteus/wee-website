#!/bin/sh
# Packs a workflow for download, laid out like wee's own examples folder, so
# that unzipping it there puts it in the app's "Browse templates".
# usage: scripts/pack-workflow.sh <wee binary> <workflow folder>...
set -eu
out=$(cd "$(dirname "$0")/.." && pwd)/public/workflows
wee=$1
shift
mkdir -p "$out"
for job; do
  id=$(basename "$job")
  name=$(echo "$id" | awk -F- '{ for (i = 1; i <= NF; i++) $i = toupper(substr($i, 1, 1)) substr($i, 2) } 1')
  tmp=$(mktemp -d)
  mkdir "$tmp/$id" "$tmp/templates"
  cp "$job"/* "$tmp/$id/"
  "$wee" export "$job/workflow.yaml" -o "$tmp/templates/$id.tar" >/dev/null
  cat > "$tmp/$id/README.txt" <<END
$id, a workflow for wee
https://github.com/thettteus/workflow-execution-engine

1. Unzip this file inside wee's "examples" folder. You get
   examples/$id and examples/templates/$id.tar

2. Put the sample files where the workflow can read them.
   With Docker, from wee's folder:
     docker compose cp examples/$id/. wee:/workflows/
   From source, start wee with the folder in front of the command:
     WEE_WORKSPACE_ROOT="\$PWD/examples/$id" ./wee serve ...

3. In wee, open "Browse templates", then "Advanced", and open $name.

4. Press Run and choose a model. The run on the website used
   Qwen3 4B on a laptop.

The people, companies and numbers in the sample files are made up.
END
  rm -f "$out/$id.zip"
  (cd "$tmp" && zip -qrX "$out/$id.zip" "$id" templates)
  rm -r "$tmp"
done
