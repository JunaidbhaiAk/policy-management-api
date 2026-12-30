import express from "express";
import { connectDb } from "./db";

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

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
