// server.js
// API REST CRUD para "Enfermeras" con Express + (opcional) CORS + SQLite
// Servimos también el frontend (index.html, script.js, styles.css) en la misma origin.

// ---------- Dependencias ----------
const express = require('express');
const cors = require('cors'); // opcional si sirves frontend+API en la misma origin
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// ---------- App / Config ----------
const app = express();
const PORT = process.env.PORT || 8080;

// Si en algún momento deseas persistencia real en Railway (con Volume),
// podrás apuntar aquí: DB_PATH=/data/enfermeria.db
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'enfermeria.db');

// ---------- Middleware ----------
/**
 * Si frontend y API están en la misma origin, CORS no es necesario.
 * Puedes comentar la siguiente línea si lo deseas.
 */
app.use(cors());
app.use(express.json());

// Servir estáticos desde la raíz del repo (index.html, script.js, styles.css)
app.use(express.static(path.join(__dirname)));

// ---------- Catálogos / enums del dominio ----------
const NIVELES = new Set(['Licenciatura', 'Especialidad', 'Maestría', 'Doctorado']);
const RELACIONES = new Set([
  'Auxiliar de Enfermería',
  'Enfermera General',
  'Enfermera Especialista',
  'Enfermera Jefe de Servicios'
]);
const AREAS = new Set(['Adultos', 'Pediatrías', 'Quirófanos', 'Ginecología', 'Otros']);

// ---------- Base de datos ----------
const db = new sqlite3.Database(DB_PATH);

function initDbAndStart() {
  db.serialize(() => {
    // Robustez en cloud / contenedor:
    db.run('PRAGMA journal_mode = WAL;');
    db.run('PRAGMA busy_timeout = 2000;');

    db.run(
      `
      CREATE TABLE IF NOT EXISTS enfermeras (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        nivel_profesional TEXT NOT NULL,
        relacion_laboral TEXT NOT NULL,
        area TEXT NOT NULL,
        cedula TEXT,                 -- opcional (puedes marcarla UNIQUE si lo requieres)
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
      `,
      (err) => {
        if (err) {
          console.error('❌ Error creando tabla:', err.message);
          process.exit(1);
        }

        // Semilla segura: arrancar el servidor SOLO después de insertar (si aplica)
        db.get('SELECT COUNT(*) AS c FROM enfermeras', (err2, row) => {
          if (err2) {
            console.error('❌ Error contando registros:', err2.message);
            return startServer(); // arrancamos de todos modos
          }

          const count = row?.c ?? 0;
          if (count === 0) {
            const stmt = db.prepare(
              `
              INSERT INTO enfermeras (nombre, nivel_profesional, relacion_laboral, area, cedula)
              VALUES (?, ?, ?, ?, ?)
              `
            );

            [
              ['Ana Pérez', 'Licenciatura', 'Enfermera General', 'Adultos', '111111'],
              ['Lucero Gómez', 'Especialidad', 'Enfermera Especialista', 'Quirófanos', '222222'],
              ['Erika Ramos', 'Maestría', 'Enfermera Jefe de Servicios', 'Ginecología', '333333'],
              ['Julio Ledesma', 'Licenciatura', 'Auxiliar de Enfermería', 'Pediatrías', '444444']
            ].forEach((r) => stmt.run(r));

            stmt.finalize((err3) => {
              if (err3) {
                console.error('⚠️ Semilla insertada con advertencias:', err3.message);
              } else {
                console.log('✳️ Semilla insertada en "enfermeras".');
              }
              startServer();
            });
          } else {
            console.log(`ℹ️ Tabla "enfermeras" ya tenía ${count} filas. Sin semilla.`);
            startServer();
          }
        });
      }
    );
  });
}

// ---------- Utilidades de validación ----------
function validatePayload(
  { nombre, nivel_profesional, relacion_laboral, area },
  { partial = false } = {}
) {
  const errors = [];

  // En PUT/POST (partial=false) pedimos todo; en PATCH (partial=true) solo validamos lo presente
  if (!partial || nombre !== undefined) {
    if (!nombre || typeof nombre !== 'string' || nombre.trim().length < 3) {
      errors.push('nombre es requerido (mín. 3 caracteres)');
    }
  }
  if (!partial || nivel_profesional !== undefined) {
    if (!NIVELES.has(nivel_profesional)) {
      errors.push(`nivel_profesional inválido. Usa: ${[...NIVELES].join(', ')}`);
    }
  }
  if (!partial || relacion_laboral !== undefined) {
    if (!RELACIONES.has(relacion_laboral)) {
      errors.push(`relacion_laboral inválida. Usa: ${[...RELACIONES].join(', ')}`);
    }
  }
  if (!partial || area !== undefined) {
    if (!AREAS.has(area)) {
      errors.push(`area inválida. Usa: ${[...AREAS].join(', ')}`);
    }
  }

  return errors;
}

// ---------- Rutas CRUD ----------

// READ (colección) con filtros opcionales
app.get('/enfermeras', (req, res) => {
  const { nivel, relacion, area, q } = req.query;

  const where = [];
  const params = [];

  if (nivel) {
    where.push('nivel_profesional = ?');
    params.push(nivel);
  }
  if (relacion) {
    where.push('relacion_laboral = ?');
    params.push(relacion);
  }
  if (area) {
    where.push('area = ?');
    params.push(area);
  }

  // Búsqueda por texto libre en nombre o cédula
  if (q) {
    where.push('(nombre LIKE ? OR cedula LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }

  const sql = `
    SELECT id, nombre, nivel_profesional, relacion_laboral, area, cedula, created_at, updated_at
    FROM enfermeras
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY id ASC
  `;

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error consultando BD', detail: err.message });
    res.json(rows);
  });
});

