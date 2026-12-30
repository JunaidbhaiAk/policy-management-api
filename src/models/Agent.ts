import { Schema, model } from "mongoose";

export interface IAgent {
  name: string;
}

const agentSchema = new Schema<IAgent>({
  name: { type: String, required: true, unique: true },
});

export const Agent = model("Agent", agentSchema);
