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

policiesRouter.get("/aggregate", async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const requestedLimit = Number(req.query.limit ?? 20);
  if (![page, requestedLimit].every((value) => Number.isSafeInteger(value) && value > 0)) {
    res.status(400).json({ message: "page and limit must be whole numbers above 0" });
    return;
  }
  const limit = Math.min(requestedLimit, 100);

  const users = await Policy.aggregate([
    // $lookup returns an array, and $unwind turns it into a single object.
    { $lookup: { from: "categories", localField: "categoryId", foreignField: "_id", as: "category" } },
    { $unwind: "$category" },
    { $lookup: { from: "carriers", localField: "companyId", foreignField: "_id", as: "carrier" } },
    { $unwind: "$carrier" },
    { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
    { $unwind: "$user" },
    {
      $group: {
        _id: "$userId",
        totalPolicies: { $sum: 1 },
        policies: {
          $push: {
            policyNumber: "$policyNumber",
            startDate: "$startDate",
            endDate: "$endDate",
            categoryName: "$category.categoryName",
            companyName: "$carrier.companyName",
          },
        },
        firstName: { $first: "$user.firstName" },
        email: { $first: "$user.email" },
      },
    },
    // Many users have the same total, so _id keeps the page order fixed.
    { $sort: { totalPolicies: -1, _id: 1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit },
  ]);

  res.json({ page, limit, users });
});
