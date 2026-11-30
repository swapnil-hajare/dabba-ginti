FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY requirements.txt fetch_model.py ./
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt && python fetch_model.py
COPY server.py ./
COPY dist ./dist
ENV PORT=8080 BIND_HOST=0.0.0.0
EXPOSE 8080
USER 65534:65534
CMD ["python", "server.py"]
