import "dotenv/config";
import dotenv from "dotenv";
import crypto from "crypto";
import { neon } from "@neondatabase/serverless";

dotenv.config({ path: ".env.local" });

const dbUrl = process.env.DATABASE_URL;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD?.trim();

if (!dbUrl) {
  console.error("Missing DATABASE_URL in .env.local");
  process.exit(1);
}
if (!email || !password) {
  console.error("Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env.local");
  process.exit(1);
}

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

const sql = neon(dbUrl);
const passwordHash = hashPassword(password);

await sql`
  INSERT INTO admin_users (email, password_hash, role)
  VALUES (${email}, ${passwordHash}, 'admin')
  ON CONFLICT (email)
  DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin'
`;

console.log(`Admin user seeded with role "admin" for ${email}`);
