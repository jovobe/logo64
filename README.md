# pixoo-v2

Web UI for controlling the [Pixoo64](https://www.divoom.com/products/pixoo-64) pixel display. Manage a library of company logos and push them to the device over your local network.

## Features

- Upload and manage company logos
- Automatically converts images to the 64×64 pixel format the Pixoo64 expects
- Push any logo to the display with one click
- Clear the display

## Requirements

- A Pixoo64 device on your local network
- [Bun](https://bun.sh) (for local development)
- Docker (for deployment)

## Development

Install dependencies:

```bash
bun install
```

Copy the environment file and set your device's IP:

```bash
cp .env.example .env
```

```env
PIXOO_IP=192.168.1.x
```

Start the development server on `http://localhost:3000`:

```bash
bun dev
```

Run tests:

```bash
bun test
```

## Deployment

The app is packaged as a Docker image and deployed via Docker Compose.

### Build and push

Every push to `main` triggers the [`Build and publish image`](.github/workflows/docker-publish.yml)
GitHub Action, which runs the tests and then publishes `ghcr.io/jovobe/pixoo-logo:latest`
(plus a `:sha-<commit>` tag). You can also trigger it manually from the Actions tab.

To build and push by hand:

```bash
docker buildx build --platform linux/amd64 -t ghcr.io/jovobe/pixoo-logo:latest . --push
```

### Run on the Docker host

Copy `docker-compose.yml` and `.env.example` from the repo root to your host, then:

```bash
cp .env.example .env   # set PIXOO_IP
docker compose up -d
```

Company data and logos are stored in a named Docker volume (`pixoo-data`) mounted at `/app/data`.
