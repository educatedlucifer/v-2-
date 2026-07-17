import { Router } from 'express';
import { ShreeShesh, Parcha, CommissionTransaction } from '../../db/models';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';

export const router = Router();
router.use(authenticate);

function mapDoc(d: any) {
  if (!d) return d;
  const { _id, __v, ...rest } = d;
  return { ...rest, id: _id };
}

// GET all shree shesh entries for a shop
router.get('/:shopId', async (req: AuthenticatedRequest, res) => {
  try {
    const { shopId } = req.params;
    const entries = await ShreeShesh.find({ shopId }).sort({ date: 1 }).lean();
    res.json(entries.map(mapDoc));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch Shree Shesh entries' });
  }
});

// POST - set base shree shesh (manually enter starting value)
router.post('/base', async (req: AuthenticatedRequest, res) => {
  const { shopId, date, baseAmount, note } = req.body;
  if (!shopId || !date || baseAmount === undefined) {
    return res.status(400).json({ error: 'shopId, date, baseAmount required' });
  }
  try {
    // Check if base already exists for this shop
    const existing = await ShreeShesh.findOne({ shopId, entryType: 'base' }).lean();
    if (existing) {
      await ShreeShesh.updateOne({ _id: existing._id }, {
        $set: { date, baseAmount: Number(baseAmount), note: note || null, updatedAt: Date.now() }
      });
      const updated = await ShreeShesh.findOne({ shopId, entryType: 'base' }).lean();
      return res.json(mapDoc(updated));
    }
    const entry = await ShreeShesh.create({
      _id: 'ss_base_' + shopId + '_' + Date.now(),
      shopId,
      date,
      entryType: 'base',
      baseAmount: Number(baseAmount),
      parchaValue: 0,
      circleValue: 0,
      kharcha: 0,
      shreeshesh: Number(baseAmount),
      note: note || null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    res.json(mapDoc(entry.toObject()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to set base Shree Shesh' });
  }
});

// GET - compute daily ledger for a shop (auto-calculated from parchas + commission)
router.get('/ledger/:shopId', async (req: AuthenticatedRequest, res) => {
  try {
    const { shopId } = req.params;

    // Get base entry
    const baseEntry = await ShreeShesh.findOne({ shopId, entryType: 'base' }).lean();
    if (!baseEntry) {
      return res.json({ baseEntry: null, ledger: [] });
    }

    // Get all parchas for this shop after base date
    const parchas = await Parcha.find({ shopId, date: { $gte: baseEntry.date } })
      .sort({ date: 1 })
      .lean();

    // Get all commission transactions for parchas of this shop
    const parchaIds = parchas.map((p: any) => p._id);
    const commTxs = await CommissionTransaction.find({ parchaId: { $in: parchaIds } }).lean();

    // Group commission by parchaId
    const commByParcha: Record<string, number> = {};
    for (const tx of commTxs) {
      const pid = tx.parchaId;
      commByParcha[pid] = (commByParcha[pid] || 0) + (tx.totalAmount || 0);
    }

    // Build daily ledger
    let runningBalance = Number(baseEntry.baseAmount);
    const ledger: any[] = [];

    // Add base row
    ledger.push({
      date: baseEntry.date,
      entryType: 'base',
      parchaValue: 0,
      circleValue: 0,
      kharcha: 0,
      shreeshesh: runningBalance,
      note: baseEntry.note || 'Base Shree Shesh (Manually Set)',
    });

    for (const parcha of parchas) {
      const parchaId = parcha._id as string;
      const parchaValue = Number(parcha.totalSalesAmount) || 0;
      const circleValue = Number(commByParcha[parchaId]) || 0;
      const kharcha = Number(parcha.expenses) || 0;

      runningBalance = runningBalance + parchaValue + circleValue - kharcha;

      ledger.push({
        date: parcha.date,
        entryType: 'daily',
        parchaId: parchaId,
        parchaValue,
        circleValue,
        kharcha,
        shreeshesh: runningBalance,
        status: parcha.status,
      });
    }

    res.json({
      baseEntry: mapDoc(baseEntry),
      ledger,
      currentShreeShesh: runningBalance,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to compute ledger' });
  }
});

// DELETE base entry (reset)
router.delete('/base/:shopId', async (req: AuthenticatedRequest, res) => {
  try {
    const { shopId } = req.params;
    await ShreeShesh.deleteOne({ shopId, entryType: 'base' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete base entry' });
  }
});
