// ============================================================
// SELF-CONTAINED api/index.ts — NO src/ imports
// All models, DB, middleware, routes inlined here
// ============================================================
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || '';
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-me';

const { Schema } = mongoose;

function getModel(name: string, schema: mongoose.Schema): mongoose.Model<any> {
  return mongoose.models[name] || mongoose.model(name, schema);
}

const User = getModel('User', new Schema({
  _id: { type: String, required: true },
  username: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'owner', 'salesman'], required: true },
  name: { type: String, required: true },
  phone: { type: String, default: null },
  ownerId: { type: String, default: null },
  shopId: { type: String, default: null },
  groupId: { type: String, default: null },
  status: { type: String, enum: ['active', 'banned'], default: 'active' },
  createdAt: { type: Number, required: true },
}));

const Group = getModel('Group', new Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  ownerId: { type: String, required: true },
  icon: { type: String, default: null },
  createdAt: { type: Number, required: true },
}));

const Shop = getModel('Shop', new Schema({
  _id: { type: String, required: true },
  groupId: { type: String, required: true },
  name: { type: String, required: true },
  location: { type: String, default: null },
  folderId: { type: String, default: null },
  createdAt: { type: Number, required: true },
}));

const Product = getModel('Product', new Schema({
  _id: { type: String, required: true },
  groupId: { type: String, required: true },
  category: { type: String, required: true, default: 'English' },
  name: { type: String, required: true },
  priceBottle: { type: Number, default: 0 },
  priceHalf: { type: Number, default: 0 },
  priceQuarter: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
}));

const Parcha = getModel('Parcha', new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  salesmanId: { type: String, required: true },
  date: { type: String, required: true },
  englishSales: { type: Number, default: 0 },
  beerSales: { type: Number, default: 0 },
  desiSales: { type: Number, default: 0 },
  totalSalesAmount: { type: Number, default: 0 },
  expenses: { type: Number, default: 0 },
  expensesDetail: { type: String, default: null },
  amountSubmitted: { type: Number, default: 0 },
  outstanding: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'locked'], default: 'draft' },
  lockedAt: { type: Number, default: null },
  pdfDriveFileId: { type: String, default: null },
  pdfDriveUrl: { type: String, default: null },
  uploadStatus: { type: String, enum: ['pending', 'uploading', 'uploaded', 'failed'], default: 'pending' },
  lastAttemptAt: { type: Number, default: null },
  retryCount: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
  updatedAt: { type: Number, required: true },
}));

const ParchaItem = getModel('ParchaItem', new Schema({
  _id: { type: String, required: true },
  parchaId: { type: String, required: true },
  productId: { type: String, default: null },
  category: { type: String, default: null },
  name: { type: String, required: true },
  openB: { type: Number, default: 0 }, openH: { type: Number, default: 0 }, openQ: { type: Number, default: 0 },
  amadB: { type: Number, default: 0 }, amadH: { type: Number, default: 0 }, amadQ: { type: Number, default: 0 },
  bhejanB: { type: Number, default: 0 }, bhejanH: { type: Number, default: 0 }, bhejanQ: { type: Number, default: 0 },
  closeB: { type: Number, default: 0 }, closeH: { type: Number, default: 0 }, closeQ: { type: Number, default: 0 },
  saleB: { type: Number, default: 0 }, saleH: { type: Number, default: 0 }, saleQ: { type: Number, default: 0 },
  rateB: { type: Number, default: 0 }, rateH: { type: Number, default: 0 }, rateQ: { type: Number, default: 0 },
  totalAmount: { type: Number, default: 0 },
}));

const Log = getModel('Log', new Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true },
  action: { type: String, required: true },
  details: { type: String, default: null },
  timestamp: { type: Number, required: true },
}));

const CommissionAgent = getModel('CommissionAgent', new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String, default: null },
  openingBalance: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
  updatedAt: { type: Number, default: null },
}));

const CommissionAgentRate = getModel('CommissionAgentRate', new Schema({
  _id: { type: String, required: true },
  agentId: { type: String, required: true },
  productId: { type: String, required: true },
  priceBottle: { type: Number, default: 0 },
  priceHalf: { type: Number, default: 0 },
  priceQuarter: { type: Number, default: 0 },
}));

const CommissionTransaction = getModel('CommissionTransaction', new Schema({
  _id: { type: String, required: true },
  parchaId: { type: String, required: true },
  agentId: { type: String, required: true },
  items: { type: String, required: true },
  totalAmount: { type: Number, default: 0 },
  previousBalance: { type: Number, default: 0 },
  amountPaid: { type: Number, default: 0 },
  remainingBalance: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
}));

const CommissionDirectPayment = getModel('CommissionDirectPayment', new Schema({
  _id: { type: String, required: true },
  agentId: { type: String, required: true },
  shopId: { type: String, required: true },
  amount: { type: Number, required: true },
  date: { type: String, required: true },
  note: { type: String, default: null },
  createdAt: { type: Number, required: true },
}));

// ===== AGENT DISPATCH MODEL =====
const AgentDispatch = getModel('AgentDispatch', new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  agentId: { type: String, required: true },
  date: { type: String, required: true },
  items: { type: String, required: true },
  totalAmount: { type: Number, default: 0 },
  previousBalance: { type: Number, default: 0 },
  amountPaid: { type: Number, default: 0 },
  remainingBalance: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
}));

const StockArrival = getModel('StockArrival', new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  date: { type: String, required: true },
  billDate: { type: String, default: null },
  parchaDate: { type: String, default: null },
  productId: { type: String, required: true },
  qtyB: { type: Number, default: 0 },
  qtyH: { type: Number, default: 0 },
  qtyQ: { type: Number, default: 0 },
  receiptDetails: { type: String, default: null },
  amadInjectedParchaId: { type: String, default: null },
  createdAt: { type: Number, required: true },
}));

