---
name: refresh-language-runner
description: Rebuilds and replaces the language-specific Docker worker after changes to an execution harness, tracer, serializer, runtime dependencies, or Dockerfile. Use whenever modifying a language execution environment.
---

# Refresh Language Runner Containers

Use this workflow after changing code or configuration that is copied into a language runner image. A running worker uses the image it was created from; rebuilding the image alone does not update that worker.

## 1. Identify the affected runtime

Inspect the changed files and determine whether they run inside a language container or in the host application.

Current runtime mapping:

| Language | Image | Build context | Worker name prefix |
| --- | --- | --- | --- |
| Python | `algovision-python-runner:dev` | `runners/python` | `algovision-python-worker-` |

Python runner files, including `runner.py`, `harness.py`, `tracing/`, and `Dockerfile`, are part of the image. When another language runner is added, discover its actual image tag, Dockerfile, build context, and worker naming in the implementation; add its mapping here rather than guessing.

Do not rebuild a language image for unrelated UI, visualization, or application changes. Changes only to host-side orchestration (for example, `lib/docker-runner/`) require reloading or restarting the host application if hot reload does not pick them up, not rebuilding the language image.

## 2. Rebuild the affected image

For changes baked into the Python image, run from the repository root:

```bash
docker build -t algovision-python-runner:dev ./runners/python
```

For another language, use that runtime's verified image tag and build context. Build only the affected language image.

## 3. Replace only that language's active worker

List the matching worker, confirm it belongs to the affected runtime, then stop that specific container:

```bash
docker ps --filter "name=algovision-python-worker-" --format "table {{.ID}}\t{{.Image}}\t{{.Names}}"
docker kill <CONTAINER_ID>
```

The Python worker manager detects the container exit and starts a replacement from the image tag. If the application is not running or no worker is active, the next execution request starts a worker; do not kill unrelated containers or restart the Docker daemon.

In shared or production environments, avoid interrupting an active execution without coordinating first.

## 4. Verify

- Confirm the replacement worker uses the expected language image.
- Run the narrowest relevant runner tests and, when available, a smoke execution through the application.
- If the app is not running, report that the image was rebuilt and the worker will be created on the next execution request.

Do not use `docker restart` as a substitute for replacing a worker after an image rebuild: it restarts the existing container rather than creating one from the newly built image.
