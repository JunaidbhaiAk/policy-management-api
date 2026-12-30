import { Schema, model } from "mongoose";

export interface ICarrier {
  companyName: string;
}

const carrierSchema = new Schema<ICarrier>({
  companyName: { type: String, required: true, unique: true },
});

export const Carrier = model("Carrier", carrierSchema);
