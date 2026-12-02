import { createApplication } from "./app.js";

const host = process.env.MEMORY_BOY_HOST || "127.0.0.1";
const port = Number(process.env.MEMORY_BOY_PORT || 8000);
const { server, database } = createApplication();

server.listen(port, host, () => {
  console.log(`Memory Boy: http://${host}:${port}`);
  console.log("All AI requests stay on the configured local Ollama instance.");
});

function shutdown() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

export { server };
