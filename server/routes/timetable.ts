import { Router } from "express";
import { UserModel } from "../models/mongodb";
import { Section } from "../models/Section";
import { getSection, readTimetable } from "../lib/academics";

const router = Router();

router.get(["/", "/:section"], async (req, res, next) => {
  try {
    if (!req.session.userId) return res.status(401).json({ message: "Sign in to continue." });
    const user = await UserModel.findById(req.session.userId).select("class role").lean();
    if (!user) return res.status(401).json({ message: "Sign in to continue." });

    const ownSection = getSection(user.class);
    const requested = req.params.section;
    if (requested && user.role !== "admin" && requested !== ownSection) {
      return res.status(403).json({ message: "This timetable belongs to another section." });
    }
    const section = requested || ownSection;
    const teacherId = user.role === "teacher" ? user._id : undefined;
    const [data, record] = await Promise.all([
      teacherId ? readTimetable(requested, teacherId) : section ? readTimetable(section) : [],
      section ? Section.findOne({ code: section }).lean() : null,
    ]);
    res.json({ success: true, data, section, sectionName: teacherId && !requested ? undefined : record?.name || section });
  } catch (error) {
    next(error);
  }
});

export default router;
