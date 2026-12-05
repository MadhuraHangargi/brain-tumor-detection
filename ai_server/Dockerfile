
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    libglib2.0-0 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

COPY models/ ./models/

COPY main.py .

RUN pip install --no-cache-dir \
    torch \
    fastapi \
    uvicorn \
    python-multipart \
    numpy \
    opencv-python-headless \
    pillow

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

