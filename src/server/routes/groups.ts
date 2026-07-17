import { Router } from 'express';
import { Group } from '../../db/models';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

export const router = Router();
router.use(authenticate);

// Helper to map _id to id
function mapGroup(g: any) {
  if (!g) return g;
  const { _id, __v, ...rest } = g;
  return { ...rest, id: _id };
}

// List Groups (Admin sees all, Owner sees own)
router.get('/', async (req: AuthenticatedRequest, res) => {
  if (req.user.role === 'admin') {
    const allGroups = await Group.find({}).lean();
    return res.json(allGroups.map(mapGroup));
  } else if (req.user.role === 'owner') {
    const ownerGroups = await Group.find({ ownerId: req.user.id }).lean();
    return res.json(ownerGroups.map(mapGroup));
  }
  return res.status(403).json({ error: 'Forbidden' });
});

router.post('/', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { name, icon } = req.body;
  const newGroup = await Group.create({
    _id: 'grp_' + Date.now(),
    name,
    icon,
    ownerId: req.user.role === 'owner' ? req.user.id : req.body.ownerId,
    createdAt: Date.now()
  });
  
  res.json(mapGroup(newGroup.toObject()));
});

router.put('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { name } = req.body;
  try {
    const updated = await Group.findByIdAndUpdate(id, { $set: { name } }, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: 'Group not found' });
    res.json(mapGroup(updated));
  } catch(err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  try {
    await Group.deleteOne({ _id: id });
    res.json({ success: true });
  } catch(err) {
    res.status(500).json({ error: 'Server error' });
  }
});
