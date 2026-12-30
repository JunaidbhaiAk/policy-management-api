import { Router } from "express";
import { Policy } from "../models/Policy";
import { User } from "../models/User";

export const policiesRouter = Router();

policiesRouter.get("/search", async (req, res) => {
  const { username } = req.query;
  if (typeof username !== "string" || !username.trim()) {
    res.status(400).json({ message: "username is required" });
    return;
  }

  // Escape special characters, so that "." means a dot and not "any character".
  const escapedName = username.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const users = await User.find({ firstName: { $regex: escapedName, $options: "i" } });
  if (users.length === 0) {
    res.status(404).json({ message: "No user found" });
    return;
  }

  const policies = await Policy.find({ userId: { $in: users.map((user) => user._id) } })
    .select("-__v")
    .populate("userId", "-__v")
    .populate("categoryId", "categoryName")
    .populate("companyId", "companyName");

  res.json({ count: policies.length, policies });
});
