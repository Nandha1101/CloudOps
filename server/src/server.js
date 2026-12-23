import app from "./app.js";
import connectDatabase from "./config/database.js";
import env from "./config/env.js";

async function startServer() {
  try {
    await connectDatabase();
    app.listen(env.PORT, () => {
      console.log(`CloudOps API listening on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to MongoDB; API server was not started.");
    console.error(error.message);
    process.exitCode = 1;
  }
}

startServer();
