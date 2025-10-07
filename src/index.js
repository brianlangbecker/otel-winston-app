// Must require instrumentation first
require('./instrumentation');

const express = require('express');
const logger = require('./logger');
const { trace, metrics, context } = require('@opentelemetry/api');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON
app.use(express.json());

// Get tracer and meter
const tracer = trace.getTracer('otel-winston-app', '1.0.0');
const meter = metrics.getMeter('otel-winston-app', '1.0.0');

// Create custom metrics
const requestCounter = meter.createCounter('http_requests_total', {
  description: 'Total number of HTTP requests',
});

const requestDuration = meter.createHistogram('http_request_duration_ms', {
  description: 'HTTP request duration in milliseconds',
});

const activeRequests = meter.createUpDownCounter('http_active_requests', {
  description: 'Number of active HTTP requests',
});

// Middleware to add custom tracing and metrics
app.use((req, res, next) => {
  const startTime = Date.now();

  // Track active requests
  activeRequests.add(1, {
    method: req.method,
    route: req.path,
  });

  // Get current span and add attributes
  const span = trace.getSpan(context.active());
  if (span) {
    span.setAttribute('http.custom.user_agent', req.headers['user-agent'] || 'unknown');
  }

  logger.info(`Incoming request: ${req.method} ${req.path}`, {
    method: req.method,
    path: req.path,
    userAgent: req.headers['user-agent'],
  });

  // Capture response
  res.on('finish', () => {
    const duration = Date.now() - startTime;

    requestCounter.add(1, {
      method: req.method,
      route: req.path,
      status: res.statusCode,
    });

    requestDuration.record(duration, {
      method: req.method,
      route: req.path,
      status: res.statusCode,
    });

    activeRequests.add(-1, {
      method: req.method,
      route: req.path,
    });

    logger.info(`Request completed: ${req.method} ${req.path}`, {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration: `${duration}ms`,
    });
  });

  next();
});

// Root endpoint
app.get('/', (req, res) => {
  logger.info('Processing root endpoint');
  res.json({
    message: 'OpenTelemetry Winston App',
    version: '1.0.0',
    endpoints: [
      'GET /',
      'GET /hello/:name',
      'GET /process',
      'GET /error',
    ],
  });
});

// Hello endpoint with parameter
app.get('/hello/:name', (req, res) => {
  const { name } = req.params;

  return tracer.startActiveSpan('greet_user', (span) => {
    logger.info(`Greeting user: ${name}`, { userName: name });

    span.setAttribute('user.name', name);
    span.addEvent('user_greeted', { name });

    const response = {
      greeting: `Hello, ${name}!`,
      timestamp: new Date().toISOString(),
    };

    logger.debug('Generated greeting response', { response });

    span.end();
    res.json(response);
  });
});

// Simulate processing with nested spans
app.get('/process', async (req, res) => {
  return tracer.startActiveSpan('process_request', async (parentSpan) => {
    logger.info('Starting processing task');
    parentSpan.setAttribute('task.type', 'processing');

    try {
      // Simulate database query
      await tracer.startActiveSpan('database_query', async (dbSpan) => {
        logger.debug('Querying database');
        dbSpan.setAttribute('db.system', 'postgresql');
        dbSpan.setAttribute('db.statement', 'SELECT * FROM users');

        await simulateWork(100);
        dbSpan.addEvent('query_completed');
        logger.debug('Database query completed');
        dbSpan.end();
      });

      // Simulate external API call
      await tracer.startActiveSpan('external_api_call', async (apiSpan) => {
        logger.debug('Calling external API');
        apiSpan.setAttribute('http.url', 'https://api.example.com/data');
        apiSpan.setAttribute('http.method', 'GET');

        await simulateWork(150);
        apiSpan.addEvent('api_response_received');
        logger.debug('External API call completed');
        apiSpan.end();
      });

      // Simulate business logic
      await tracer.startActiveSpan('business_logic', async (logicSpan) => {
        logger.debug('Executing business logic');
        logicSpan.setAttribute('logic.type', 'calculation');

        await simulateWork(75);
        logicSpan.addEvent('calculation_completed');
        logger.info('Business logic completed');
        logicSpan.end();
      });

      const result = {
        status: 'success',
        processingTime: '325ms',
        data: {
          users: 42,
          apiData: 'sample_data',
          calculation: 12345,
        },
      };

      logger.info('Processing completed successfully', { result });
      parentSpan.setAttribute('result.status', 'success');
      parentSpan.end();

      res.json(result);
    } catch (error) {
      logger.error('Processing failed', { error: error.message, stack: error.stack });
      parentSpan.recordException(error);
      parentSpan.setAttribute('result.status', 'error');
      parentSpan.end();

      res.status(500).json({ error: 'Processing failed' });
    }
  });
});

