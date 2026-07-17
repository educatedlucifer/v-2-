import { Router } from 'express';
import { Log, User } from '../../db/models';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

export const router = Router();
router.use(authenticate);
router.use(requireRole(['owner', 'admin']));

router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    let logDocs;
    if (req.user.role === 'admin') {
      logDocs = await Log.find({}).sort({ timestamp: -1 }).lean();
    } else {
      // Owner can see their own logs and logs of users whose owner is this user
      const ownedUsers = await User.find({ ownerId: req.user.id }, { _id: 1 }).lean();
      const ownedUserIds = ownedUsers.map(u => u._id);
      logDocs = await Log.find({
        $or: [
          { userId: req.user.id },
          { userId: { $in: ownedUserIds } }
        ]
      }).sort({ timestamp: -1 }).lean();
    }

    // Enrich with user info
    const userIds = [...new Set(logDocs.map(l => l.userId))];
    const userDocs = await User.find({ _id: { $in: userIds } }, { _id: 1, name: 1, role: 1, username: 1 }).lean();
    const userMap = new Map(userDocs.map(u => [u._id, u]));

    const result = logDocs.map(l => {
      const u = userMap.get(l.userId);
      const { _id, __v, ...rest } = l;
      return {
        ...rest,
        id: _id,
        userName: u?.name || null,
        userRole: u?.role || null,
        userUsername: u?.username || null,
      };
    });

    res.json(result);
  } catch (err) {
    console.error('Failed to fetch logs:', err);
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});
