// Local database operator tool. Use only for your own existing accounts.
// Read credentials from environment variables, not hard-coded in the source.
const db = require('../db.cjs');
const { hashPassword } = require('../routes/auth.cjs');
async function main() {
  const role = process.env.ACCOUNT_ROLE;
  const id = Number(process.env.ACCOUNT_ID);
  const tables = { patient: ['Patient','patient_id'], admin: ['Hospital_admin','admin_id'], doctor: ['Doctor','doctor_id'] };
  if (!Object.hasOwn(tables,role) || !Number.isSafeInteger(id) || id<1) throw new Error('Set ACCOUNT_ROLE and ACCOUNT_ID.');
  const [table,column] = tables[role];
  const hash = await hashPassword(process.env.ACCOUNT_PASSWORD);
  let result;
  if (role === 'doctor') {
    if (!process.env.ACCOUNT_EMAIL) throw new Error('Set ACCOUNT_EMAIL for the existing doctor.');
    [result] = await db.execute(`UPDATE ${table} SET email=?,password_hash=? WHERE ${column}=?`, [process.env.ACCOUNT_EMAIL.trim().toLowerCase(),hash,id]);
  } else {
    [result] = await db.execute(`UPDATE ${table} SET password_hash=? WHERE ${column}=?`,[hash,id]);
  }
  if (!result.affectedRows) throw new Error('No account found.');
  console.log('Password updated. You can now log in.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.end());
