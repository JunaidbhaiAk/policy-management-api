import express, { NextFunction, Request, Response } from "express";
import { MulterError } from "multer";
import { connectDb } from "./db";
import { policiesRouter } from "./routes/policies";
import { uploadRouter } from "./routes/upload";

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/upload", uploadRouter);
app.use("/api/policies", policiesRouter);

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

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, (error) => {
    if (error) throw error;
    console.log(`API listening on port ${port}`);
  });
}

start();
