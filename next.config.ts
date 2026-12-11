import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Нативний драйвер SQLite не бандлиться.
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
