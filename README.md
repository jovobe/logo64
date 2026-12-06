<p align="center"><img src="docs/images/logo.svg" width="96" height="96" alt="logo64 logo: a 3×3 grid of green pixels forming an L"></p>

# logo64

A small self-hosted web app that keeps a library of company logos and shows them
on a [Divoom Pixoo64](https://divoom.com/) pixel display on your local network.

![The logo library with seven example companies, one marked "On display"](docs/images/screenshot-library.png)

![Editing a company: the live 64×64 panel preview next to the background, padding and brightness controls](docs/images/screenshot-edit.png)

<sub>The companies and logos shown are fictional examples.</sub>

> [!WARNING]
> **Run this on a trusted local network only. Never expose it to the internet.**
> The app has no login: anyone who can reach it can show images on your display
> and add, edit or delete logos. It also fetches images from any URL it is
> given (for logo imports and the colour pipette), so on a public address it
> would act as an open proxy into your network. See [SECURITY.md](SECURITY.md).

## Features

- **Logo library**: add a company by uploading an image or pasting an image URL.
  The original is kept, so the logo can be reprocessed whenever its settings change.
- **64×64 conversion**: every logo is fitted onto the Pixoo64's 64×64 panel, with a
  live in-browser preview of exactly what the device will show.
- **Background and border**: pick the background with a colour picker, hex input,
  presets, **Match** (samples the logo's corners), or a pipette that takes a
  colour from anywhere in the logo. Add a border in the background colour to give
  the logo room.
- **Show and Clear**: put any company on the display with one click, or return the
  device to its clock face.
- **Brightness**: set the backlight per company, plus a separate Clock Brightness
  that applies when the display is cleared.
- **Try on device**: preview an unsaved draft on the real display from the Add or
  Edit form; cancelling restores whatever was showing before.
- **On Display badge**: the app tracks what it last sent to the device and
  re-shows a company automatically when you save changes to it.

The domain language used in the code and UI is defined in [GLOSSARY.md](GLOSSARY.md).

## How it talks to the device

The Pixoo64 exposes a local HTTP API at `http://<device-ip>:9000/divoom_api`. The
server sends it commands such as `Draw/SendHttpGif` (draw a 64×64 frame),
`Channel/SetBrightness` and `Channel/SetIndex` (switch back to the clock). No
cloud account or Divoom app is involved; the server only needs to reach the
device on your network.

## Configuration

| Variable          | Required | Description                                                                                  |
| ----------------- | -------- | -------------------------------------------------------------------------------------------- |
| `PIXOO_IP`        | yes      | IP address of the Pixoo64, or `host:port` (defaults to port 9000). Find it in the Divoom app. |
| `PIXOO_DATA_DIR`  | no       | Where companies, logos and settings are stored. Defaults to `./data`.                         |
| `PORT` / `HOST`   | no       | Standard Nuxt server settings (the Docker image uses `0.0.0.0:3000`).                         |

## Running with Docker

Prebuilt images for `linux/amd64` and `linux/arm64` (e.g. a Raspberry Pi) are
published to the GitHub Container Registry as `ghcr.io/jovobe/logo64`.

Copy [`docker-compose.yml`](docker-compose.yml) and [`.env.example`](.env.example)
to your host, then:

```bash
cp .env.example .env   # set PIXOO_IP
docker compose up -d
```

The app is then on port 3000. Data lives in the named volume `logo64-data`,
mounted at `/app/data`.

### Versions

logo64 follows [semantic versioning](https://semver.org). Every release is
listed with its notes under [Releases](https://github.com/jovobe/logo64/releases),
and the running version is shown in the app's footer. Each image is tagged with
its full version and the versions it belongs to, so pick how far updates go:

| Tag                       | Follows                                                         |
| ------------------------- | --------------------------------------------------------------- |
| `1` (the compose file's)  | every 1.x.y release: features and fixes, no breaking changes    |
| `1.2`                     | only fixes for 1.2                                              |
| `1.2.3`                   | exactly that release                                            |
| `latest`                  | every release, including major ones that may need you to act    |

A major release (e.g. 2.0.0) means you have to do something, such as set a new
environment variable; its release notes say what.

To build the image yourself:

```bash
docker build -t logo64 .
```

## Development

Requirements: [Bun](https://bun.sh) and, for anything beyond the tests, a
Pixoo64 on your network.

```bash
bun install
cp .env.example .env   # set PIXOO_IP
bun dev                # http://localhost:3000
```

Checks (the same ones CI runs on every pull request):

```bash
bun run lint
bun run typecheck
bun run test           # vitest; note that plain `bun test` runs Bun's own runner instead
```

The end-to-end tests run against a fake Pixoo device, so no hardware is needed.
To check that your real device is reachable:

```bash
PIXOO_IP=192.168.1.50 bun run check:device
```

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License

Licensed under either of

- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE) or
  <http://www.apache.org/licenses/LICENSE-2.0>)
- MIT license ([LICENSE-MIT](LICENSE-MIT) or <http://opensource.org/licenses/MIT>)

at your option.

### Contribution

Unless you explicitly state otherwise, any contribution intentionally submitted
for inclusion in the work by you, as defined in the Apache-2.0 license, shall be
dual licensed as above, without any additional terms or conditions.

## Trademarks

This is an independent project and is not affiliated with, endorsed by, or
sponsored by Divoom. "Divoom" and "Pixoo" are trademarks of their respective
owner and are used here only to describe the hardware this app works with.
