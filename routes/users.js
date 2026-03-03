const express = require('express');
const router = express.Router();
const {
  createUser,
  findAllUsers,
  findUserById,
  createExercise,
  findExercisesByUserId,
  countExercisesByUserId,
} = require('../database');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function toUserResponse(row) {
  return { username: row.username, _id: row.id };
}

function toExerciseLogItem(row) {
  const d = new Date(row.date + 'T12:00:00');
  return {
    description: row.description,
    duration: row.duration,
    date: d.toDateString(),
  };
}

router.post('/', (req, res, next) => {
  try {
    const username = req.body.username;
    if (username === undefined || username === null) {
      return res.status(400).json({ error: 'username is required' });
    }
    const trimmed = String(username).trim();
    if (trimmed === '') {
      return res.status(400).json({ error: 'username cannot be empty' });
    }
    const user = createUser(trimmed);
    return res.status(201).json(toUserResponse(user));
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(400).json({ error: 'username already taken' });
    }
    next(err);
  }
});

router.get('/', (req, res, next) => {
  try {
    const rows = findAllUsers();
    return res.json(rows.map(toUserResponse));
  } catch (err) {
    next(err);
  }
});

router.post('/:_id/exercises', (req, res, next) => {
  try {
    const userId = parseInt(req.params._id, 10);
    if (Number.isNaN(userId) || userId < 1) {
      return res.status(400).json({ error: 'invalid user id' });
    }

    const user = findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'user not found' });
    }

    const description = req.body.description;
    if (description === undefined || description === null) {
      return res.status(400).json({ error: 'description is required' });
    }
    const descStr = String(description).trim();
    if (descStr === '') {
      return res.status(400).json({ error: 'description cannot be empty' });
    }

    const durationRaw = req.body.duration;
    if (durationRaw === undefined || durationRaw === null || durationRaw === '') {
      return res.status(400).json({ error: 'duration is required' });
    }
    const duration = parseInt(durationRaw, 10);
    if (Number.isNaN(duration) || duration < 0) {
      return res.status(400).json({ error: 'duration must be a positive integer' });
    }

    let dateStr;
    if (req.body.date === undefined || req.body.date === null || String(req.body.date).trim() === '') {
      const now = new Date();
      dateStr = now.toISOString().slice(0, 10);
    } else {
      const input = String(req.body.date).trim();
      if (!DATE_REGEX.test(input)) {
        return res.status(400).json({ error: 'date must be in YYYY-MM-DD format' });
      }
      const d = new Date(input + 'T12:00:00');
      if (Number.isNaN(d.getTime())) {
        return res.status(400).json({ error: 'invalid date' });
      }
      dateStr = input;
    }

    createExercise(userId, descStr, duration, dateStr);
    const dateForResponse = new Date(dateStr + 'T12:00:00').toDateString();

    return res.status(201).json({
      _id: user.id,
      username: user.username,
      description: descStr,
      duration,
      date: dateForResponse,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:_id/logs', (req, res, next) => {
  try {
    const userId = parseInt(req.params._id, 10);
    if (Number.isNaN(userId) || userId < 1) {
      return res.status(400).json({ error: 'invalid user id' });
    }

    const user = findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'user not found' });
    }

    const { from, to, limit } = req.query;
    const options = {};

    if (from) {
      if (!DATE_REGEX.test(String(from).trim())) {
        return res.status(400).json({ error: 'from must be in yyyy-mm-dd format' });
      }
      options.from = String(from).trim();
    }
    if (to) {
      if (!DATE_REGEX.test(String(to).trim())) {
        return res.status(400).json({ error: 'to must be in yyyy-mm-dd format' });
      }
      options.to = String(to).trim();
    }
    if (limit !== undefined && limit !== '') {
      const limitNum = parseInt(limit, 10);
      if (Number.isNaN(limitNum) || limitNum < 1) {
        return res.status(400).json({ error: 'limit must be a positive integer' });
      }
      options.limit = limitNum;
    }

    const count = countExercisesByUserId(userId, options);
    const rows = findExercisesByUserId(userId, options);
    const log = rows.map(toExerciseLogItem);

    return res.json({
      _id: user.id,
      username: user.username,
      count,
      log,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
