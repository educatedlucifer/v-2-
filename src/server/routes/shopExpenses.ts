import { Router } from 'express';
import { ShopExpense } from '../../db/models';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { createLog } from '../utils/logger';

export const router = Router();
router.use(authenticate);

function mapDoc(d: any) {
  if (!d) return d;
  const { _id, __v, ...rest } = d;
  return { ...rest, id: _id };
}

// GET /api/shop-expenses?shopId=&date=   (date filter optional, if omitted returns all)
router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId! : (req.query.shopId as string);
    if (!shopId) return res.status(400).json({ error: 'shopId required' });
    const filter: any = { shopId };
    if (req.query.date) filter.date = req.query.date as string;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = req.query.from as string;
      if (req.query.to) filter.date.$lte = req.query.to as string;
    }
    const results = await ShopExpense.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json(results.map(mapDoc));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

// POST /api/shop-expenses  — naya kharcha add karo
router.post('/', async (req: AuthenticatedRequest, res) => {
  const { date, name, amount, note, shopId } = req.body;
  try {
    const finalShopId = req.user.shopId || shopId;
    if (!finalShopId) return res.status(400).json({ error: 'shopId required' });
    if (!date || !name || !amount) return res.status(400).json({ error: 'date, name, amount required' });
    const newExp = await ShopExpense.create({
      _id: 'exp_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      shopId: finalShopId,
      date,
      name: name.trim(),
      amount: Number(amount),
      note: note || null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await createLog(req.user.id, 'Added Shop Expense', { expId: newExp._id, date, name, amount, shopId: finalShopId });
    res.json(mapDoc(newExp.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Failed to add expense' });
  }
});

// PUT /api/shop-expenses/:id — edit karo
router.put('/:id', async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { date, name, amount, note } = req.body;
  try {
    const existing = await ShopExpense.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'Expense not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    await ShopExpense.updateOne({ _id: id }, { $set: {
      date: date || existing.date,
      name: name ? name.trim() : existing.name,
      amount: amount !== undefined ? Number(amount) : existing.amount,
      note: note !== undefined ? note : existing.note,
      updatedAt: Date.now(),
    }});
    await createLog(req.user.id, 'Updated Shop Expense', { expId: id, date, name, amount });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update expense' });
  }
});

// DELETE /api/shop-expenses/:id
router.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  try {
    const existing = await ShopExpense.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    await ShopExpense.deleteOne({ _id: id });
    await createLog(req.user.id, 'Deleted Shop Expense', { expId: id, shopId: existing.shopId, date: existing.date });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete expense' });
  }
});