// Error endpoint to demonstrate error logging
app.get('/error', (req, res) => {
  return tracer.startActiveSpan('error_endpoint', (span) => {
    logger.warn('Error endpoint called - this will generate an error');

    try {
      throw new Error('Intentional error for demonstration');
    } catch (error) {
      logger.error('Caught intentional error', {
        error: error.message,
        stack: error.stack,
      });

      span.recordException(error);
      span.setAttribute('error', true);
      span.end();

      res.status(500).json({
        error: error.message,
        message: 'This is a demo error endpoint',
      });
    }
  });
});

// Helper function to simulate work
function simulateWork(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Background telemetry generator
async function generateTelemetry() {
  const operations = ['hello', 'process', 'error'];
  const names = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'];

  while (true) {
    await simulateWork(5000); // Wait 5 seconds between operations

    const operation = operations[Math.floor(Math.random() * operations.length)];

    try {
      switch (operation) {
        case 'hello':
          await tracer.startActiveSpan('background_hello', async (span) => {
            const name = names[Math.floor(Math.random() * names.length)];
            logger.info(`Background task: Greeting ${name}`, { userName: name, background: true });
            span.setAttribute('user.name', name);
            span.setAttribute('task.type', 'background');
            await simulateWork(100);
            span.end();
          });
          break;

        case 'process':
          await tracer.startActiveSpan('background_process', async (parentSpan) => {
            logger.info('Background task: Processing data', { background: true });
            parentSpan.setAttribute('task.type', 'background');

            // Simulate database work
            await tracer.startActiveSpan('background_db_query', async (dbSpan) => {
              logger.debug('Background: Querying database', { background: true });
              dbSpan.setAttribute('db.system', 'postgresql');
              await simulateWork(150);
              dbSpan.end();
            });

            // Simulate API call
            await tracer.startActiveSpan('background_api_call', async (apiSpan) => {
              logger.debug('Background: Calling API', { background: true });
              apiSpan.setAttribute('http.method', 'GET');
              await simulateWork(200);
              apiSpan.end();
            });

            logger.info('Background task: Processing complete', { background: true });
            parentSpan.end();
          });
          break;

        case 'error':
          await tracer.startActiveSpan('background_error', async (span) => {
            logger.warn('Background task: Simulating error condition', { background: true });
            try {
              throw new Error('Background task error simulation');
            } catch (error) {
              logger.error('Background task error', {
                error: error.message,
                background: true
              });
              span.recordException(error);
              span.setAttribute('error', true);
            }
            span.end();
          });
          break;
      }
    } catch (error) {
      logger.error('Telemetry generation error', { error: error.message });
    }
  }
}

// Start server
app.listen(PORT, () => {
  logger.info(`Server started on port ${PORT}`, { port: PORT });
  console.log(`\nServer running at http://localhost:${PORT}`);
  console.log(`Try these endpoints:`);
  console.log(`  - http://localhost:${PORT}/`);
  console.log(`  - http://localhost:${PORT}/hello/World`);
  console.log(`  - http://localhost:${PORT}/process`);
  console.log(`  - http://localhost:${PORT}/error`);
  console.log(`\nBackground telemetry generation is running...`);

  // Start background telemetry generation
  generateTelemetry().catch((error) => {
    logger.error('Background telemetry loop failed', { error: error.message });
  });
});
