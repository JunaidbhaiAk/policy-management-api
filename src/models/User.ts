import { Schema, model } from "mongoose";

export interface IUser {
  firstName: string;
  dob: Date;
  address: string;
  phone: string;
  state: string;
  zip: string;
  email: string;
  gender: string;
  userType: string;
}

const userSchema = new Schema<IUser>({
  firstName: { type: String, required: true },
  dob: Date,
  address: String,
  phone: String,
  state: String,
  zip: String,
  email: { type: String, required: true },
  gender: String,
  userType: String,
});

// Different people in the sheet share an email, so email alone is not unique.
userSchema.index({ email: 1, firstName: 1 }, { unique: true });

export const User = model("User", userSchema);
