const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'exercise-tracker.db');
const db = new Database(dbPath);

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      description TEXT NOT NULL,
      duration INTEGER NOT NULL,
      date TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_exercises_user_id ON exercises(user_id);
    CREATE INDEX IF NOT EXISTS idx_exercises_date ON exercises(date);
  `);
}

initDatabase();

function createUser(username) {
  const stmt = db.prepare('INSERT INTO users (username) VALUES (?)');
  const result = stmt.run(username);
  return { id: result.lastInsertRowid, username };
}

function findAllUsers() {
  const stmt = db.prepare('SELECT id, username FROM users ORDER BY id');
  return stmt.all();
}

function findUserById(id) {
  const stmt = db.prepare('SELECT id, username FROM users WHERE id = ?');
  return stmt.get(id);
}

function createExercise(userId, description, duration, date) {
  const stmt = db.prepare(
    'INSERT INTO exercises (user_id, description, duration, date) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(userId, description, duration, date);
  return result.lastInsertRowid;
}

function findExercisesByUserId(userId, options = {}) {
  const { from, to, limit } = options;
  let sql = 'SELECT id, description, duration, date FROM exercises WHERE user_id = ?';
  const params = [userId];

  if (from) {
    sql += ' AND date >= ?';
    params.push(from);
  }
  if (to) {
    sql += ' AND date <= ?';
    params.push(to);
  }
  sql += ' ORDER BY date ASC';
  if (limit != null && limit > 0) {
    sql += ' LIMIT ?';
    params.push(limit);
  }

  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

function countExercisesByUserId(userId, options = {}) {
  const { from, to } = options;
  let sql = 'SELECT COUNT(*) AS count FROM exercises WHERE user_id = ?';
  const params = [userId];

  if (from) {
    sql += ' AND date >= ?';
    params.push(from);
  }
  if (to) {
    sql += ' AND date <= ?';
    params.push(to);
  }

  const stmt = db.prepare(sql);
  return stmt.get(...params).count;
}

module.exports = {
  db,
  createUser,
  findAllUsers,
  findUserById,
  createExercise,
  findExercisesByUserId,
  countExercisesByUserId,
};
