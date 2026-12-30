import { Schema, model } from "mongoose";

export interface ICategory {
  categoryName: string;
}

const categorySchema = new Schema<ICategory>({
  categoryName: { type: String, required: true, unique: true },
});

export const Category = model("Category", categorySchema);
