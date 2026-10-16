import { bootstrap } from "./server.js";

bootstrap().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
