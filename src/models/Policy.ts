import { Schema, Types, model } from "mongoose";

export interface IPolicy {
  policyNumber: string;
  startDate: Date;
  endDate: Date;
  categoryId: Types.ObjectId;
  companyId: Types.ObjectId;
  userId: Types.ObjectId;
}

const policySchema = new Schema<IPolicy>({
  policyNumber: { type: String, required: true, unique: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
  companyId: { type: Schema.Types.ObjectId, ref: "Carrier", required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
});

export const Policy = model("Policy", policySchema);
