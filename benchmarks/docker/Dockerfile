FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive
ENV DISPLAY=:99

RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    bc \
    build-essential \
    ca-certificates \
    curl \
    fonts-dejavu-core \
    git \
    imagemagick \
    jq \
    libatomic1 \
    novnc \
    openbox \
    procps \
    python3 \
    python3-pil \
    python3-pil.imagetk \
    python3-pip \
    python3-tk \
    ripgrep \
    scrot \
    sqlite3 \
    unzip \
    websockify \
    x11-utils \
    x11vnc \
    xclip \
    xdotool \
    xvfb \
    xz-utils \
    zip \
  && rm -rf /var/lib/apt/lists/*

# Install Google Chrome for headless rendering tasks (desk-06)
RUN apt-get update && apt-get install -y --no-install-recommends \
    wget gnupg2 \
  && wget -q -O /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
  && apt-get install -y --no-install-recommends /tmp/chrome.deb \
  && rm -f /tmp/chrome.deb \
  && rm -rf /var/lib/apt/lists/*

# Install Node 26.3.0 and Pi 1.5.2 globally
RUN curl -fsSL https://nodejs.org/dist/v26.3.0/node-v26.3.0-linux-x64.tar.xz -o /tmp/node26.tar.xz \
  && tar -xJf /tmp/node26.tar.xz -C /usr/local --strip-components=1 \
  && rm -f /tmp/node26.tar.xz \
  && npm install -g --no-audit --no-fund @earendil-works/pi-coding-agent@1.5.2 \
  && pi --version

RUN mkdir -p /workspace /session /opt/pi-freehand-memory
WORKDIR /workspace

COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
