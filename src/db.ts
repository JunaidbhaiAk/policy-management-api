import mongoose from "mongoose";
import { Account } from "./models/Account";
import { Agent } from "./models/Agent";
import { Carrier } from "./models/Carrier";
import { Category } from "./models/Category";
import { Message } from "./models/Message";
import { Policy } from "./models/Policy";
import { ScheduledMessage } from "./models/ScheduledMessage";
import { User } from "./models/User";

export async function connectDb() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI is missing");

  await mongoose.connect(uri);

  // The unique indexes must exist before any import, or duplicates could get in.
  await Promise.all([
    Agent.init(),
    User.init(),
    Account.init(),
    Category.init(),
    Carrier.init(),
    Policy.init(),
    ScheduledMessage.init(),
    Message.init(),
  ]);
}
