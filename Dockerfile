FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# olk CLI (Microsoft Outlook) — verified release v0.8.2 linux amd64.
# SHA-256 pinned: fetched from the real release artifact (supply-chain guard).
RUN curl -sL https://github.com/rlrghb/olkcli/releases/download/v0.8.2/olk_0.8.2_linux_amd64.tar.gz -o /tmp/olk.tgz \
  && echo "5c4901cf69b19690072a27e26102bef27eac7dfbdf1b531643e11a321a94bba4  /tmp/olk.tgz" | sha256sum -c - \
  && tar -xzf /tmp/olk.tgz -C /usr/local/bin olk \
  && rm /tmp/olk.tgz \
  && olk version

COPY package*.json ./
RUN npm install
COPY . .

ENV PORT=8080
ENV DATA_DIR=/data
ENV OLK_BIN=olk
# olk stores its encrypted token here (on the mounted GCS volume); the keyring
# password comes from OLK_KEYRING_PASSWORD (set as a Cloud Run env var).
ENV OLK_CONFIG_DIR=/data/olk
EXPOSE 8080
CMD ["npx", "tsx", "src/index.ts"]
