import { openDb, runMigrations } from "./db";

const db = openDb();
runMigrations(db);
console.log("Migrations applied.");
db.close();
