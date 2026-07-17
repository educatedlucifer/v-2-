import { Router } from 'express';
import { CommissionAgent, CommissionAgentRate, CommissionTransaction, AgentDirectPayment, AgentDispatch, Parcha } from '../../db/models';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';

export const router = Router();
router.use(authenticate);

function mapDoc(d: any) {
  if (!d) return d;
  const { _id, __v, ...rest } = d;
  return { ...rest, id: _id };
}

// GET all agents for a shop
router.get('/agents', async (req: AuthenticatedRequest, res) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId! : (req.query.shopId as string);
    if (!shopId) return res.status(400).json({ error: 'shopId is required' });
    const agents = await CommissionAgent.find({ shopId }).lean();
    res.json(agents.map(mapDoc));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch commission agents' });
  }
});

// CREATE new agent
router.post('/agents', async (req: AuthenticatedRequest, res) => {
  const { name, phone, shopId, openingBalance } = req.body;
  try {
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId! : shopId;
    if (!finalShopId) return res.status(400).json({ error: 'shopId is required' });
    const newAgent = await CommissionAgent.create({
      _id: 'agt_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      shopId: finalShopId,
      name,
      phone: phone || null,
      openingBalance: Number(openingBalance) || 0,
      createdAt: Date.now()
    });
    res.json(mapDoc(newAgent.toObject()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create commission agent' });
  }
});

// UPDATE agent
router.put('/agents/:agentId', async (req: AuthenticatedRequest, res) => {
  const { agentId } = req.params;
  const { name, phone, openingBalance } = req.body;
  try {
    const existing = await CommissionAgent.findById(agentId).lean();
    if (!existing) return res.status(404).json({ error: 'Agent not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    await CommissionAgent.updateOne({ _id: agentId }, {
      $set: {
        name: name || existing.name,
        phone: phone !== undefined ? phone : existing.phone,
        openingBalance: openingBalance !== undefined ? Number(openingBalance) : (existing.openingBalance || 0),
        updatedAt: Date.now()
      }
    });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update agent' });
  }
});

// DELETE agent
router.delete('/agents/:agentId', async (req: AuthenticatedRequest, res) => {
  const { agentId } = req.params;
  try {
    const existing = await CommissionAgent.findById(agentId).lean();
    if (!existing) return res.status(404).json({ error: 'Agent not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    await CommissionAgent.deleteOne({ _id: agentId });
    await CommissionAgentRate.deleteMany({ agentId });
    await AgentDirectPayment.deleteMany({ agentId });
    await AgentDispatch.deleteMany({ agentId });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete agent' });
  }
});

// GET personalized rates for agent
router.get('/rates/:agentId', async (req: AuthenticatedRequest, res) => {
  const { agentId } = req.params;
  try {
    const rates = await CommissionAgentRate.find({ agentId }).lean();
    res.json(rates.map(mapDoc));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch personalized rates' });
  }
});

// SAVE personalized rates for agent
router.post('/rates/:agentId', async (req: AuthenticatedRequest, res) => {
  const { agentId } = req.params;
  const { rates } = req.body;
  try {
    await CommissionAgentRate.deleteMany({ agentId });
    if (rates && rates.length > 0) {
      await CommissionAgentRate.insertMany(
        rates.map((r: any) => ({
          _id: 'rt_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
          agentId,
          productId: r.productId,
          priceBottle: Number(r.priceBottle) || 0,
          priceHalf: Number(r.priceHalf) || 0,
          priceQuarter: Number(r.priceQuarter) || 0,
        }))
      );
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save personalized rates' });
  }
});

// GET previous balance for agent before a given date
router.get('/previous-balance/:agentId', async (req: AuthenticatedRequest, res) => {
  const { agentId } = req.params;
  const beforeDate = req.query.beforeDate as string || '9999-12-31';
  try {
    const agent = await CommissionAgent.findById(agentId).lean();
    const openingBalance = agent ? (agent.openingBalance || 0) : 0;

    // Use AgentDispatch for balance calculation
    const dispatches = await AgentDispatch.find({ agentId, date: { $lt: beforeDate } }).sort({ date: -1 }).lean();
    const directPayments = await AgentDirectPayment.find({ agentId, date: { $lt: beforeDate } }).lean();

    if (dispatches.length === 0) {
      const directTotal = directPayments.reduce((s: number, p: any) => s + (p.amount || 0), 0);
      return res.json({ previousBalance: Math.max(0, openingBalance - directTotal) });
    }

    const latestDispatch = dispatches[0];
    let balance = latestDispatch.remainingBalance || 0;

    const txCutoffDate = latestDispatch.date;
    const directAfterTx = directPayments.filter((p: any) => p.date > txCutoffDate);
    const directAfterTxTotal = directAfterTx.reduce((s: number, p: any) => s + (p.amount || 0), 0);

    res.json({ previousBalance: Math.max(0, balance - directAfterTxTotal) });
  } catch (err) {
    res.status(500).json({ previousBalance: 0 });
  }
});

// GET current running balance for agent
router.get('/current-balance/:agentId', async (req: AuthenticatedRequest, res) => {
  const { agentId } = req.params;
  try {
    const agent = await CommissionAgent.findById(agentId).lean();
    const openingBalance = agent ? (agent.openingBalance || 0) : 0;

    const dispatches = await AgentDispatch.find({ agentId }).sort({ date: -1 }).lean();
    const directPayments = await AgentDirectPayment.find({ agentId }).lean();

    if (dispatches.length === 0) {
      const directTotal = directPayments.reduce((s: number, p: any) => s + (p.amount || 0), 0);
      return res.json({ currentBalance: Math.max(0, openingBalance - directTotal) });
    }

    const latestDispatch = dispatches[0];
    let balance = latestDispatch.remainingBalance || 0;

    const txCutoffDate = latestDispatch.date;
    const directAfterTx = directPayments.filter((p: any) => p.date > txCutoffDate);
    const directAfterTxTotal = directAfterTx.reduce((s: number, p: any) => s + (p.amount || 0), 0);

    res.json({ currentBalance: Math.max(0, balance - directAfterTxTotal) });
  } catch (err) {
    res.status(500).json({ currentBalance: 0 });
  }
});

// GET full khatabook history for an agent
router.get('/history/:agentId', async (req: AuthenticatedRequest, res) => {
  const { agentId } = req.params;
  try {
    const agent = await CommissionAgent.findById(agentId).lean();
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    // Dispatch-based entries
    const dispatches = await AgentDispatch.find({ agentId }).lean();
    const dispatchEntries = dispatches.map((d: any) => {
      let parsedItems: any[] = [];
      try { parsedItems = typeof d.items === 'string' ? JSON.parse(d.items) : (d.items || []); } catch { parsedItems = []; }
      return {
        entryType: 'parcha_tx',
        id: d._id,
        date: d.date,
        parchaId: null,
        items: parsedItems,
        totalAmount: d.totalAmount || 0,
        previousBalance: d.previousBalance || 0,
        amountPaid: d.amountPaid || 0,
        remainingBalance: d.remainingBalance || 0,
        createdAt: d.createdAt || 0,
      };
    });

    // Direct payments
    const directPayments = await AgentDirectPayment.find({ agentId }).lean();
    const paymentEntries = directPayments.map((p: any) => ({
      entryType: 'direct_payment',
      id: p._id,
      date: p.date,
      amount: p.amount,
      note: p.note || null,
      createdAt: p.createdAt || 0,
    }));

    const allEntries = [...dispatchEntries, ...paymentEntries].sort((a: any, b: any) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

    res.json({
      agent: mapDoc(agent),
      openingBalance: agent.openingBalance || 0,
      entries: allEntries,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch agent history' });
  }
});

// ==============================================================
// AGENT DISPATCH — GET by shopId + date
// Returns all dispatches for a given date (for parcha circle total)
// ==============================================================
router.get('/agent-dispatch', async (req: AuthenticatedRequest, res) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId! : (req.query.shopId as string);
    const date = req.query.date as string;
    if (!shopId) return res.status(400).json({ error: 'shopId required' });
    const query: any = { shopId };
    if (date) query.date = date;
    const dispatches = await AgentDispatch.find(query).sort({ createdAt: 1 }).lean();
    const result = dispatches.map((d: any) => {
      let parsedItems: any[] = [];
      try { parsedItems = typeof d.items === 'string' ? JSON.parse(d.items) : (d.items || []); } catch { parsedItems = []; }
      return { ...mapDoc(d), items: parsedItems };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch dispatches' });
  }
});

// ==============================================================
// AGENT DISPATCH — POST (create or update for agent+date)
// Auto-updates bhejan in parcha if parcha exists for that date
// ==============================================================
router.post('/agent-dispatch', async (req: AuthenticatedRequest, res) => {
  const { agentId, date, items, totalAmount, previousBalance, amountPaid, remainingBalance, shopId: bodyShopId } = req.body;
  if (!agentId || !date || !items) return res.status(400).json({ error: 'agentId, date, items required' });

  try {
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId! : bodyShopId;
    const agent = await CommissionAgent.findById(agentId).lean();
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const itemsStr = JSON.stringify(items);
    const agentName = agent.name;
    const now = Date.now();

    // Upsert: one dispatch per agent per date
    const existing = await AgentDispatch.findOne({ agentId, date, shopId: finalShopId }).lean();

    let dispatch;
    if (existing) {
      await AgentDispatch.updateOne({ _id: existing._id }, {
        $set: { items: itemsStr, totalAmount, previousBalance, amountPaid, remainingBalance, agentName, updatedAt: now }
      });
      dispatch = await AgentDispatch.findById(existing._id).lean();
    } else {
      dispatch = await AgentDispatch.create({
        _id: 'dsp_' + now + '_' + Math.floor(Math.random() * 9999),
        shopId: finalShopId,
        agentId,
        agentName,
        date,
        items: itemsStr,
        totalAmount: totalAmount || 0,
        previousBalance: previousBalance || 0,
        amountPaid: amountPaid || 0,
        remainingBalance: remainingBalance || 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Auto-update bhejan in parcha if parcha exists for this date
    try {
      const parcha = await Parcha.findOne({ shopId: finalShopId, date }).lean();
      if (parcha) {
        const { ParchaItem } = await import('../../db/models');
        const parchaItems = await ParchaItem.find({ parchaId: parcha._id }).lean();

        // Build bhejan delta map from ALL dispatches for this date
        const allDispatches = await AgentDispatch.find({ shopId: finalShopId, date }).lean();
        const bhejanMap: Record<string, { B: number; H: number; Q: number }> = {};
        allDispatches.forEach((d: any) => {
          let dItems: any[] = [];
          try { dItems = typeof d.items === 'string' ? JSON.parse(d.items) : (d.items || []); } catch { dItems = []; }
          dItems.forEach((it: any) => {
            if (!bhejanMap[it.productId]) bhejanMap[it.productId] = { B: 0, H: 0, Q: 0 };
            // Peti converts: bottle peti = qty * 12 bottles, half peti = qty * 24, quarter peti = qty * 48
            bhejanMap[it.productId].B += (it.qtyB || 0) + (it.qtyBP || 0) * 12;
            bhejanMap[it.productId].H += (it.qtyH || 0) + (it.qtyHP || 0) * 24;
            bhejanMap[it.productId].Q += (it.qtyQ || 0) + (it.qtyQP || 0) * 48;
          });
        });

        for (const pItem of parchaItems) {
          const bhejan = bhejanMap[pItem.productId];
          if (bhejan) {
            await ParchaItem.updateOne({ _id: pItem._id }, {
              $set: {
                bhejanB: bhejan.B,
                bhejanH: bhejan.H,
                bhejanQ: bhejan.Q,
              }
            });
          }
        }

        // Also update parcha agentCircleTotal
        const allDispatchTotal = allDispatches.reduce((s: number, d: any) => s + (d.totalAmount || 0), 0);
        const regularSales = parcha.totalSalesAmount || 0;
        await Parcha.updateOne({ _id: parcha._id }, {
          $set: {
            agentCircleTotal: allDispatchTotal,
            parchaKiValue: regularSales + allDispatchTotal,
            updatedAt: now,
          }
        });
      }
    } catch (syncErr) {
      console.error('Parcha sync error:', syncErr);
    }

    let parsedItems: any[] = [];
    try { parsedItems = JSON.parse(itemsStr); } catch { parsedItems = []; }
    res.json({ ...mapDoc(dispatch), items: parsedItems });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save dispatch' });
  }
});

// AGENT DISPATCH — DELETE
router.delete('/agent-dispatch/:dispatchId', async (req: AuthenticatedRequest, res) => {
  const { dispatchId } = req.params;
  try {
    const dispatch = await AgentDispatch.findById(dispatchId).lean();
    if (!dispatch) return res.status(404).json({ error: 'Dispatch not found' });
    await AgentDispatch.deleteOne({ _id: dispatchId });

    // Re-sync bhejan after deletion
    try {
      const parcha = await Parcha.findOne({ shopId: dispatch.shopId, date: dispatch.date }).lean();
      if (parcha) {
        const { ParchaItem } = await import('../../db/models');
        const allDispatches = await AgentDispatch.find({ shopId: dispatch.shopId, date: dispatch.date }).lean();
        const bhejanMap: Record<string, { B: number; H: number; Q: number }> = {};
        allDispatches.forEach((d: any) => {
          let dItems: any[] = [];
          try { dItems = typeof d.items === 'string' ? JSON.parse(d.items) : (d.items || []); } catch { dItems = []; }
          dItems.forEach((it: any) => {
            if (!bhejanMap[it.productId]) bhejanMap[it.productId] = { B: 0, H: 0, Q: 0 };
            bhejanMap[it.productId].B += (it.qtyB || 0) + (it.qtyBP || 0) * 12;
            bhejanMap[it.productId].H += (it.qtyH || 0) + (it.qtyHP || 0) * 24;
            bhejanMap[it.productId].Q += (it.qtyQ || 0) + (it.qtyQP || 0) * 48;
          });
        });
        const parchaItems = await ParchaItem.find({ parchaId: parcha._id }).lean();
        for (const pItem of parchaItems) {
          const bhejan = bhejanMap[pItem.productId] || { B: 0, H: 0, Q: 0 };
          await ParchaItem.updateOne({ _id: pItem._id }, {
            $set: { bhejanB: bhejan.B, bhejanH: bhejan.H, bhejanQ: bhejan.Q }
          });
        }
        const allDispatchTotal = allDispatches.reduce((s: number, d: any) => s + (d.totalAmount || 0), 0);
        const regularSales = parcha.totalSalesAmount || 0;
        await Parcha.updateOne({ _id: parcha._id }, {
          $set: { agentCircleTotal: allDispatchTotal, parchaKiValue: regularSales + allDispatchTotal, updatedAt: Date.now() }
        });
      }
    } catch (syncErr) { console.error('Delete sync error:', syncErr); }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete dispatch' });
  }
});

// POST direct payment (standalone jamaa)
router.post('/direct-payment', async (req: AuthenticatedRequest, res) => {
  const { agentId, amount, date, note, shopId } = req.body;
  if (!agentId || !amount || !date) {
    return res.status(400).json({ error: 'agentId, amount, date required' });
  }
  try {
    const agent = await CommissionAgent.findById(agentId).lean();
    if (!agent) return res.status(404).json({ error: 'Agent not found' });
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId! : (shopId || agent.shopId);
    const payment = await AgentDirectPayment.create({
      _id: 'dp_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      agentId,
      shopId: finalShopId,
      date,
      amount: Number(amount),
      note: note || null,
      createdAt: Date.now(),
    });
    res.json(mapDoc(payment.toObject()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save direct payment' });
  }
});

// DELETE direct payment
router.delete('/direct-payment/:paymentId', async (req: AuthenticatedRequest, res) => {
  const { paymentId } = req.params;
  try {
    await AgentDirectPayment.deleteOne({ _id: paymentId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete payment' });
  }
});
