# Set up wee on this computer

wee is an open-source app for building and running AI workflows. It runs on this computer and opens in the browser at http://localhost:7676. Install it, start it, check it, connect a model, and tell me what to do first.

Code: https://github.com/thettteus/workflow-execution-engine

## Rules

- Ask me before you install something on the system (Docker, Go, Node, pnpm, Ollama) or download a model.
- Do not ask me for an API key, and do not read or print one. I type keys in wee.
- wee also uses `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` from the shell that starts it. If one is set, tell me so, never its value, and ask me before you start wee.
- wee has no login. Keep it on 127.0.0.1, and do not open its port to the network.
- Do not stop a program that was already running, and do not delete files that you did not make.
- Say that it works only when the checks in step 3 pass. If something fails, show me the real error.

## 1. Look at what is here

```sh
git --version
docker info --format '{{.ServerVersion}}' && docker compose version
go version        # 1.23 or newer
node --version    # 22.12 or newer (20.19 works too)
pnpm --version    # 10 or newer
lsof -nP -iTCP:7676 -sTCP:LISTEN         # nothing, if the port is free
curl -s http://localhost:7676/healthz    # ok, if wee is already running here
```

If wee is already running here, ask me before you go on. If another program has port 7676, give wee another one, as step 2 says.

Use Docker if it is running. If it is not, build from the source, and if something for that is missing too, ask me what to install or start. On Linux, ask me if I want a local model: then build from the source, because a container cannot reach a model server that listens only on 127.0.0.1.

## 2. Install and start

Work in a new folder, `wee`, where we are now. If it exists, or if we are inside a git repository, ask me where to put it.

```sh
git clone https://github.com/thettteus/workflow-execution-engine.git wee
cd wee
```

With Docker. The first build takes a few minutes. For another port, change the first 7676 under `ports` in `compose.yaml`.

```sh
docker compose up --build --detach
```

From the source. The last line keeps wee running after you finish, with its output in `wee.log`. For another port, add `--addr 127.0.0.1:7677` after `ui/dist`.

```sh
go build -o wee ./cli
pnpm --dir ui install
pnpm --dir ui build
nohup ./wee serve --templates examples/templates --ui-dir ui/dist > wee.log 2>&1 < /dev/null &
```

## 3. Check

Use the port that you chose. From the source, read `wee.log` first: a line that starts with `wee:` is an error, and then another wee may be answering these checks.

```sh
curl -s http://localhost:7676/healthz              # ok
curl -s http://localhost:7676/ | grep '<title>'    # WEE
curl -s http://localhost:7676/api/templates        # a list with "pr-review" in it
./wee cli                                          # one small run, with no key: "succeeded"
```

With Docker, the last one is `docker compose exec wee wee cli`.

## 4. Connect a model

The AI steps need one. `./wee models` (with Docker: `docker compose exec wee wee models`) lists the models of a server that is running here: Ollama on port 11434, LM Studio on 1234, MLX or llama.cpp on 8080.

If it lists any, tell me their names and which one you would use. If it lists none, ask me which I want:

- **A local model.** It costs nothing, and my files stay here. With Ollama: `ollama pull qwen3:4b`, about 2.5 GB.
- **A hosted model** from OpenAI, Anthropic or a compatible provider, which bills me for it. In wee I open **Settings**, add the provider and type my key. It is kept until wee stops. `docs/self-hosted.md` says how to keep it longer.

## 5. Tell me

1. The folder, the address, and the way that you used. Open the address for me.
2. How to stop wee and how to start it again. From the source, `kill $(lsof -ti tcp:7676 -sTCP:LISTEN)` stops it, the last line of step 2 starts it, and it does not start by itself with the computer.
3. How to update it: make a backup, as `docs/self-hosted.md` says, stop wee, run `git pull`, and do steps 2 and 3 again without the clone.
4. Where my work is kept. With Docker, in two volumes, which `docker compose down -v` deletes. From the source, in `wee/.workflow`, so I must not delete that folder.
5. What to do first: **Browse templates**, **Open** on Issue Triage, **Run**, the link of a public issue on GitHub, a model, and **Run**. A small local model is enough for that one. PR Review works the same way, but a model as small as Qwen3 4B can fail at it or report false findings.
