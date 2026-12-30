import express, { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { MulterError } from "multer";
import { connectDb } from "./db";
import { messagesRouter } from "./routes/messages";
import { policiesRouter } from "./routes/policies";
import { uploadRouter } from "./routes/upload";
import { startMessageScheduler } from "./services/messageScheduler";

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/upload", uploadRouter);
app.use("/api/policies", policiesRouter);
app.use("/api/messages", messagesRouter);

if (process.env.NODE_ENV === "development") {
  app.get("/debug/cpu", (_req, res) => {
    res.on("finish", () => {
      const stopAt = Date.now() + 30_000;
      while (Date.now() < stopAt);
    });
    res.json({ message: "CPU will be busy for 30 seconds" });
  });
}

// Express needs all four parameters here to know this is the error handler.
app.use(
  (error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = error instanceof MulterError ? 400 : (error.status ?? 500);
    if (status >= 500) {
      console.error(error);
      res.status(status).json({ message: "Something went wrong" });
      return;
    }
    res.status(status).json({ message: error.message });
  },
);

async function start() {
  await connectDb();
  console.log("MongoDB connected");
  startMessageScheduler();

  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, (error) => {
    if (error) throw error;
    console.log(`API listening on port ${port}`);
  });

  function shutdown() {
    // Without this, a client that keeps its connection open could block close().
    server.prependListener("request", (_req, res) => res.setHeader("Connection", "close"));
    // close() waits for requests that are still running.
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  }

  process.on("message", (message) => {
    if (message === "shutdown") shutdown();
  });
  // The parent is gone, so nothing is left to manage this process.
  process.on("disconnect", shutdown);
}

// Ctrl+C reaches both processes. The parent decides when this one stops.
process.on("SIGINT", () => {});

start();