// ===== SHREE SHESH MODEL =====
const ShreeShesh = getModel('ShreeShesh', new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  date: { type: String, required: true },
  entryType: { type: String, enum: ['base', 'daily'], default: 'base' },
  baseAmount: { type: Number, default: 0 },
  parchaValue: { type: Number, default: 0 },
  circleValue: { type: Number, default: 0 },
  kharcha: { type: Number, default: 0 },
  shreeshesh: { type: Number, default: 0 },
  note: { type: String, default: null },
  createdAt: { type: Number, required: true },
  updatedAt: { type: Number, required: true },
}));

// ===== SHOP EXPENSE MODEL =====
const ShopExpense = getModel('ShopExpense', new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  date: { type: String, required: true },
  name: { type: String, required: true },
  amount: { type: Number, required: true },
  note: { type: String, default: null },
  createdAt: { type: Number, required: true },
  updatedAt: { type: Number, required: true },
}));

// ===========================
// DB CONNECTION
// ===========================
let isConnected = false;

async function cleanupStaleIndexes() {
  try {
    const db = mongoose.connection.db;
    if (!db) return;
    const usersCollection = db.collection('users');
    const userIndexes = await usersCollection.indexes();
    for (const idx of userIndexes) {
      if (['email_1'].includes(idx.name)) {
        await usersCollection.dropIndex(idx.name);
      }
    }
    const productsCollection = db.collection('products');
    const productIndexes = await productsCollection.indexes();
    for (const idx of productIndexes) {
      if (['sku_1'].includes(idx.name)) {
        await productsCollection.dropIndex(idx.name);
      }
    }
  } catch (err) {
    console.warn('Index cleanup warning (non-fatal):', err);
  }
}

async function connectDB() {
  if (isConnected && mongoose.connection.readyState === 1) return;
  mongoose.set('strictQuery', false);
  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 30000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
  });
  isConnected = true;
  console.log('✅ Connected to MongoDB');
  await cleanupStaleIndexes();
}
mongoose.connection.on('disconnected', () => { isConnected = false; });

// ===========================
// AUTH MIDDLEWARE
// ===========================
export interface AuthenticatedRequest extends Request {
  user?: any;
}

const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'No token provided' });
  const token = authHeader.split(' ')[1];
  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id).lean();
    if (!user) return res.status(401).json({ error: 'User not found' });
    if ((user as any).status === 'banned') return res.status(403).json({ error: 'Account is banned' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const requireRole = (roles: string[]) => (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
  next();
};

async function createLog(userId: string, action: string, details?: any) {
  try {
    await Log.create({ _id: 'log_' + uuidv4(), userId, action, details: details ? JSON.stringify(details) : null, timestamp: Date.now() });
  } catch (err) {
    console.error('Failed to create log:', err);
  }
}

function mapId(doc: any) {
  if (!doc) return doc;
  const { _id, __v, ...rest } = doc;
  return { ...rest, id: _id };
}
function mapUser(u: any) {
  if (!u) return u;
  const { _id, passwordHash, __v, ...rest } = u;
  return { ...rest, id: _id };
}

async function injectPendingAmadIntoParchaItems(parchaId: string, shopId: string, parchaDate: string) {
  try {
    const pendingArrivals = await StockArrival.find({
      shopId,
      parchaDate,
      amadInjectedParchaId: null
    }).lean();

    if (!pendingArrivals.length) return;

    const amadByProduct: Record<string, { qtyB: number; qtyH: number; qtyQ: number }> = {};
    const arrivalIds: string[] = [];
    for (const arr of pendingArrivals as any[]) {
      arrivalIds.push(arr._id);
      if (!amadByProduct[arr.productId]) amadByProduct[arr.productId] = { qtyB: 0, qtyH: 0, qtyQ: 0 };
      amadByProduct[arr.productId].qtyB += arr.qtyB || 0;
      amadByProduct[arr.productId].qtyH += arr.qtyH || 0;
      amadByProduct[arr.productId].qtyQ += arr.qtyQ || 0;
    }

    for (const [productId, qty] of Object.entries(amadByProduct)) {
      await ParchaItem.updateMany(
        { parchaId, productId },
        { $inc: { amadB: qty.qtyB, amadH: qty.qtyH, amadQ: qty.qtyQ } }
      );
    }

    await StockArrival.updateMany(
      { _id: { $in: arrivalIds } },
      { $set: { amadInjectedParchaId: parchaId } }
    );
  } catch (err) {
    console.error('injectPendingAmad error (non-fatal):', err);
  }
}

// ===========================
// EXPRESS APP
// ===========================
const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));

app.use(async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('DB connect failed:', err);
    res.status(500).json({ error: 'Database connection failed' });
  }
});

// ===========================
// AUTH ROUTES
// ===========================
const authRouter = express.Router();

authRouter.post('/login', async (req: Request, res: Response) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username }).lean();
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    if ((user as any).status === 'banned') return res.status(403).json({ error: 'Account is banned' });
    const valid = await bcrypt.compare(password, (user as any).passwordHash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: (user as any)._id, role: (user as any).role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: mapUser(user) });
  } catch (err) {
    res.status(500).json({ error: 'Login failed' });
  }
});

authRouter.post('/seed', async (_req: Request, res: Response) => {
  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || 'Admin';
  if (!adminUsername || !adminPassword) return res.status(500).json({ error: 'ADMIN_USERNAME and ADMIN_PASSWORD env variables are required' });
  try {
    const existing = await User.findOne({ username: adminUsername }).lean();
    if (existing) return res.json({ message: 'Superadmin already exists', user: mapUser(existing) });
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const admin = await User.create({ _id: 'usr_superadmin', username: adminUsername, passwordHash, role: 'admin', name: adminName, phone: null, createdAt: Date.now() });
    res.json({ message: 'Superadmin created successfully', user: mapUser(admin.toObject()) });
  } catch (err: any) {
    res.status(500).json({ error: 'Seed failed: ' + err.message });
  }
});

authRouter.post('/reset-admin', async (_req: Request, res: Response) => {
  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || 'Admin';
  if (!adminUsername || !adminPassword) return res.status(500).json({ error: 'ADMIN_USERNAME and ADMIN_PASSWORD env variables are required' });
  try {
    await User.deleteMany({ username: adminUsername });
    await User.deleteMany({ _id: 'usr_superadmin' });
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const admin = await User.create({ _id: 'usr_superadmin_' + Date.now(), username: adminUsername, passwordHash, role: 'admin', name: adminName, phone: null, createdAt: Date.now() });
    res.json({ message: '✅ Superadmin reset successfully!', user: mapUser(admin.toObject()) });
  } catch (err: any) {
    res.status(500).json({ error: 'Reset failed: ' + err.message });
  }
});

