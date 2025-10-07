# OpenTelemetry Winston App

Node.js app with OpenTelemetry traces, metrics, and Winston logs. Data flows through an OpenTelemetry Collector to Honeycomb.

## Quick Start

1. **Add your Honeycomb API key**:
   ```bash
   echo "HONEYCOMB_API_KEY=your_key_here" > .env
   ```

   **Note**: Shell environment variables override `.env` file values. To verify which key will be used:
   ```bash
   docker compose config | grep HONEYCOMB_API_KEY
   ```

2. **Start everything**:
   ```bash
   docker compose up -d
   ```

3. **View telemetry** at https://ui.honeycomb.io in these datasets:
   - **Traces**: `otel-winston-app`
   - **Metrics**: `otel-winston-app-metrics`
   - **Logs**: `otel-winston-app-logs`

## What's Running

- **App** (port 3000): Generates telemetry every 5 seconds
- **Collector** (ports 4317/4318): Receives and forwards to Honeycomb

## Features

- Auto-generated background telemetry (hello, process, error operations)
- Winston logs with trace_id correlation
- Custom metrics (counters, histograms, gauges)
- Nested spans showing relationships

## Test Endpoints

```bash
curl http://localhost:3000/
curl http://localhost:3000/hello/World
curl http://localhost:3000/process
curl http://localhost:3000/error
```

## View Logs

```bash
docker compose logs -f app           # Application with trace IDs
docker compose logs -f otel-collector # Collector debug output
```

## Stop

```bash
docker compose down
```

## Architecture

```
App → Collector → Honeycomb
```

- App sends OTLP to collector (port 4318)
- Collector enriches and forwards to Honeycomb
- Collector also outputs to console for debugging

## Configuration

Edit `otel-collector-config.yaml` to:
- Change processors (batch size, sampling, etc.)
- Add/remove exporters
- Modify resource attributes

Edit `src/` files to:
- Change telemetry generation frequency
- Add custom spans or metrics
- Modify log levels

## Files

- `src/index.js` - Express app with background telemetry loop
- `src/instrumentation.js` - OpenTelemetry SDK setup
- `src/logger.js` - Winston with OpenTelemetry integration
- `otel-collector-config.yaml` - Collector pipeline config
- `docker-compose.yml` - Container orchestration
- `.env` - Configuration (API keys, endpoints)
