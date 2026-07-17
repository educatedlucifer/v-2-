import { Router } from 'express';
import { Parcha, ParchaItem, ParchaDenomination, CommissionTransaction, StockArrival } from '../../db/models';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { createLog } from '../utils/logger';
import { router as commissionRouter } from './commission';

export const router = Router();
router.use(authenticate);

// ✅ Commission routes mounted at /commission/* (accessed as /api/parchas/commission/*)
router.use('/commission', commissionRouter);

function mapDoc(d: any) {
  if (!d) return d;
  const { _id, __v, ...rest } = d;
  return { ...rest, id: _id };
}

// Check duplicate parcha for shop+date
router.get('/check-duplicate', async (req: AuthenticatedRequest, res) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId! : (req.query.shopId as string);
    const date = req.query.date as string;
    if (!shopId || !date) return res.status(400).json({ error: 'shopId and date are required' });
    const existing = await Parcha.findOne({ shopId, date }).lean();
    res.json({ exists: !!existing, parchaId: existing ? existing._id : null, status: existing ? existing.status : null });
  } catch (err) {
    res.status(500).json({ error: 'Failed to check' });
  }
});

// Get stock arrivals list (must be before /:id)
router.get('/stock-arrivals/list', async (req: AuthenticatedRequest, res) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId! : (req.query.shopId as string);
    if (!shopId) return res.status(400).json({ error: 'shopId is required' });
    const dateFilter = req.query.date as string;
    const fromDate = req.query.from as string;
    const toDate = req.query.to as string;
    const productIdFilter = req.query.productId as string;
    let filter: any = { shopId };
    if (dateFilter) {
      filter.date = dateFilter;
    } else {
      if (fromDate || toDate) {
        filter.date = {};
        if (fromDate) filter.date.$gte = fromDate;
        if (toDate) filter.date.$lte = toDate;
      }
    }
    if (productIdFilter) filter.productId = productIdFilter;
    const results = await StockArrival.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json(results.map(mapDoc));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stock arrivals' });
  }
});

// Create stock arrival (must be before /:id)
router.post('/stock-arrivals/new', async (req: AuthenticatedRequest, res) => {
  const { date, productId, qtyB, qtyH, qtyQ, receiptDetails, shopId } = req.body;
  try {
    const finalShopId = req.user.shopId || shopId;
    if (!finalShopId) return res.status(400).json({ error: 'shopId is required' });
    const newArrival = await StockArrival.create({
      _id: 'arr_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      shopId: finalShopId, date, productId,
      qtyB: Number(qtyB) || 0, qtyH: Number(qtyH) || 0, qtyQ: Number(qtyQ) || 0,
      receiptDetails, createdAt: Date.now()
    });
    await createLog(req.user.id, `Recorded Stock Arrival`, { arrivalId: newArrival._id, date, productId, shopId: finalShopId });
    res.json(mapDoc(newArrival.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Failed to record stock arrival' });
  }
});

// Update stock arrival
router.put('/stock-arrivals/:id', async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { date, qtyB, qtyH, qtyQ, receiptDetails } = req.body;
  try {
    const existing = await StockArrival.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'Stock arrival not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    await StockArrival.updateOne({ _id: id }, { $set: {
      date: date || existing.date,
      qtyB: Number(qtyB) ?? existing.qtyB,
      qtyH: Number(qtyH) ?? existing.qtyH,
      qtyQ: Number(qtyQ) ?? existing.qtyQ,
      receiptDetails: receiptDetails ?? existing.receiptDetails,
      updatedAt: Date.now()
    }});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update stock arrival' });
  }
});

