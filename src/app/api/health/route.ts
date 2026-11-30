import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query<{
      now: string;
      database: string;
      version: string;
    }>("SELECT NOW()::text AS now, current_database() AS database, version() AS version");

    const row = result.rows[0];
    return NextResponse.json({
      status: "ok",
      postgres: {
        connected: true,
        database: row.database,
        serverTime: row.now,
        version: row.version.split(" ").slice(0, 2).join(" "),
      },
      neonBranch: process.env.NEON_BRANCH ?? null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error";
    return NextResponse.json(
      {
        status: "error",
        postgres: { connected: false },
        error: message,
      },
      { status: 500 }
    );
  }
}
