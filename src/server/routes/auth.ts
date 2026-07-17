import { Router } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { User } from "../../db/models.js";
import { createLog } from "../utils/logger.js";
import { authenticate, AuthenticatedRequest } from "../middleware/auth.js";

export const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "supersecretkey_change_in_prod";

router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "Username and password required" });

  try {
    const user = await User.findOne({ username }).lean();
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    if (user.status === "banned")
      return res.status(403).json({ error: "Account is banned" });

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch)
      return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id, role: user.role, shopId: user.shopId },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    await createLog(user._id, "Login (लॉगिन)", {
      username: user.username,
      role: user.role,
      name: user.name,
    });

    const { passwordHash, _id, __v, ...rest } = user as any;
    res.json({ token, user: { ...rest, id: _id } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/logout", authenticate, async (req: AuthenticatedRequest, res) => {
  try {
    if (req.user) {
      await createLog(req.user.id, "Logout (लॉगआउट)", {
        username: req.user.username,
        name: req.user.name,
        role: req.user.role,
      });
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error on logout" });
  }
});

// POST /api/auth/seed — Superadmin create karo (rawal / bhati007)
router.post("/seed", async (req, res) => {
  try {
    const existingAdmin = await User.findOne({ role: "admin" }).lean();
    if (existingAdmin) {
      return res.status(400).json({
        error: "Admin already exists",
        username: (existingAdmin as any).username,
      });
    }

    const passwordHash = await bcrypt.hash("bhati007", 10);
    const newAdmin = await User.create({
      _id: "admin_superadmin",
      username: "rawal",
      passwordHash,
      role: "admin",
      name: "Super Admin",
      status: "active",
      createdAt: Date.now(),
    });

    const adminObj = newAdmin.toObject();
    const { _id, passwordHash: ph, ...rest } = adminObj as any;
    res.json({
      message: "Superadmin created. Username: rawal, Password: bhati007",
      user: { ...rest, id: _id },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error during seed" });
  }
});
