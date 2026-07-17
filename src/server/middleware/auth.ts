import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User } from "../../db/models.js";

const JWT_SECRET = process.env.JWT_SECRET || "supersecretkey_change_in_prod";

export interface AuthenticatedRequest extends Request {
  user?: any;
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "Unauthorized: No token provided" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    const user = await User.findById(decoded.id).lean();
    if (!user) {
      return res.status(401).json({ error: "Unauthorized: User not found" });
    }
    req.user = { ...user, id: user._id };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Unauthorized: Invalid token" });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ error: `Forbidden: Requires one of roles: ${roles.join(",")}` });
    }
    next();
  };
};
