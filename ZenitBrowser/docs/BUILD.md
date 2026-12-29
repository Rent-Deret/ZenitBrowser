# Building ZenitBrowser

## Prerequisites

- **Rust toolchain**: `rustc` / `cargo` 1.80+
- **Linux prototype dependencies** (dynamic system libraries only — no bundled engine):
  - `pkg-config`
  - `libgtk-4-dev` (or distribution equivalent)
  - `libwebkitgtk-6.0-dev` (or `libwebkit2gtk-4.1-dev`)

## Running Core Unit Tests

```bash
cd ZenitBrowser
cargo test -p zenit-vendor-api -p zenit-runtime-detector -p zenit-security -p zenit-download -p zenit-storage -p zenit-core
```

## Building the Linux WebKitGTK Prototype

```bash
cargo build -p zenit-app-linux
# With native GTK4/WebKitGTK bindings enabled:
cargo build -p zenit-vendor-webkitgtk --features native-gtk
```

## Web Shell Preview

The accompanying interactive ZenitBrowser Shell & Framework Workbench runs with Node.js:

```bash
npm install
npm run dev
```

Note: In environments without `rustc` / `libwebkitgtk-6.0`, Cargo builds cannot run; the Node/TypeScript logic mirror unit tests run via `npx tsx --test`.
