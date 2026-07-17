import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../../db/models';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { createLog } from '../utils/logger';

export const router = Router();

router.use(authenticate);

// Helper to map _id to id for user objects
function mapUser(u: any) {
  if (!u) return u;
  const { _id, passwordHash, __v, ...rest } = u;
  return { ...rest, id: _id };
}

router.get('/', async (req: AuthenticatedRequest, res) => {
  let filter: any = {};

  if (req.user.role === 'owner') {
    filter = { ownerId: req.user.id };
  } else if (req.user.role === 'salesman') {
    filter = { shopId: req.user.shopId };
  }

  const allUsers = await User.find(filter, { passwordHash: 0, __v: 0 }).lean();
  res.json(allUsers.map(u => {
    const { _id, ...rest } = u;
    return { ...rest, id: _id };
  }));
});

// Admin: Create Owner
router.post('/owner', requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
  const { username, password, name, phone } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  
  try {
    const newUser = await User.create({
      _id: 'usr_' + Date.now(),
      username,
      passwordHash,
      role: 'owner',
      name,
      phone,
      createdAt: Date.now()
    });
    
    // Log owner creation
    await createLog(req.user.id, 'Created Owner (नया मालिक जोड़ा)', { username, name });

    res.json(mapUser(newUser.toObject()));
  } catch (err: any) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Owner: Create Salesman
router.post('/salesman', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { username, password, name, phone, shopId } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  
  try {
    const newUser = await User.create({
      _id: 'usr_' + Date.now(),
      username,
      passwordHash,
      role: 'salesman',
      name,
      phone,
      shopId,
      ownerId: req.user.id,
      createdAt: Date.now()
    });
    
    // Log salesman creation
    await createLog(req.user.id, 'Created Salesman (नया सेल्समैन जोड़ा)', { username, name, shopId });

    res.json(mapUser(newUser.toObject()));
  } catch (err: any) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Update User (e.g. Salesman)
router.put('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { name, phone, shopId, status, password } = req.body;
  
  try {
    const existing = await User.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'User not found' });

    // Owners can only edit their own salesmen
    if (req.user.role === 'owner' && existing.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const updates: any = { name, phone, shopId, status };
    if (password && password.trim() !== '') {
      updates.passwordHash = await bcrypt.hash(password, 10);
    }
    
    // update
    await User.updateOne({ _id: id }, { $set: updates });
    const updatedUser = await User.findById(id, { passwordHash: 0, __v: 0 }).lean();
    
    // Log user updates (including Banned / Unbanned status)
    let actName = 'Updated User Details (यूजर विवरण सुधारा)';
    if (status !== existing.status) {
      actName = status === 'banned' ? 'Banned Salesman (सेल्समैन को प्रतिबंधित किया)' : 'Activated Salesman (सेल्समैन सुचारू किया)';
    }
    await createLog(req.user.id, actName, { targetUserId: id, name, status, shopId });

    res.json(mapUser(updatedUser));
  } catch (err: any) {
    return res.status(500).json({ error: 'Internal server error while updating user' });
  }
});

// Delete user
router.delete('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  
  try {
    const existing = await User.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'User not found' });

    // Owners can only delete their own salesmen
    if (req.user.role === 'owner' && existing.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await User.deleteOne({ _id: id });

    // Log deletion
    await createLog(req.user.id, 'Deleted User (यूजर हटाया)', { targetUserId: id, name: existing.name, username: existing.username, role: existing.role });

    res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: 'Internal server error while deleting user' });
  }
});

// Get current user profile
router.get('/me', async (req: AuthenticatedRequest, res) => {
  const { passwordHash, ...safeUser } = req.user;
  res.json(safeUser);
});