// ===========================
// USERS ROUTES
// ===========================
const usersRouter = express.Router();
usersRouter.use(authenticate);

usersRouter.get('/me', (req: AuthenticatedRequest, res: Response) => {
  const { passwordHash, ...safe } = req.user;
  res.json(safe);
});

usersRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  let filter: any = {};
  if (req.user.role === 'owner') filter = { ownerId: req.user._id };
  else if (req.user.role === 'salesman') filter = { shopId: req.user.shopId };
  const all = await User.find(filter, { passwordHash: 0, __v: 0 }).lean();
  res.json(all.map(u => { const { _id, ...rest } = u; return { ...rest, id: _id }; }));
});

usersRouter.post('/owner', requireRole(['admin']), async (req: AuthenticatedRequest, res: Response) => {
  const { username, password, name, phone } = req.body;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ _id: 'usr_' + uuidv4(), username, passwordHash, role: 'owner', name, phone, createdAt: Date.now() });
    await createLog(req.user._id, 'Created Owner', { username, name });
    res.json(mapUser(user.toObject()));
  } catch (err: any) {
    if (err.code === 11000) return res.status(400).json({ error: 'Username already exists' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

usersRouter.post('/salesman', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  const { username, password, name, phone, shopId } = req.body;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ _id: 'usr_' + uuidv4(), username, passwordHash, role: 'salesman', name, phone, shopId, ownerId: req.user._id, createdAt: Date.now() });
    await createLog(req.user._id, 'Created Salesman', { username, name, shopId });
    res.json(mapUser(user.toObject()));
  } catch (err: any) {
    if (err.code === 11000) return res.status(400).json({ error: 'Username already exists' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

usersRouter.put('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { name, phone, shopId, status, password } = req.body;
  try {
    const existing = await User.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'User not found' });
    if (req.user.role === 'owner' && (existing as any).ownerId !== req.user._id) return res.status(403).json({ error: 'Unauthorized' });
    const updates: any = { name, phone, shopId, status };
    if (password?.trim()) updates.passwordHash = await bcrypt.hash(password, 10);
    await User.updateOne({ _id: id }, { $set: updates });
    const updated = await User.findById(id, { passwordHash: 0, __v: 0 }).lean();
    let actName = 'Updated User Details';
    if (status !== (existing as any).status) actName = status === 'banned' ? 'Banned Salesman' : 'Activated Salesman';
    await createLog(req.user._id, actName, { targetUserId: id });
    res.json(mapUser(updated));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

usersRouter.delete('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  try {
    const existing = await User.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'User not found' });
    if (req.user.role === 'owner' && (existing as any).ownerId !== req.user._id) return res.status(403).json({ error: 'Unauthorized' });
    await User.deleteOne({ _id: id });
    await createLog(req.user._id, 'Deleted User', { targetUserId: id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===========================
// GROUPS ROUTES
// ===========================
const groupsRouter = express.Router();
groupsRouter.use(authenticate);

groupsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  if (req.user.role === 'admin') return res.json((await Group.find({}).lean()).map(mapId));
  if (req.user.role === 'owner') return res.json((await Group.find({ ownerId: req.user._id }).lean()).map(mapId));
  return res.status(403).json({ error: 'Forbidden' });
});

groupsRouter.post('/', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  const { name, icon } = req.body;
  try {
    const g = await Group.create({ _id: 'grp_' + uuidv4(), name, icon, ownerId: req.user.role === 'owner' ? req.user._id : req.body.ownerId, createdAt: Date.now() });
    res.json(mapId(g.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

groupsRouter.put('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await Group.findByIdAndUpdate(req.params.id, { $set: { name: req.body.name } }, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: 'Group not found' });
    res.json(mapId(updated));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

groupsRouter.delete('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    await Group.deleteOne({ _id: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===========================
// SHOPS ROUTES
// ===========================
const shopsRouter = express.Router();
shopsRouter.use(authenticate);

shopsRouter.get('/', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    res.json((await Shop.find({}).lean()).map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

shopsRouter.post('/', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  const { groupId, name, location } = req.body;
  try {
    const s = await Shop.create({ _id: 'shp_' + uuidv4(), groupId, name, location, createdAt: Date.now() });
    res.json(mapId(s.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

shopsRouter.put('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await Shop.findByIdAndUpdate(req.params.id, { $set: { name: req.body.name, location: req.body.location } }, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: 'Shop not found' });
    res.json(mapId(updated));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

shopsRouter.delete('/:id', requireRole(['owner', 'admin']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    await Shop.deleteOne({ _id: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===========================
// PRODUCTS ROUTES
// ===========================
const productsRouter = express.Router();
productsRouter.use(authenticate);

productsRouter.get('/shop', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user.shopId) return res.status(400).json({ error: 'User is not assigned to a shop' });
    const shop = await Shop.findById(req.user.shopId).lean();
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    res.json((await Product.find({ groupId: (shop as any).groupId }).lean()).map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

productsRouter.get('/:groupId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    res.json((await Product.find({ groupId: req.params.groupId }).lean()).map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

productsRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  if (!['admin', 'owner'].includes(req.user.role)) return res.status(403).json({ error: 'Only owners can manage products' });
  const { id, groupId, category, name, priceBottle, priceHalf, priceQuarter } = req.body;
  try {
    if (id) {
      await Product.updateOne({ _id: id }, { $set: { category, name, priceBottle, priceHalf, priceQuarter } });
      return res.json(mapId(await Product.findById(id).lean()));
    }
    const p = await Product.create({ _id: uuidv4(), groupId, category, name, priceBottle: priceBottle || 0, priceHalf: priceHalf || 0, priceQuarter: priceQuarter || 0, createdAt: Date.now() });
    res.status(201).json(mapId(p.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

productsRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  if (!['admin', 'owner'].includes(req.user.role)) return res.status(403).json({ error: 'Only owners can manage products' });
  try {
    await Product.deleteOne({ _id: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===========================
// LOGS ROUTES
// ===========================
const logsRouter = express.Router();
logsRouter.use(authenticate);
logsRouter.use(requireRole(['owner', 'admin']));

logsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    let logDocs: any[];
    if (req.user.role === 'admin') {
      logDocs = await Log.find({}).sort({ timestamp: -1 }).lean();
    } else {
      const ownedUsers = await User.find({ ownerId: req.user._id }, { _id: 1 }).lean();
      const ownedIds = ownedUsers.map((u: any) => u._id);
      logDocs = await Log.find({ $or: [{ userId: req.user._id }, { userId: { $in: ownedIds } }] }).sort({ timestamp: -1 }).lean();
    }
    const userIds = [...new Set(logDocs.map((l: any) => l.userId))];
    const userDocs = await User.find({ _id: { $in: userIds } }, { _id: 1, name: 1, role: 1, username: 1 }).lean();
    const userMap = new Map(userDocs.map((u: any) => [u._id, u]));
    res.json(logDocs.map((l: any) => {
      const u: any = userMap.get(l.userId);
      const { _id, __v, ...rest } = l;
      return { ...rest, id: _id, userName: u?.name || null, userRole: u?.role || null, userUsername: u?.username || null };
    }));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
});

// ===========================
// PARCHAS ROUTES
// ===========================
const parchasRouter = express.Router();
parchasRouter.use(authenticate);

parchasRouter.get('/commission/agents', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId : (req.query.shopId as string);
    if (!shopId) return res.status(400).json({ error: 'shopId is required' });
    res.json((await CommissionAgent.find({ shopId }).lean()).map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch commission agents' });
  }
});

parchasRouter.post('/commission/agents', async (req: AuthenticatedRequest, res: Response) => {
  const { name, phone, shopId, openingBalance } = req.body;
  try {
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId : shopId;
    if (!finalShopId) return res.status(400).json({ error: 'shopId is required' });
    const agent = await CommissionAgent.create({ _id: 'agt_' + uuidv4(), shopId: finalShopId, name, phone: phone || null, openingBalance: Number(openingBalance) || 0, createdAt: Date.now() });
    res.json(mapId(agent.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Failed to create commission agent' });
  }
});

parchasRouter.put('/commission/agents/:agentId', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId } = req.params;
  const { name, phone, openingBalance } = req.body;
  try {
    const existing: any = await CommissionAgent.findById(agentId).lean();
    if (!existing) return res.status(404).json({ error: 'Agent not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    await CommissionAgent.updateOne({ _id: agentId }, { $set: { name: name || existing.name, phone: phone !== undefined ? phone : existing.phone, openingBalance: openingBalance !== undefined ? Number(openingBalance) : (existing.openingBalance || 0), updatedAt: Date.now() } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update agent' });
  }
});

parchasRouter.delete('/commission/agents/:agentId', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId } = req.params;
  try {
    const existing: any = await CommissionAgent.findById(agentId).lean();
    if (!existing) return res.status(404).json({ error: 'Agent not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    await CommissionAgent.deleteOne({ _id: agentId });
    await CommissionAgentRate.deleteMany({ agentId });
    await CommissionTransaction.deleteMany({ agentId });
    await CommissionDirectPayment.deleteMany({ agentId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete agent' });
  }
});

parchasRouter.get('/commission/rates/:agentId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    res.json((await CommissionAgentRate.find({ agentId: req.params.agentId }).lean()).map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch personalized rates' });
  }
});

parchasRouter.post('/commission/rates/:agentId', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId } = req.params;
  const { rates } = req.body;
  try {
    await CommissionAgentRate.deleteMany({ agentId });
    if (rates?.length > 0) {
      await CommissionAgentRate.insertMany(rates.map((r: any) => ({ _id: 'rt_' + uuidv4(), agentId, productId: r.productId, priceBottle: Number(r.priceBottle) || 0, priceHalf: Number(r.priceHalf) || 0, priceQuarter: Number(r.priceQuarter) || 0 })));
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save personalized rates' });
  }
});

parchasRouter.get('/commission/current-balance/:agentId', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId } = req.params;
  try {
    const agent: any = await CommissionAgent.findById(agentId).lean();
    const openingBalance = agent ? (agent.openingBalance || 0) : 0;
    const txs = await CommissionTransaction.find({ agentId }).lean();
    const payments = await CommissionDirectPayment.find({ agentId }).lean();
    const parchaIds = [...new Set(txs.map((t: any) => t.parchaId))];
    const parchaList = await Parcha.find({ _id: { $in: parchaIds } }).lean();
    const parchaMap = new Map(parchaList.map((p: any) => [p._id, p]));
    type Event = { date: string; createdAt: number; type: 'tx' | 'payment'; amount: number; remainingBalance?: number; amountPaid?: number; totalAmount?: number; previousBalance?: number };
    const events: Event[] = [
      ...txs.map((t: any) => ({
        date: (parchaMap.get(t.parchaId) as any)?.date || '',
        createdAt: t.createdAt || 0,
        type: 'tx' as const,
        amount: t.totalAmount || 0,
        amountPaid: t.amountPaid || 0,
        totalAmount: t.totalAmount || 0,
        previousBalance: t.previousBalance || 0,
        remainingBalance: t.remainingBalance || 0,
      })),
      ...payments.map((p: any) => ({
        date: p.date || '',
        createdAt: p.createdAt || 0,
        type: 'payment' as const,
        amount: p.amount || 0,
      })),
    ].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    let balance = openingBalance;
    for (const ev of events) {
      if (ev.type === 'tx') {
        balance = balance + (ev.totalAmount || 0) - (ev.amountPaid || 0);
      } else {
        balance = Math.max(0, balance - ev.amount);
      }
    }
    res.json({ currentBalance: balance });
  } catch (err) {
    res.json({ currentBalance: 0 });
  }
});

parchasRouter.get('/commission/previous-balance/:agentId', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId } = req.params;
  const beforeDate = (req.query.beforeDate as string) || '9999-12-31';
  try {
    const agent: any = await CommissionAgent.findById(agentId).lean();
    const openingBalance = agent ? (agent.openingBalance || 0) : 0;
    const txs = await CommissionTransaction.find({ agentId }).lean();
    const payments = await CommissionDirectPayment.find({ agentId }).lean();
    const parchaIds = [...new Set(txs.map((t: any) => t.parchaId))];
    const parchaList = await Parcha.find({ _id: { $in: parchaIds } }).lean();
    const parchaMap = new Map(parchaList.map((p: any) => [p._id, p]));
    type Event = { date: string; createdAt: number; type: 'tx' | 'payment'; totalAmount?: number; amountPaid?: number; amount?: number };
    const events: Event[] = [
      ...txs.map((t: any) => ({
        date: (parchaMap.get(t.parchaId) as any)?.date || '',
        createdAt: t.createdAt || 0,
        type: 'tx' as const,
        totalAmount: t.totalAmount || 0,
        amountPaid: t.amountPaid || 0,
      })),
      ...payments.map((p: any) => ({
        date: p.date || '',
        createdAt: p.createdAt || 0,
        type: 'payment' as const,
        amount: p.amount || 0,
      })),
    ]
      .filter(ev => ev.date < beforeDate)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    let balance = openingBalance;
    for (const ev of events) {
      if (ev.type === 'tx') {
        balance = balance + (ev.totalAmount || 0) - (ev.amountPaid || 0);
      } else {
        balance = Math.max(0, balance - (ev.amount || 0));
      }
    }
    res.json({ previousBalance: balance });
  } catch (err) {
    res.json({ previousBalance: 0 });
  }
});

parchasRouter.get('/commission/history/:agentId', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId } = req.params;
  try {
    const agent: any = await CommissionAgent.findById(agentId).lean();
    if (!agent) return res.status(404).json({ error: 'Agent not found' });
    const openingBalance = agent.openingBalance || 0;
    const txs = await CommissionTransaction.find({ agentId }).lean();
    const parchaIds = [...new Set(txs.map((t: any) => t.parchaId))];
    const parchaList = await Parcha.find({ _id: { $in: parchaIds } }).lean();
    const parchaMap = new Map(parchaList.map((p: any) => [p._id, p]));
    const payments = await CommissionDirectPayment.find({ agentId }).lean();
    const entries: any[] = [
      ...txs.map((t: any) => {
        const parcha: any = parchaMap.get(t.parchaId);
        return {
          id: t._id,
          entryType: 'parcha_tx',
          date: parcha?.date || '',
          parchaId: t.parchaId,
          items: typeof t.items === 'string' ? JSON.parse(t.items) : (t.items || []),
          totalAmount: t.totalAmount || 0,
          previousBalance: t.previousBalance || 0,
          amountPaid: t.amountPaid || 0,
          remainingBalance: t.remainingBalance || 0,
          createdAt: t.createdAt || 0,
        };
      }),
      ...payments.map((p: any) => ({
        id: p._id,
        entryType: 'direct_payment',
        date: p.date || '',
        amount: p.amount || 0,
        note: p.note || null,
        createdAt: p.createdAt || 0,
      })),
    ].sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || 0) - (b.createdAt || 0));
    res.json({ agentId, agentName: agent.name, openingBalance, entries });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

parchasRouter.post('/commission/direct-payment', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId, amount, date, note, shopId } = req.body;
  try {
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId : shopId;
    if (!agentId || !amount || !date) return res.status(400).json({ error: 'agentId, amount, date required' });
    const payment = await CommissionDirectPayment.create({
      _id: 'pay_' + uuidv4(),
      agentId,
      shopId: finalShopId,
      amount: Number(amount),
      date,
      note: note || null,
      createdAt: Date.now(),
    });
    await createLog(req.user._id, 'Commission Direct Payment', { agentId, amount, date });
    res.json(mapId(payment.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Failed to save direct payment' });
  }
});

parchasRouter.delete('/commission/direct-payment/:paymentId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    await CommissionDirectPayment.deleteOne({ _id: req.params.paymentId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete payment' });
  }
});

// ===========================
// AGENT DISPATCH ROUTES
// ===========================

parchasRouter.get('/commission/agent-dispatch', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId : (req.query.shopId as string);
    if (!shopId) return res.status(400).json({ error: 'shopId required' });
    const dispatches = await AgentDispatch.find({ shopId }).sort({ date: -1, createdAt: -1 }).lean();
    const agentIds = [...new Set(dispatches.map((d: any) => d.agentId))];
    const agents = await CommissionAgent.find({ _id: { $in: agentIds } }).lean();
    const agentMap = new Map(agents.map((a: any) => [a._id, (a as any).name]));
    res.json(dispatches.map((d: any) => ({
      ...mapId(d),
      agentName: agentMap.get(d.agentId) || d.agentId,
      items: typeof d.items === 'string' ? JSON.parse(d.items) : d.items,
    })));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch agent dispatches' });
  }
});

parchasRouter.post('/commission/agent-dispatch', async (req: AuthenticatedRequest, res: Response) => {
  const { agentId, date, shopId, items, totalAmount, previousBalance, amountPaid, remainingBalance } = req.body;
  try {
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId : shopId;
    if (!agentId || !date || !finalShopId) return res.status(400).json({ error: 'agentId, date, shopId required' });
    await AgentDispatch.deleteOne({ shopId: finalShopId, agentId, date });
    const dispatch = await AgentDispatch.create({
      _id: 'adp_' + uuidv4(),
      shopId: finalShopId,
      agentId,
      date,
      items: typeof items === 'string' ? items : JSON.stringify(items || []),
      totalAmount: Number(totalAmount) || 0,
      previousBalance: Number(previousBalance) || 0,
      amountPaid: Number(amountPaid) || 0,
      remainingBalance: Number(remainingBalance) || 0,
      createdAt: Date.now(),
    });
    await createLog(req.user._id, 'Agent Dispatch Saved', { agentId, date, shopId: finalShopId, totalAmount });
    res.json(mapId(dispatch.toObject()));
  } catch (err) {
    console.error('agent-dispatch save error:', err);
    res.status(500).json({ error: 'Failed to save agent dispatch' });
  }
});

parchasRouter.delete('/commission/agent-dispatch/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing: any = await AgentDispatch.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Dispatch not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    await AgentDispatch.deleteOne({ _id: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete dispatch' });
  }
});

parchasRouter.get('/check-duplicate', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId : (req.query.shopId as string);
    const date = req.query.date as string;
    if (!shopId || !date) return res.status(400).json({ error: 'shopId and date are required' });
    const existing = await Parcha.findOne({ shopId, date }).lean();
    res.json({ exists: !!existing, parchaId: existing ? existing._id : null, status: existing ? (existing as any).status : null });
  } catch (err) {
    res.status(500).json({ error: 'Failed to check' });
  }
});

parchasRouter.get('/stock-arrivals/pending-amad', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId : (req.query.shopId as string);
    const parchaDate = req.query.parchaDate as string;
    if (!shopId || !parchaDate) return res.status(400).json({ error: 'shopId and parchaDate required' });
    const arrivals = await StockArrival.find({ shopId, parchaDate, amadInjectedParchaId: null }).lean();
    const byProduct: Record<string, { qtyB: number; qtyH: number; qtyQ: number }> = {};
    for (const a of arrivals as any[]) {
      if (!byProduct[a.productId]) byProduct[a.productId] = { qtyB: 0, qtyH: 0, qtyQ: 0 };
      byProduct[a.productId].qtyB += a.qtyB || 0;
      byProduct[a.productId].qtyH += a.qtyH || 0;
      byProduct[a.productId].qtyQ += a.qtyQ || 0;
    }
    res.json({ totalItems: arrivals.length, byProduct });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch pending amad' });
  }
});

parchasRouter.get('/stock-arrivals/list', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId : (req.query.shopId as string);
    if (!shopId) return res.status(400).json({ error: 'shopId is required' });
    const filter: any = { shopId };
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = req.query.from;
      if (req.query.to) filter.date.$lte = req.query.to;
    }
    if (req.query.productId) filter.productId = req.query.productId;
    res.json((await StockArrival.find(filter).sort({ date: -1, createdAt: -1 }).lean()).map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stock arrivals' });
  }
});

parchasRouter.post('/stock-arrivals/new', async (req: AuthenticatedRequest, res: Response) => {
  const { date, billDate, parchaDate, productId, qtyB, qtyH, qtyQ, receiptDetails, shopId } = req.body;
  try {
    const finalShopId = req.user.shopId || shopId;
    if (!finalShopId) return res.status(400).json({ error: 'shopId is required' });
    const a = await StockArrival.create({
      _id: 'arr_' + uuidv4(),
      shopId: finalShopId,
      date,
      billDate: billDate || null,
      parchaDate: parchaDate || null,
      productId,
      qtyB: Number(qtyB) || 0,
      qtyH: Number(qtyH) || 0,
      qtyQ: Number(qtyQ) || 0,
      receiptDetails,
      amadInjectedParchaId: null,
      createdAt: Date.now()
    });
    await createLog(req.user._id, 'Recorded Stock Arrival', { arrivalId: a._id, date, billDate, parchaDate, productId, shopId: finalShopId });
    res.json(mapId(a.toObject()));
  } catch (err) {
    res.status(500).json({ error: 'Failed to record stock arrival' });
  }
});

parchasRouter.put('/stock-arrivals/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing: any = await StockArrival.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    const { date, billDate, qtyB, qtyH, qtyQ, receiptDetails } = req.body;
    await StockArrival.updateOne({ _id: req.params.id }, { $set: { date, billDate, qtyB: Number(qtyB) || 0, qtyH: Number(qtyH) || 0, qtyQ: Number(qtyQ) || 0, receiptDetails } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update stock arrival' });
  }
});

parchasRouter.delete('/stock-arrivals/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing = await StockArrival.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman' && (existing as any).shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    await StockArrival.deleteOne({ _id: req.params.id });
    await createLog(req.user._id, 'Deleted Stock Arrival', { arrivalId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete stock arrival' });
  }
});

parchasRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const filter: any = req.user.role === 'salesman' ? { shopId: req.user.shopId } : {};
    res.json((await Parcha.find(filter).sort({ createdAt: -1 }).lean()).map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch parchas' });
  }
});

parchasRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const { shopId, date, englishSales, beerSales, desiSales, totalSalesAmount, expenses, expensesDetail, amountSubmitted, outstanding, status, items, salesmanId, commissionTransactions: commTxs } = req.body;
  try {
    const finalSalesmanValue = salesmanId ? (typeof salesmanId === 'string' ? salesmanId : JSON.stringify(salesmanId)) : req.user._id;
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId : shopId;
    const parchaId = 'prc_' + uuidv4();
    const p = await Parcha.create({
      _id: parchaId,
      shopId: finalShopId,
      salesmanId: finalSalesmanValue,
      date,
      englishSales, beerSales, desiSales, totalSalesAmount,
      expenses,
      expensesDetail: expensesDetail ? JSON.stringify(expensesDetail) : null,
      amountSubmitted, outstanding,
      status: status || 'draft',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    if (items?.length > 0) {
      await ParchaItem.insertMany(items.map((item: any) => ({
        _id: 'itm_' + uuidv4(), parchaId,
        productId: item.productId, category: item.category, name: item.name,
        openB: item.openB || 0, openH: item.openH || 0, openQ: item.openQ || 0,
        amadB: item.amadB || 0, amadH: item.amadH || 0, amadQ: item.amadQ || 0,
        bhejanB: item.bhejanB || 0, bhejanH: item.bhejanH || 0, bhejanQ: item.bhejanQ || 0,
        closeB: item.closeB || 0, closeH: item.closeH || 0, closeQ: item.closeQ || 0,
        saleB: item.saleB || 0, saleH: item.saleH || 0, saleQ: item.saleQ || 0,
        rateB: item.rateB || 0, rateH: item.rateH || 0, rateQ: item.rateQ || 0,
        totalAmount: item.totalAmount || 0
      })));
    }
    if (commTxs?.length > 0) {
      await CommissionTransaction.insertMany(commTxs.map((t: any) => ({
        _id: 'ct_' + uuidv4(), parchaId,
        agentId: t.agentId,
        items: typeof t.items === 'string' ? t.items : JSON.stringify(t.items),
        totalAmount: Number(t.totalAmount) || 0,
        previousBalance: Number(t.previousBalance) || 0,
        amountPaid: Number(t.amountPaid) || 0,
        remainingBalance: Number(t.remainingBalance) || 0,
        createdAt: Date.now()
      })));
    }
    if (finalShopId && date) {
      await injectPendingAmadIntoParchaItems(parchaId, finalShopId, date);
    }
    await createLog(req.user._id, `Created Parcha (${status === 'locked' ? 'Submitted' : 'Draft'})`, { parchaId, date, shopId: finalShopId, totalSalesAmount, amountSubmitted, outstanding });
    res.json(mapId(p.toObject()));
  } catch (err) {
    console.error('Create parcha error:', err);
    res.status(500).json({ error: 'Failed to create Parcha' });
  }
});

parchasRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parcha: any = await Parcha.findById(req.params.id).lean();
    if (!parcha) return res.status(404).json({ error: 'Parcha not found' });
    if (req.user.role === 'salesman' && parcha.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    const items = await ParchaItem.find({ parchaId: req.params.id }).lean();
    const ctList = await CommissionTransaction.find({ parchaId: req.params.id }).lean();
    const commissionTransactions = ctList.map((t: any) => ({ ...mapId(t), items: typeof t.items === 'string' ? JSON.parse(t.items) : t.items }));
    let expensesDetail: any[] = [];
    if (parcha.expensesDetail) {
      try { expensesDetail = JSON.parse(parcha.expensesDetail); } catch { expensesDetail = []; }
    }
    if (expensesDetail.length === 0 && parcha.expenses > 0) {
      expensesDetail = [{ description: 'दुकान खर्च', amount: parcha.expenses }];
    }
    res.json({ ...mapId(parcha), items: items.map(mapId), expensesDetail, commissionTransactions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch parcha' });
  }
});

parchasRouter.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { englishSales, beerSales, desiSales, totalSalesAmount, expenses, expensesDetail, amountSubmitted, outstanding, status, items, salesmanId, commissionTransactions: commTxs } = req.body;
  try {
    const existing: any = await Parcha.findById(id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman') {
      if (existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
      if (existing.status === 'locked') return res.status(403).json({ error: 'Cannot modify locked parcha' });
    }
    const finalSalesmanValue = salesmanId ? (typeof salesmanId === 'string' ? salesmanId : JSON.stringify(salesmanId)) : existing.salesmanId;
    await Parcha.updateOne({ _id: id }, { $set: {
      salesmanId: finalSalesmanValue,
      englishSales, beerSales, desiSales, totalSalesAmount,
      expenses,
      expensesDetail: expensesDetail ? JSON.stringify(expensesDetail) : null,
      amountSubmitted, outstanding,
      status: status || existing.status,
      updatedAt: Date.now()
    }});
    await ParchaItem.deleteMany({ parchaId: id });
    if (items?.length > 0) {
      await ParchaItem.insertMany(items.map((item: any) => ({
        _id: 'itm_' + uuidv4(), parchaId: id,
        productId: item.productId, category: item.category, name: item.name,
        openB: item.openB || 0, openH: item.openH || 0, openQ: item.openQ || 0,
        amadB: item.amadB || 0, amadH: item.amadH || 0, amadQ: item.amadQ || 0,
        bhejanB: item.bhejanB || 0, bhejanH: item.bhejanH || 0, bhejanQ: item.bhejanQ || 0,
        closeB: item.closeB || 0, closeH: item.closeH || 0, closeQ: item.closeQ || 0,
        saleB: item.saleB || 0, saleH: item.saleH || 0, saleQ: item.saleQ || 0,
        rateB: item.rateB || 0, rateH: item.rateH || 0, rateQ: item.rateQ || 0,
        totalAmount: item.totalAmount || 0
      })));
    }
    await CommissionTransaction.deleteMany({ parchaId: id });
    if (commTxs?.length > 0) {
      await CommissionTransaction.insertMany(commTxs.map((t: any) => ({
        _id: 'ct_' + uuidv4(), parchaId: id,
        agentId: t.agentId,
        items: typeof t.items === 'string' ? t.items : JSON.stringify(t.items),
        totalAmount: Number(t.totalAmount) || 0,
        previousBalance: Number(t.previousBalance) || 0,
        amountPaid: Number(t.amountPaid) || 0,
        remainingBalance: Number(t.remainingBalance) || 0,
        createdAt: Date.now()
      })));
    }
    await createLog(req.user._id, `Updated Parcha (${status === 'locked' ? 'Submitted' : 'Draft'})`, { parchaId: id });
    res.json({ success: true });
  } catch (err) {
    console.error('Update parcha error:', err);
    res.status(500).json({ error: 'Failed to update parcha' });
  }
});

parchasRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing: any = await Parcha.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'salesman') {
      if (existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
      if (existing.status === 'locked') return res.status(403).json({ error: 'Cannot delete locked parcha' });
    }
    await ParchaItem.deleteMany({ parchaId: req.params.id });
    await CommissionTransaction.deleteMany({ parchaId: req.params.id });
    await Parcha.deleteOne({ _id: req.params.id });
    await createLog(req.user._id, 'Deleted Parcha', { parchaId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// ===========================
// SHREE SHESH ROUTES
// ===========================
const shreeSheshRouter = express.Router();
shreeSheshRouter.use(authenticate);

shreeSheshRouter.post('/base', async (req: AuthenticatedRequest, res: Response) => {
  const { shopId, date, baseAmount, note } = req.body;
  if (!shopId || !date || baseAmount === undefined) {
    return res.status(400).json({ error: 'shopId, date, baseAmount required' });
  }
  try {
    const existing: any = await ShreeShesh.findOne({ shopId, entryType: 'base' }).lean();
    if (existing) {
      await ShreeShesh.updateOne({ _id: existing._id }, {
        $set: { date, baseAmount: Number(baseAmount), note: note || null, updatedAt: Date.now() }
      });
      const updated = await ShreeShesh.findOne({ shopId, entryType: 'base' }).lean();
      return res.json(mapId(updated));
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
    res.json(mapId(entry.toObject()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to set base Shree Shesh' });
  }
});

shreeSheshRouter.get('/ledger/:shopId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { shopId } = req.params;
    const baseEntry: any = await ShreeShesh.findOne({ shopId, entryType: 'base' }).lean();
    if (!baseEntry) {
      return res.json({ baseEntry: null, ledger: [], currentShreeShesh: 0 });
    }

    const parchas = await Parcha.find({ shopId, date: { $gte: baseEntry.date } })
      .sort({ date: 1 })
      .lean();

    const parchaIds = parchas.map((p: any) => p._id);
    const commTxs = await CommissionTransaction.find({ parchaId: { $in: parchaIds } }).lean();

    const commByParcha: Record<string, number> = {};
    for (const tx of commTxs as any[]) {
      const pid = tx.parchaId;
      commByParcha[pid] = (commByParcha[pid] || 0) + (tx.totalAmount || 0);
    }

    let runningBalance = Number(baseEntry.baseAmount);
    const ledger: any[] = [];

    ledger.push({
      date: baseEntry.date,
      entryType: 'base',
      parchaValue: 0,
      circleValue: 0,
      kharcha: 0,
      shreeshesh: runningBalance,
      note: baseEntry.note || 'Base Shree Shesh (Manually Set)',
    });

    for (const parcha of parchas as any[]) {
      const parchaId = parcha._id as string;
      const parchaValue = Number(parcha.totalSalesAmount) || 0;
      const circleValue = Number(commByParcha[parchaId]) || 0;
      const kharcha = Number(parcha.expenses) || 0;

      runningBalance = runningBalance + parchaValue + circleValue - kharcha;

      ledger.push({
        date: parcha.date,
        entryType: 'daily',
        parchaId,
        parchaValue,
        circleValue,
        kharcha,
        shreeshesh: runningBalance,
        status: parcha.status,
        note: null,
      });
    }

    res.json({
      baseEntry: mapId(baseEntry),
      ledger,
      currentShreeShesh: runningBalance,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to compute ledger' });
  }
});

shreeSheshRouter.delete('/base/:shopId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    await ShreeShesh.deleteOne({ shopId: req.params.shopId, entryType: 'base' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete base entry' });
  }
});

shreeSheshRouter.get('/:shopId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const entries = await ShreeShesh.find({ shopId: req.params.shopId }).sort({ date: 1 }).lean();
    res.json(entries.map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch Shree Shesh entries' });
  }
});

// ===========================
// SHOP EXPENSES ROUTES
// ===========================
const shopExpensesRouter = express.Router();
shopExpensesRouter.use(authenticate);

// GET /api/shop-expenses?shopId=...&from=...&to=...
shopExpensesRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const shopId = req.user.role === 'salesman' ? req.user.shopId : (req.query.shopId as string);
    if (!shopId) return res.status(400).json({ error: 'shopId is required' });
    const filter: any = { shopId };
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = req.query.from as string;
      if (req.query.to) filter.date.$lte = req.query.to as string;
    }
    const expenses = await ShopExpense.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json(expenses.map(mapId));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch shop expenses' });
  }
});

