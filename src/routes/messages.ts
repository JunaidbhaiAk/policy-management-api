import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { Router } from "express";
import { ScheduledMessage } from "../models/ScheduledMessage";

dayjs.extend(customParseFormat);

export const messagesRouter = Router();

messagesRouter.post("/", async (req, res) => {
  const { message, day, time } = req.body ?? {};
  if (typeof message !== "string" || typeof day !== "string" || typeof time !== "string") {
    res.status(400).json({ message: "message, day and time are required and must be text" });
    return;
  }
  if (!message.trim()) {
    res.status(400).json({ message: "message cannot be empty" });
    return;
  }
  if (!dayjs(`${day} ${time}`, "YYYY-MM-DD HH:mm", true).isValid()) {
    res.status(400).json({ message: "day must be YYYY-MM-DD and time must be HH:mm" });
    return;
  }

  const runAt = new Date(`${day}T${time}:00+05:30`);
  if (runAt.getTime() <= Date.now()) {
    res.status(400).json({ message: "day and time must be in the future (Indian time)" });
    return;
  }

  const scheduled = await ScheduledMessage.create({ message, runAt });
  res.status(201).json({ id: scheduled._id, runAt: scheduled.runAt });
});
