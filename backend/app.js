'use strict';

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('node:path');

function createPool(env = process.env) {
  return mysql.createPool({
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'flavor_db',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 50,
    connectTimeout: 5000
  });
}

// Inject the database pool so HTTP tests do not require a live MySQL instance.
function createApp(db) {
  if (!db || typeof db.execute !== 'function' || typeof db.query !== 'function') {
    throw new TypeError('A MySQL-compatible pool is required');
  }
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json());
  app.use('/images', express.static(path.join(__dirname, '../frontend/images')));

  // Liveness checks the HTTP process; readiness checks its database connection.
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/ready', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ready' });
    } catch (error) {
      console.error('Database readiness failed:', error.code || error.name);
      res.status(503).json({ status: 'unavailable', error: 'Database unavailable' });
    }
  });

  app.get('/api/flavors/:type', async (req, res, next) => {
    const flavorType = req.params.type;
    if (typeof flavorType !== 'string' || !flavorType.trim() || [...flavorType].length > 50) {
      return res.status(400).json({ error: '无效的风味类型参数' });
    }

    try {
      const [baseResults] = await db.execute(
        'SELECT * FROM flavors WHERE type = ?', [flavorType]
      );
      if (baseResults.length === 0) {
        return res.status(404).json({ error: 'Flavor not found' });
      }

      const [[sqlResults], [propResults]] = await Promise.all([
        db.execute('SELECT field_name, field_type, description FROM flavor_sql_fields WHERE flavor_type = ? ORDER BY id', [flavorType]),
        db.execute('SELECT property_name, property_value FROM flavor_properties WHERE flavor_type = ? ORDER BY id', [flavorType])
      ]);
      const flavor = baseResults[0];

      // Preserve the existing frontend response contract.
      res.json({
        nameEn: flavor.name_en,
        nameCn: flavor.name_cn,
        description: flavor.description,
        image: flavor.image_url,
        sqlInfo: sqlResults.map(row => ({
          field: row.field_name,
          type: row.field_type,
          description: row.description
        })),
        flavorData: propResults.map(row => ({
          name: row.property_name,
          value: row.property_value
        }))
      });
    } catch (error) {
      next(error);
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
  // Express error handlers must be installed after the routes they handle.
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number(error.status);
    if (Number.isInteger(status) && status >= 400 && status < 500) {
      return res.status(status).json({ error: 'Invalid request' });
    }
    console.error('API error:', error.code || error.name);
    res.status(500).json({ error: '数据库查询失败' });
  });

  return app;
}

if (require.main === module) {
  dotenv.config({ path: path.join(__dirname, '.env') });
  const pool = createPool();
  const port = Number(process.env.PORT || 5000);
  const server = createApp(pool).listen(port, () => {
    console.log('Server running at http://localhost:' + port);
  });

  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    server.close(async () => {
      try { await pool.end(); }
      catch (error) {
        console.error('Database shutdown failed:', error.code || error.name);
        process.exitCode = 1;
      }
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

module.exports = { createApp, createPool };
