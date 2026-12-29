const db = require('../db.cjs');
// mysql2 gives [rows, metadata]. We need only the first item.
async function query(sql, params = []) {
  const [rows] = await db.execute(sql, params);
  return rows;
}
function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}
function text(value, label, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(label + ' is required (maximum ' + max + ' characters).');
  return value.trim();
}
function email(value) {
  const result = text(value, 'Email', 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail('Enter a valid email.');
  return result;
}
function id(value) {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result <= 0) fail('Invalid ID.');
  return result;
}
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) fail('Enter a valid date.');
  return value;
}
function time(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) fail('Enter a valid time.');
  return value.length === 5 ? value + ':00' : value;
}
async function transaction(work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}
module.exports = { query, fail, text, email, id, date, time, transaction };
