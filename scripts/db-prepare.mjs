import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const schemaPath = path.join(rootDir, "prisma", "schema.prisma");
const envPath = path.join(rootDir, ".env");

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf8");
    const match = content.match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/m);
    if (match) {
      return match[1].trim();
    }
  }
  return "";
}

const forced = process.argv[2];
const dbUrl = readDatabaseUrl();
const targetProvider =
  forced === "sqlite" || forced === "postgresql"
    ? forced
    : dbUrl.startsWith("file:")
      ? "sqlite"
      : "postgresql";

const schema = fs.readFileSync(schemaPath, "utf8");
const updated = schema.replace(
  /provider\s*=\s*"(postgresql|sqlite)"/,
  `provider = "${targetProvider}"`
);

if (updated !== schema) {
  fs.writeFileSync(schemaPath, updated, "utf8");
  console.log(`[db-prepare] Configured Prisma datasource provider -> ${targetProvider}`);
} else {
  console.log(`[db-prepare] Prisma datasource provider already -> ${targetProvider}`);
}
