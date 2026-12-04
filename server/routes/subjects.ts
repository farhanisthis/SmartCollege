import { Router } from "express";
import { Subject } from "../models/Subject";
import { UserModel } from "../models/mongodb";
import { getSection } from "../lib/academics";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    if (!req.session.userId) return res.status(401).json({ message: "Sign in to continue." });
    const user = await UserModel.findById(req.session.userId).select("class role").lean();
    if (!user) return res.status(401).json({ message: "Sign in to continue." });
    const section = getSection(user.class);
    if (req.query.section && user.role !== "admin" && req.query.section !== section) {
      return res.status(403).json({ message: "These subjects belong to another section." });
    }
    const selectedSection = typeof req.query.section === "string" ? req.query.section : section;
    const filter = user.role === "teacher" ? { teacherId: user._id } : { section: selectedSection };
    const data = await Subject.find({ active: true, ...filter }).sort("code").lean();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
