import { randomUUID } from "node:crypto";
import "dotenv/config";
import mongoose from "mongoose";
import { hash } from "bcrypt";
import { UserModel } from "../models/mongodb";

async function createAdmin() {
  const uri = process.env.MONGODB_URI;
  const username = process.env.SMARTCOLLEGE_ADMIN_USERNAME?.trim();
  const password = process.env.SMARTCOLLEGE_ADMIN_PASSWORD;
  const name = process.env.SMARTCOLLEGE_ADMIN_NAME?.trim() || "Administrator";
  if (!uri || !username || !/^[a-zA-Z0-9._-]{3,40}$/.test(username) ||
      !password || password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error("Set MONGODB_URI, SMARTCOLLEGE_ADMIN_USERNAME (3–40 characters) and SMARTCOLLEGE_ADMIN_PASSWORD (12 characters minimum, 72 bytes maximum).");
  }

  await mongoose.connect(uri);
  try {
    if (await UserModel.exists({ username })) throw new Error("That username is already in use.");
    await UserModel.create({ _id: randomUUID(), username, name, class: "Administration", role: "admin", password: await hash(password, 12) });
    console.log(`Administrator created for ${username}.`);
  } finally {
    await mongoose.disconnect();
  }
}

void createAdmin().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
