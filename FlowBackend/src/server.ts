import "dotenv/config";
import app from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

let server;

try {
  // Connect to MongoDB before starting the server
  await connectDatabase();

  server = app.listen(env.PORT || 3000, () => {
    console.log(` Server running on http://localhost:${env.PORT || 3000} (eSewa: ${env.ESEWA_ENVIRONMENT})`);
  });
} catch (error) {
  console.error(" Failed to start server:", error);
  process.exit(1);
}

// Graceful shutdown (Ctrl + C)
process.on("SIGINT", async () => {
  console.log(" SIGINT received. Shutting down...");

  await disconnectDatabase();

  server.close(() => {
    console.log(" HTTP Server Closed");
    process.exit(0);
  });
});

// Graceful shutdown (Production)
process.on("SIGTERM", async () => {
  console.log(" SIGTERM received. Shutting down...");

  await disconnectDatabase();

  server.close(() => {
    console.log("HTTP Server Closed");
    process.exit(0);
  });
});