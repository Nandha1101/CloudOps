import cors from "cors";
import express from "express";
import env from "./config/env.js";
import healthRoutes from "./routes/health.routes.js";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";

const app = express();

app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json());

app.use("/api", healthRoutes);

app.use("/api", notFound);
app.use(errorHandler);

export default app;
