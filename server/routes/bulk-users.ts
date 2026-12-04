import { Router } from "express";
import { UserModel } from "../models/mongodb";
import { getSection, sectionRoster } from "../lib/academics";

const router = Router();

router.get(["/students", "/e1-students"], async (req, res, next) => {
  try {
    if (!req.session.userId) return res.status(401).json({ message: "Sign in to continue." });
    const user = await UserModel.findById(req.session.userId).select("class role").lean();
    if (user?.role !== "cr") return res.status(403).json({ message: "Class representative access is required." });
    const section = getSection(user.class);
    const students = section ? await UserModel.find(sectionRoster(section))
      .select("username name enrollment rollNumber class profilePicture").sort("enrollment name").lean() : [];
    res.json({ success: true, count: students.length, section, students });
  } catch (error) {
    next(error);
  }
});

export default router;
