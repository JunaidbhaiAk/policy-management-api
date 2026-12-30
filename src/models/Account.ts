import { Schema, Types, model } from "mongoose";

export interface IAccount {
  accountName: string;
  userId: Types.ObjectId;
}

const accountSchema = new Schema<IAccount>({
  accountName: { type: String, required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
});

accountSchema.index({ accountName: 1, userId: 1 }, { unique: true });

export const Account = model("Account", accountSchema);
