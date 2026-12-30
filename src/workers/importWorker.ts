import { readFileSync } from "node:fs";
import { parentPort, workerData } from "node:worker_threads";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import mongoose, { Types } from "mongoose";
import * as XLSX from "xlsx";
import { connectDb } from "../db";
import { Account, IAccount } from "../models/Account";
import { Agent } from "../models/Agent";
import { Carrier } from "../models/Carrier";
import { Category } from "../models/Category";
import { IPolicy, Policy } from "../models/Policy";
import { User } from "../models/User";
import { Cell, ImportResult, SheetRow, SkippedRow } from "../types";

dayjs.extend(customParseFormat);

const requiredColumns: (keyof SheetRow)[] = [
  "agent",
  "firstname",
  "email",
  "account_name",
  "category_name",
  "company_name",
  "policy_number",
  "policy_start_date",
  "policy_end_date",
  "dob",
];

const agentIds = new Map<string, Types.ObjectId>();
const categoryIds = new Map<string, Types.ObjectId>();
const carrierIds = new Map<string, Types.ObjectId>();

function readRows(filePath: string) {
  // raw keeps CSV cells as text, so zip codes and dates are not changed.
  // XLSX.readFile breaks the first column name of a CSV saved by Excel as UTF-8.
  const workbook = XLSX.read(readFileSync(filePath), { raw: true, codepage: 65001 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<SheetRow>(sheet);
}

function toText(cell: Cell) {
  return String(cell ?? "").trim();
}

function toDate(cell: Cell) {
  // Excel stores a date as a day count, where day 25569 is 1 January 1970.
  if (typeof cell === "number") {
    return new Date(Math.floor(cell - 25569) * 24 * 60 * 60 * 1000);
  }
  // JavaScript reads a date without a time as UTC, so the day does not move.
  return new Date(toText(cell));
}

function isValidDate(cell: Cell) {
  // Excel dates end at day 2958465, which is 31 December 9999.
  if (typeof cell === "number") return cell > 0 && cell < 2958466;
  return dayjs(toText(cell), "YYYY-MM-DD", true).isValid();
}

function findProblem(row: SheetRow) {
  const missing = requiredColumns.find((column) => !toText(row[column]));
  if (missing) return `${missing.replaceAll("_", " ")} is missing`;

  if (!isValidDate(row.policy_start_date)) return "policy start date is not valid";
  if (!isValidDate(row.policy_end_date)) return "policy end date is not valid";
  if (!isValidDate(row.dob)) return "dob is not valid";
  return null;
}

async function saveAgent(name: string) {
  if (agentIds.has(name)) return;

  const agent = await Agent.findOneAndUpdate(
    { name },
    { name },
    { upsert: true, returnDocument: "after" },
  );
  agentIds.set(name, agent._id);
}

async function getCategoryId(categoryName: string) {
  const savedId = categoryIds.get(categoryName);
  if (savedId) return savedId;

  const category = await Category.findOneAndUpdate(
    { categoryName },
    { categoryName },
    { upsert: true, returnDocument: "after" },
  );
  categoryIds.set(categoryName, category._id);
  return category._id;
}

async function getCarrierId(companyName: string) {
  const savedId = carrierIds.get(companyName);
  if (savedId) return savedId;

  const carrier = await Carrier.findOneAndUpdate(
    { companyName },
    { companyName },
    { upsert: true, returnDocument: "after" },
  );
  carrierIds.set(companyName, carrier._id);
  return carrier._id;
}

function userKey(email: string, firstName: string) {
  return JSON.stringify([email, firstName]);
}

async function saveUsers(rows: SheetRow[]) {
  await User.bulkWrite(
    rows.map((row) => ({
      updateOne: {
        filter: { email: toText(row.email), firstName: toText(row.firstname) },
        update: {
          $set: {
            dob: toDate(row.dob),
            address: toText(row.address),
            phone: toText(row.phone),
            state: toText(row.state),
            zip: toText(row.zip),
            gender: toText(row.gender),
            userType: toText(row.userType),
          },
        },
        upsert: true,
      },
    })),
  );

  // bulkWrite does not return the ids of users that already existed.
  const emails = rows.map((row) => toText(row.email));
  const users = await User.find({ email: { $in: emails } }, "email firstName").lean();
  return new Map(users.map((user) => [userKey(user.email, user.firstName), user._id]));
}

async function saveRows(rows: SheetRow[]) {
  const userIds = await saveUsers(rows);
  const accounts: IAccount[] = [];
  const policies: IPolicy[] = [];

  for (const row of rows) {
    const userId = userIds.get(userKey(toText(row.email), toText(row.firstname)));
    if (!userId) throw new Error(`User for row ${row.__rowNum__ + 1} was not saved`);

    await saveAgent(toText(row.agent));
    accounts.push({ accountName: toText(row.account_name), userId });
    policies.push({
      policyNumber: toText(row.policy_number),
      startDate: toDate(row.policy_start_date),
      endDate: toDate(row.policy_end_date),
      categoryId: await getCategoryId(toText(row.category_name)),
      companyId: await getCarrierId(toText(row.company_name)),
      userId,
    });
  }

  await Account.bulkWrite(
    accounts.map((account) => ({
      updateOne: { filter: account, update: { $set: account }, upsert: true },
    })),
  );
  await Policy.bulkWrite(
    policies.map((policy) => ({
      updateOne: {
        filter: { policyNumber: policy.policyNumber },
        update: { $set: policy },
        upsert: true,
      },
    })),
  );
}

async function importFile(filePath: string): Promise<ImportResult> {
  const rows = readRows(filePath);
  const validRows: SheetRow[] = [];
  const skipped: SkippedRow[] = [];

  for (const row of rows) {
    const reason = findProblem(row);
    if (reason) skipped.push({ row: row.__rowNum__ + 1, reason });
    else validRows.push(row);
  }

  // A database error is not a bad row, so it stops the whole import.
  if (validRows.length > 0) await saveRows(validRows);

  return { totalRows: rows.length, imported: validRows.length, skipped };
}

async function run() {
  await connectDb();
  const result = await importFile(workerData.filePath);
  await mongoose.disconnect();
  parentPort?.postMessage(result);
}

// If this fails, the thread stops and the route receives an "error" event.
run();
