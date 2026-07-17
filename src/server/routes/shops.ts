import { Router } from 'express';
import { Shop } from '../../db/models';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

export const router = Router();
router.use(authenticate);

// Helper to map _id to id
function mapShop(s: any) {
  if (!s) return s;
  const { _id, __v, ...rest } = s;
  return { ...rest, id: _id };
}

// List Shops
router.get('/', async (req: AuthenticatedRequest, res) => {
  const allShops = await Shop.find({}).lean();
  res.json(allShops.map(mapShop));
});

router.post('/', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { groupId, name, location } = req.body;
  const newShop = await Shop.create({
    _id: 'shp_' + Date.now(),
    groupId,
    name,
    location,
    createdAt: Date.now()
  });
  
  res.json(mapShop(newShop.toObject()));
});

router.put('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { name, location } = req.body;
  try {
    const updated = await Shop.findByIdAndUpdate(id, { $set: { name, location } }, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: 'Shop not found' });
    res.json(mapShop(updated));
  } catch(err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  try {
    await Shop.deleteOne({ _id: id });
    res.json({ success: true });
  } catch(err) {
    res.status(500).json({ error: 'Server error' });
  }
});
