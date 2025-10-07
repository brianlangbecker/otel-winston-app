const winston = require('winston');
const { logs, SeverityNumber } = require('@opentelemetry/api-logs');
const { trace, context } = require('@opentelemetry/api');

// Get OpenTelemetry logger provider
const loggerProvider = logs.getLoggerProvider();
const otelLogger = loggerProvider.getLogger('winston-logger', '1.0.0');

// Map Winston levels to OpenTelemetry severity
const severityMap = {
  error: SeverityNumber.ERROR,
  warn: SeverityNumber.WARN,
  info: SeverityNumber.INFO,
  http: SeverityNumber.INFO,
  verbose: SeverityNumber.DEBUG,
  debug: SeverityNumber.DEBUG,
  silly: SeverityNumber.TRACE,
};

// Custom transport to send logs to OpenTelemetry
class OpenTelemetryTransport extends winston.Transport {
  constructor(opts) {
    super(opts);
  }

  log(info, callback) {
    setImmediate(() => {
      this.emit('logged', info);
    });

    // Get current trace context
    const span = trace.getSpan(context.active());
    const spanContext = span?.spanContext();

    // Create log record
    otelLogger.emit({
      severityNumber: severityMap[info.level] || SeverityNumber.UNSPECIFIED,
      severityText: info.level.toUpperCase(),
      body: info.message,
      attributes: {
        ...info.metadata,
        'log.level': info.level,
      },
      context: spanContext ? context.active() : undefined,
    });

    callback();
  }
}

// Create Winston logger with both console and OpenTelemetry output
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: process.env.SERVICE_NAME || 'otel-winston-app' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, ...metadata }) => {
          const span = trace.getSpan(context.active());
          const spanContext = span?.spanContext();
          const traceId = spanContext?.traceId || 'no-trace';
          const spanId = spanContext?.spanId || 'no-span';

          let msg = `${timestamp} [${level}] [trace_id=${traceId}] [span_id=${spanId}]: ${message}`;

          if (Object.keys(metadata).length > 0) {
            msg += ` ${JSON.stringify(metadata)}`;
          }

          return msg;
        })
      ),
    }),
    new OpenTelemetryTransport({}),
  ],
});

module.exports = logger;
