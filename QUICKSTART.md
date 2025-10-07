# Quick Start

## 1. Setup

```bash
echo "HONEYCOMB_API_KEY=your_key_here" > .env
```

**Verify which key will be used** (shell env vars override .env):
```bash
docker compose config | grep HONEYCOMB_API_KEY
```

## 2. Run

```bash
docker compose up -d
```

## 3. View Data

Go to https://ui.honeycomb.io and look for these datasets:
- **Traces**: `otel-winston-app`
- **Metrics**: `otel-winston-app-metrics`
- **Logs**: `otel-winston-app-logs`

## That's it!

The app generates telemetry every 5 seconds automatically.

### Optional: Test endpoints manually

```bash
curl http://localhost:3000/process
```

### View logs

```bash
docker compose logs -f app
```

### Stop

```bash
docker compose down
```
