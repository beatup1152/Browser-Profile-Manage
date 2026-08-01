import { openDb, runMigrations } from "./db";
import { hashPassword, createOperator } from "./auth";

async function main() {
  const [, , name, email, password] = process.argv;
  if (!name || !email || !password) {
    console.error("Usage: npm run create-operator -- <name> <email> <password>");
    process.exit(1);
  }

  const db = openDb();
  runMigrations(db);
  const passwordHash = await hashPassword(password);
  const id = createOperator(db, name, email, passwordHash);
  console.log(`Created operator ${id} (${email}).`);
  db.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