// Delete stock arrival
router.delete('/stock-arrivals/:id', async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  try {
    const existing = await StockArrival.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    await StockArrival.deleteOne({ _id: id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete stock arrival' });
  }
});

// Get all parchas
router.get('/', async (req: AuthenticatedRequest, res) => {
  let filter: any = {};
  if (req.user.role === 'salesman') filter = { shopId: req.user.shopId };
  const results = await Parcha.find(filter).sort({ createdAt: -1 }).lean();
  res.json(results.map(mapDoc));
});

// Create Parcha
router.post('/', async (req: AuthenticatedRequest, res) => {
  const { shopId, date, englishSales, beerSales, desiSales, totalSalesAmount, expenses, expenseItems, amountSubmitted, outstanding, status, items, salesmanId, denominations, commissionTransactions: commTxs } = req.body;
  try {
    const finalSalesmanValue = salesmanId ? (typeof salesmanId === 'string' ? salesmanId : JSON.stringify(salesmanId)) : req.user.id;
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId! : shopId;
    const existingParcha = await Parcha.findOne({ shopId: finalShopId, date }).lean();
    if (existingParcha) {
      return res.status(409).json({
        error: `इस दुकान का ${date} का पर्चा पहले से मौजूद है।`,
        existingParchaId: existingParcha._id,
        existingStatus: existingParcha.status
      });
    }
    const parchaId = 'prc_' + Date.now();
    const newParcha = await Parcha.create({
      _id: parchaId, shopId: finalShopId, salesmanId: finalSalesmanValue,
      date, englishSales, beerSales, desiSales, totalSalesAmount,
      expenses,
      expenseItems: expenseItems || null,
      amountSubmitted, outstanding,
      status: status || 'draft', createdAt: Date.now(), updatedAt: Date.now()
    });
    if (items && items.length > 0) {
      await ParchaItem.insertMany(items.map((item: any) => ({
        _id: 'itm_' + Date.now() + Math.random(), parchaId,
        productId: item.productId, category: item.category, name: item.name,
        openB: item.openB || 0, openH: item.openH || 0, openQ: item.openQ || 0,
        amadB: item.amadB || 0, amadH: item.amadH || 0, amadQ: item.amadQ || 0,
        bhejanB: item.bhejanB || 0, bhejanH: item.bhejanH || 0, bhejanQ: item.bhejanQ || 0,
        closeB: item.closeB || 0, closeH: item.closeH || 0, closeQ: item.closeQ || 0,
        saleB: item.saleB || 0, saleH: item.saleH || 0, saleQ: item.saleQ || 0,
        rateB: item.rateB || 0, rateH: item.rateH || 0, rateQ: item.rateQ || 0,
        totalAmount: item.totalAmount || 0,
      })));
    }
    if (denominations) {
      await ParchaDenomination.create({
        _id: parchaId,
        note500: Number(denominations.note500) || 0, note200: Number(denominations.note200) || 0,
        note100: Number(denominations.note100) || 0, note50: Number(denominations.note50) || 0,
        note20: Number(denominations.note20) || 0, note10: Number(denominations.note10) || 0,
        note5: Number(denominations.note5) || 0, coins: Number(denominations.coins) || 0,
      });
    }
    if (commTxs && commTxs.length > 0) {
      await CommissionTransaction.insertMany(commTxs.map((t: any) => ({
        _id: 'ct_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        parchaId, agentId: t.agentId,
        items: typeof t.items === 'string' ? t.items : JSON.stringify(t.items),
        totalAmount: Number(t.totalAmount) || 0, previousBalance: Number(t.previousBalance) || 0,
        amountPaid: Number(t.amountPaid) || 0, remainingBalance: Number(t.remainingBalance) || 0,
        createdAt: Date.now()
      })));
    }
    await createLog(req.user.id, `Created Parcha (${status === 'locked' ? 'Submitted' : 'Draft'})`, {
      parchaId, date, shopId: finalShopId, totalSalesAmount, amountSubmitted, outstanding, salesmen: finalSalesmanValue
    });
    res.json(mapDoc(newParcha.toObject()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create Parcha' });
  }
});

// Get single parcha
router.get('/:id', async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  try {
    const parcha = await Parcha.findById(id).lean();
    if (!parcha) return res.status(404).json({ error: 'Parcha not found' });
    if (req.user.role === 'salesman' && parcha.shopId !== req.user.shopId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    const items = await ParchaItem.find({ parchaId: id }).lean();
    const denomDoc = await ParchaDenomination.findById(id).lean();
    const denominations = denomDoc ? {
      parchaId: denomDoc._id, note500: denomDoc.note500, note200: denomDoc.note200,
      note100: denomDoc.note100, note50: denomDoc.note50, note20: denomDoc.note20,
      note10: denomDoc.note10, note5: denomDoc.note5, coins: denomDoc.coins,
    } : { note500: 0, note200: 0, note100: 0, note50: 0, note20: 0, note10: 0, note5: 0, coins: 0 };
    const ctList = await CommissionTransaction.find({ parchaId: id }).lean();
    const commissionTransactionsData = ctList.map((t: any) => ({
      ...mapDoc(t),
      items: typeof t.items === 'string' ? JSON.parse(t.items) : t.items
    }));
    res.json({ ...mapDoc(parcha), items: items.map(mapDoc), denominations, commissionTransactions: commissionTransactionsData });
  } catch(err) {
    res.status(500).json({ error: 'Failed to fetch parcha' });
  }
});

// Update Parcha
router.put('/:id', async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { englishSales, beerSales, desiSales, totalSalesAmount, expenses, expenseItems, amountSubmitted, outstanding, status, items, salesmanId, denominations, commissionTransactions: commTxs } = req.body;
  try {
    const existing = await Parcha.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman') {
      if (existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
      if (existing.status === 'locked') return res.status(403).json({ error: 'Cannot modify locked parcha' });
    }
    const finalSalesmanValue = salesmanId ? (typeof salesmanId === 'string' ? salesmanId : JSON.stringify(salesmanId)) : existing.salesmanId;
    await Parcha.updateOne({ _id: id }, { $set: {
      salesmanId: finalSalesmanValue, englishSales, beerSales, desiSales, totalSalesAmount,
      expenses,
      expenseItems: expenseItems || null,
      amountSubmitted, outstanding, status: status || existing.status, updatedAt: Date.now()
    }});
    await ParchaItem.deleteMany({ parchaId: id });
    if (items && items.length > 0) {
      await ParchaItem.insertMany(items.map((item: any) => ({
        _id: 'itm_' + Date.now() + Math.random(), parchaId: id,
        productId: item.productId, category: item.category, name: item.name,
        openB: item.openB || 0, openH: item.openH || 0, openQ: item.openQ || 0,
        amadB: item.amadB || 0, amadH: item.amadH || 0, amadQ: item.amadQ || 0,
        bhejanB: item.bhejanB || 0, bhejanH: item.bhejanH || 0, bhejanQ: item.bhejanQ || 0,
        closeB: item.closeB || 0, closeH: item.closeH || 0, closeQ: item.closeQ || 0,
        saleB: item.saleB || 0, saleH: item.saleH || 0, saleQ: item.saleQ || 0,
        rateB: item.rateB || 0, rateH: item.rateH || 0, rateQ: item.rateQ || 0,
        totalAmount: item.totalAmount || 0,
      })));
    }
    await ParchaDenomination.deleteOne({ _id: id });
    if (denominations) {
      await ParchaDenomination.create({
        _id: id, note500: Number(denominations.note500) || 0, note200: Number(denominations.note200) || 0,
        note100: Number(denominations.note100) || 0, note50: Number(denominations.note50) || 0,
        note20: Number(denominations.note20) || 0, note10: Number(denominations.note10) || 0,
        note5: Number(denominations.note5) || 0, coins: Number(denominations.coins) || 0,
      });
    }
    await CommissionTransaction.deleteMany({ parchaId: id });
    if (commTxs && commTxs.length > 0) {
      await CommissionTransaction.insertMany(commTxs.map((t: any) => ({
        _id: 'ct_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        parchaId: id, agentId: t.agentId,
        items: typeof t.items === 'string' ? t.items : JSON.stringify(t.items),
        totalAmount: Number(t.totalAmount) || 0, previousBalance: Number(t.previousBalance) || 0,
        amountPaid: Number(t.amountPaid) || 0, remainingBalance: Number(t.remainingBalance) || 0,
        createdAt: Date.now()
      })));
    }
    await createLog(req.user.id, `Updated Parcha (${status === 'locked' ? 'Submitted' : 'Draft'})`, {
      parchaId: id, date: existing.date, status: status || existing.status,
      totalSalesAmount, amountSubmitted, salesmen: finalSalesmanValue
    });
    res.json({ success: true });
  } catch(err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update parcha' });
  }
});

// Delete Parcha
router.delete('/:id', async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  try {
    const existing = await Parcha.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman') {
      if (existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
      if (existing.status === 'locked') return res.status(403).json({ error: 'Cannot delete locked parcha' });
    }
    await ParchaItem.deleteMany({ parchaId: id });
    await ParchaDenomination.deleteOne({ _id: id });
    await CommissionTransaction.deleteMany({ parchaId: id });
    await Parcha.deleteOne({ _id: id });
    await createLog(req.user.id, 'Deleted Parcha', { parchaId: id, date: existing.date, shopId: existing.shopId });
    res.json({ success: true });
  } catch(err) {
    res.status(500).json({ error: 'Failed to delete' });
  }
});
