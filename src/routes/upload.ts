import { unlink } from "node:fs/promises";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { Router } from "express";
import multer from "multer";
import { ImportResult } from "../types";

const workerPath = path.join(__dirname, "../workers/importWorker.js");

const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, extension === ".xlsx" || extension === ".csv");
  },
});

function runImport(filePath: string) {
  return new Promise<ImportResult>((resolve, reject) => {
    const worker = new Worker(workerPath, { workerData: { filePath } });
    worker.on("message", resolve);
    worker.on("error", reject);
    // This has no effect if the result has already arrived.
    worker.on("exit", (code) => {
      reject(new Error(`Import worker stopped early with code ${code}`));
    });
  });
}

export const uploadRouter = Router();

uploadRouter.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ message: "Send a .xlsx or .csv file in the 'file' field" });
    return;
  }

  try {
    const result = await runImport(req.file.path);
    if (result.totalRows === 0) {
      res.status(400).json({ message: "The file has no data rows" });
      return;
    }
    res.json({ message: "Import completed", ...result });
  } finally {
    await unlink(req.file.path);
  }
});
