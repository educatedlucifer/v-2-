import { Router } from 'express';
import { Product, Shop } from '../../db/models';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { v4 as uuidv4 } from 'uuid';

export const productsRouter = Router();

productsRouter.use(authenticate);

function mapProduct(p: any) {
  if (!p) return p;
  const { _id, __v, ...rest } = p;
  return { ...rest, id: _id };
}

// Get products for the current salesman's shop
productsRouter.get('/shop', async (req: AuthenticatedRequest, res) => {
  if (!req.user.shopId) {
    return res.status(400).json({ error: 'User is not assigned to a shop' });
  }
  const shop = await Shop.findById(req.user.shopId).lean();
  if (!shop) {
    return res.status(404).json({ error: 'Shop not found' });
  }
  const allProducts = await Product.find({ groupId: shop.groupId }).lean();
  res.json(allProducts.map(mapProduct));
});

// Get products by groupId
productsRouter.get('/:groupId', async (req: AuthenticatedRequest, res) => {
  const { groupId } = req.params;
  const allProducts = await Product.find({ groupId }).lean();
  res.json(allProducts.map(mapProduct));
});

// Update or create product (owner/admin only)
productsRouter.post('/', async (req: AuthenticatedRequest, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Only owners can manage products' });
  }

  const {
    id, groupId, category, name,
    priceBottle, priceHalf, priceQuarter,
    priceBottlePeti, priceHalfPeti, priceQuarterPeti
  } = req.body;

  if (id) {
    await Product.updateOne({ _id: id }, {
      $set: {
        category, name,
        priceBottle: priceBottle || 0,
        priceHalf: priceHalf || 0,
        priceQuarter: priceQuarter || 0,
        priceBottlePeti: priceBottlePeti || 0,
        priceHalfPeti: priceHalfPeti || 0,
        priceQuarterPeti: priceQuarterPeti || 0,
      }
    });
    const updated = await Product.findById(id).lean();
    return res.json(mapProduct(updated));
  } else {
    const newId = uuidv4();
    const created = await Product.create({
      _id: newId,
      groupId,
      category,
      name,
      priceBottle: priceBottle || 0,
      priceHalf: priceHalf || 0,
      priceQuarter: priceQuarter || 0,
      priceBottlePeti: priceBottlePeti || 0,
      priceHalfPeti: priceHalfPeti || 0,
      priceQuarterPeti: priceQuarterPeti || 0,
      createdAt: Date.now()
    });
    res.status(201).json(mapProduct(created.toObject()));
  }
});

// Delete product
productsRouter.delete('/:id', async (req: AuthenticatedRequest, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Only owners can manage products' });
  }
  const { id } = req.params;
  await Product.deleteOne({ _id: id });
  res.json({ success: true });
});
