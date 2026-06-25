/** @type {import('next').NextConfig} */
const path = require("path");

const nextConfig = {
  reactStrictMode: false,
  // Keep native node modules (better-sqlite3, @napi-rs/canvas) out of the
  // webpack bundle — they load their own platform .node binaries at runtime.
  serverExternalPackages: ["better-sqlite3", "@napi-rs/canvas"],
  // Silence the multi-lockfile workspace-root inference warning.
  outputFileTracingRoot: path.join(__dirname),
};

module.exports = nextConfig;
