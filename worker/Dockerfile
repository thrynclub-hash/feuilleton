# Worker de render do Feuilleton: Python + FFmpeg. Roda em qualquer host de container (Railway, Render, Fly, VPS).
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FEUILLETON_CONFIG_DIR=/app/config WORKER_TMP=/tmp/feuilleton
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY worker/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
COPY config /app/config
COPY worker/feuilleton_worker /app/feuilleton_worker

RUN useradd -m -u 10001 feuilleton && mkdir -p /tmp/feuilleton && chown -R feuilleton /tmp/feuilleton
USER feuilleton
CMD ["python", "-m", "feuilleton_worker"]
