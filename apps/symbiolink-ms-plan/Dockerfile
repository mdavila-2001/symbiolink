# syntax=docker/dockerfile:1
# symbiolink-ms-plan: one image, three processes (see infra/docker/docker-compose.yml):
#   web       gunicorn config.wsgi:application          (default CMD)
#   consumer  python manage.py run_user_registered_consumer
#   payments  python manage.py run_payment_result_consumer
#   relay     python manage.py run_outbox_relay
# Only runtime dependencies are installed: no pytest, mypy or testcontainers.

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
# Fixed non-root identity: the service never needs to write to its own filesystem.
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=builder /opt/venv /opt/venv
COPY --chown=app:app manage.py ./
COPY --chown=app:app config ./config
COPY --chown=app:app plans ./plans
USER app
EXPOSE 8000
# --no-control-socket: gunicorn's admin socket is not needed here and the app user has no home.
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--access-logfile", "-", "--no-control-socket"]
