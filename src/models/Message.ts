import { Schema, Types, model } from "mongoose";

export interface IMessage {
  message: string;
  scheduledFor: Date;
  scheduleId: Types.ObjectId;
}

const messageSchema = new Schema<IMessage>({
  message: { type: String, required: true },
  scheduledFor: { type: Date, required: true },
  scheduleId: {
    type: Schema.Types.ObjectId,
    ref: "ScheduledMessage",
    required: true,
    unique: true,
  },
});

export const Message = model("Message", messageSchema);
