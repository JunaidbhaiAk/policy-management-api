import { Schema, model } from "mongoose";

export interface IScheduledMessage {
  message: string;
  runAt: Date;
  status: "pending" | "done";
}

const scheduledMessageSchema = new Schema<IScheduledMessage>({
  message: { type: String, required: true },
  runAt: { type: Date, required: true },
  status: { type: String, enum: ["pending", "done"], default: "pending" },
});

scheduledMessageSchema.index({ status: 1, runAt: 1 });

export const ScheduledMessage = model("ScheduledMessage", scheduledMessageSchema);
