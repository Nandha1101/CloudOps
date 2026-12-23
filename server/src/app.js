import "dotenv/config";
import cors from "cors";
import express from "express";
import healthRoutes from "./routes/health.routes.js";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";

const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

app.use("/api", healthRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
