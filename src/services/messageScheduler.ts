import { Message } from "../models/Message";
import { ScheduledMessage } from "../models/ScheduledMessage";

let isRunning = false;

async function saveDueMessages() {
  if (isRunning) return;
  isRunning = true;

  try {
    const dueMessages = await ScheduledMessage.find({
      status: "pending",
      runAt: { $lte: new Date() },
    });

    for (const due of dueMessages) {
      // If the app stops before the status changes, the upsert prevents a second copy.
      await Message.updateOne(
        { scheduleId: due._id },
        { $set: { message: due.message, scheduledFor: due.runAt } },
        { upsert: true },
      );
      await ScheduledMessage.updateOne({ _id: due._id }, { status: "done" });
      console.log(`Scheduled message saved: ${due.message}`);
    }
  } catch (error) {
    console.error("Could not save the due messages:", error);
  } finally {
    isRunning = false;
  }
}

// The messages are read from MongoDB, so a restart does not lose them.
export function startMessageScheduler() {
  setInterval(saveDueMessages, 1000);
}