// READ (item)
app.get('/enfermeras/:id', (req, res) => {
  const id = Number(req.params.id);
  db.get(
    `
    SELECT id, nombre, nivel_profesional, relacion_laboral, area, cedula, created_at, updated_at
    FROM enfermeras
    WHERE id = ?
    `,
    [id],
    (err, row) => {
      if (err) return res.status(500).json({ error: 'Error consultando BD', detail: err.message });
      if (!row) return res.status(404).json({ error: 'No encontrada' });
      res.json(row);
    }
  );
});

// CREATE
app.post('/enfermeras', (req, res) => {
  const payload = req.body;
  const errors = validatePayload(payload, { partial: false });
  if (errors.length) return res.status(400).json({ errors });

  const { nombre, nivel_profesional, relacion_laboral, area, cedula } = payload;
  const sql = `
    INSERT INTO enfermeras (nombre, nivel_profesional, relacion_laboral, area, cedula)
    VALUES (?, ?, ?, ?, ?)
  `;
  db.run(sql, [nombre, nivel_profesional, relacion_laboral, area, cedula || null], function (err) {
    if (err) return res.status(500).json({ error: 'Error insertando', detail: err.message });
    db.get(
      `
      SELECT id, nombre, nivel_profesional, relacion_laboral, area, cedula, created_at, updated_at
      FROM enfermeras
      WHERE id = ?
      `,
      [this.lastID],
      (err2, row) => {
        if (err2) return res.status(500).json({ error: 'Insertado pero no se pudo leer', detail: err2.message });
        res.status(201).json(row);
      }
    );
  });
});

// UPDATE total (PUT)
app.put('/enfermeras/:id', (req, res) => {
  const id = Number(req.params.id);
  const payload = req.body;

  const errors = validatePayload(payload, { partial: false });
  if (errors.length) return res.status(400).json({ errors });

  const { nombre, nivel_profesional, relacion_laboral, area, cedula } = payload;
  const sql = `
    UPDATE enfermeras
    SET nombre = ?, nivel_profesional = ?, relacion_laboral = ?, area = ?, cedula = ?, updated_at = datetime('now')
    WHERE id = ?
  `;
  db.run(sql, [nombre, nivel_profesional, relacion_laboral, area, cedula || null, id], function (err) {
    if (err) return res.status(500).json({ error: 'Error actualizando', detail: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'No encontrada' });

    db.get(
      `
      SELECT id, nombre, nivel_profesional, relacion_laboral, area, cedula, created_at, updated_at
      FROM enfermeras
      WHERE id = ?
      `,
      [id],
      (err2, row) => {
        if (err2) return res.status(500).json({ error: 'Actualizada pero no se pudo leer', detail: err2.message });
        res.json(row);
      }
    );
  });
});

// UPDATE parcial (PATCH)
app.patch('/enfermeras/:id', (req, res) => {
  const id = Number(req.params.id);
  const payload = req.body;

  // Validar solo campos presentes
  const errors = validatePayload(payload, { partial: true });
  if (errors.length) return res.status(400).json({ errors });

  const allowed = ['nombre', 'nivel_profesional', 'relacion_laboral', 'area', 'cedula'];
  const sets = [];
  const params = [];

  for (const k of allowed) {
    if (payload[k] !== undefined) {
      sets.push(`${k} = ?`);
      params.push(payload[k]);
    }
  }

  if (sets.length === 0) {
    return res.status(400).json({ error: 'No se enviaron campos para actualizar' });
  }

  const sql = `
    UPDATE enfermeras
    SET ${sets.join(', ')}, updated_at = datetime('now')
    WHERE id = ?
  `;
  params.push(id);

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: 'Error actualizando (PATCH)', detail: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'No encontrada' });

    db.get(
      `
      SELECT id, nombre, nivel_profesional, relacion_laboral, area, cedula, created_at, updated_at
      FROM enfermeras
      WHERE id = ?
      `,
      [id],
      (err2, row) => {
        if (err2) return res.status(500).json({ error: 'Actualizada pero no se pudo leer', detail: err2.message });
        res.json(row);
      }
    );
  });
});

// DELETE
app.delete('/enfermeras/:id', (req, res) => {
  const id = Number(req.params.id);
  db.run('DELETE FROM enfermeras WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: 'Error eliminando', detail: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'No encontrada' });
    res.status(204).send(); // Sin contenido
  });
});

// ---------- Health & raíz ----------

// Health check (útil para probes)
app.get('/health', (_req, res) => res.json({ ok: true }));

// Raíz: servir la SPA
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ---------- Start / Shutdown ----------
function startServer() {
  app.listen(PORT, () => {
    console.log(`🚀 Servidor escuchando en http://localhost:${PORT}`);
    console.log(`🗄️  DB_PATH: ${DB_PATH}`);
  });
}

function shutdown() {
  console.log('⏹️  Cerrando DB...');
  db.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Inicializar DB (migración + semilla) y arrancar servidor
initDbAndStart();
