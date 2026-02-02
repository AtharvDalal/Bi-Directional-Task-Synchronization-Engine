import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";

const isLocalDb = process.env.DATABASE_URL?.includes("localhost");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocalDb
    ? false
    : {
        rejectUnauthorized: false, 
      },
});

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({ adapter });
