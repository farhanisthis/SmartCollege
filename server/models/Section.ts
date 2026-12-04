import { Schema, model } from "mongoose";

export const Section = model("Section", new Schema({
  code: { type: String, required: true, unique: true },
  name: { type: String, required: true },
}, { timestamps: true }));
