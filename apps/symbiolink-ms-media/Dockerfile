# syntax=docker/dockerfile:1
# symbiolink-ms-media: one web process (gunicorn). Only runtime dependencies are installed:
# no pytest, mypy or testcontainers. Storage is S3-compatible and chosen by the environment
# (Neon Storage in the cloud, MinIO offline), so nothing about it is baked into the image.

FROM python:3.14-slim AS builder
ENV PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
WORKDIR /build
COPY requirements.txt ./
RUN pip install -r requirements.txt

FROM python:3.14-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"
# python-magic needs the libmagic shared library to read the real file signature.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libmagic1 \
    && rm -rf /var/lib/apt/lists/*
# Fixed non-root identity: the service never needs to write to its own filesystem.
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=builder /opt/venv /opt/venv
COPY --chown=app:app manage.py ./
COPY --chown=app:app config ./config
COPY --chown=app:app media_assets ./media_assets
USER app
EXPOSE 8001
# Two workers so one image conversion does not block /health; the timeout covers a large animated GIF.
# --no-control-socket: gunicorn's admin socket is not needed here and the app user has no home.
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8001", "--workers", "2", "--timeout", "60", "--access-logfile", "-", "--no-control-socket"]