// POST /api/shop-expenses
shopExpensesRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const { shopId, date, name, amount, note } = req.body;
  try {
    const finalShopId = req.user.role === 'salesman' ? req.user.shopId : shopId;
    if (!finalShopId) return res.status(400).json({ error: 'shopId is required' });
    if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) return res.status(400).json({ error: 'valid amount is required' });
    if (!date) return res.status(400).json({ error: 'date is required' });
    const expense = await ShopExpense.create({
      _id: 'exp_' + uuidv4(),
      shopId: finalShopId,
      date,
      name: name.trim(),
      amount: Number(amount),
      note: note ? note.trim() : null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await createLog(req.user._id, 'Added Shop Expense', { shopId: finalShopId, date, name, amount });
    res.json(mapId(expense.toObject()));
  } catch (err) {
    console.error('shop-expense create error:', err);
    res.status(500).json({ error: 'Failed to add shop expense' });
  }
});

// PUT /api/shop-expenses/:id
shopExpensesRouter.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing: any = await ShopExpense.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Expense not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    const { name, amount, note } = req.body;
    if (name !== undefined && !name.trim()) return res.status(400).json({ error: 'name cannot be empty' });
    if (amount !== undefined && (isNaN(Number(amount)) || Number(amount) <= 0)) return res.status(400).json({ error: 'valid amount is required' });
    const updates: any = { updatedAt: Date.now() };
    if (name !== undefined) updates.name = name.trim();
    if (amount !== undefined) updates.amount = Number(amount);
    if (note !== undefined) updates.note = note ? note.trim() : null;
    await ShopExpense.updateOne({ _id: req.params.id }, { $set: updates });
    const updated = await ShopExpense.findById(req.params.id).lean();
    res.json(mapId(updated));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update shop expense' });
  }
});

// DELETE /api/shop-expenses/:id
shopExpensesRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing: any = await ShopExpense.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Expense not found' });
    if (req.user.role === 'salesman' && existing.shopId !== req.user.shopId) return res.status(403).json({ error: 'Unauthorized' });
    await ShopExpense.deleteOne({ _id: req.params.id });
    await createLog(req.user._id, 'Deleted Shop Expense', { expenseId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete shop expense' });
  }
});

// ===========================
// MOUNT ROUTES
// ===========================
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/shops', shopsRouter);
app.use('/api/parchas', parchasRouter);
app.use('/api/products', productsRouter);
app.use('/api/logs', logsRouter);
app.use('/api/shreeshesh', shreeSheshRouter);
app.use('/api/shop-expenses', shopExpensesRouter);

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', dbState: mongoose.connection.readyState });
});

export default app;
