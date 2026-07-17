import mongoose from 'mongoose';

const { Schema } = mongoose;

// ===== USER =====
const userSchema = new Schema({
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
});

// ===== GROUP =====
const groupSchema = new Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  ownerId: { type: String, required: true },
  icon: { type: String, default: null },
  createdAt: { type: Number, required: true },
});

// ===== GROUP DRIVE CONNECTIONS =====
const groupDriveConnectionSchema = new Schema({
  _id: { type: String, required: true },
  ownerId: { type: String, required: true },
  driveAccountEmail: { type: String, default: null },
  accessToken: { type: String, default: null },
  refreshToken: { type: String, default: null },
  tokenExpiry: { type: Number, default: null },
  rootFolderId: { type: String, default: null },
  status: { type: String, enum: ['linked', 'delinked'], default: 'delinked' },
});

// ===== SHOP =====
const shopSchema = new Schema({
  _id: { type: String, required: true },
  groupId: { type: String, required: true },
  name: { type: String, required: true },
  location: { type: String, default: null },
  folderId: { type: String, default: null },
  createdAt: { type: Number, required: true },
});

// ===== PRODUCT =====
const productSchema = new Schema({
  _id: { type: String, required: true },
  groupId: { type: String, required: true },
  category: { type: String, required: true, default: 'English' },
  name: { type: String, required: true },
  priceBottle: { type: Number, default: 0 },
  priceHalf: { type: Number, default: 0 },
  priceQuarter: { type: Number, default: 0 },
  priceBottlePeti: { type: Number, default: 0 },
  priceHalfPeti: { type: Number, default: 0 },
  priceQuarterPeti: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
});

// ===== PARCHA =====
const parchaSchema = new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  salesmanId: { type: String, required: true },
  date: { type: String, required: true },
  englishSales: { type: Number, default: 0 },
  beerSales: { type: Number, default: 0 },
  desiSales: { type: Number, default: 0 },
  totalSalesAmount: { type: Number, default: 0 },
  agentCircleTotal: { type: Number, default: 0 },
  parchaKiValue: { type: Number, default: 0 },
  expenses: { type: Number, default: 0 },
  expenseItems: { type: String, default: null },
  amountSubmitted: { type: Number, default: 0 },
  shreeshesh: { type: Number, default: 0 },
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
});

// ===== PARCHA ITEM =====
const parchaItemSchema = new Schema({
  _id: { type: String, required: true },
  parchaId: { type: String, required: true },
  productId: { type: String, default: null },
  category: { type: String, default: null },
  name: { type: String, required: true },
  openB: { type: Number, default: 0 },
  openH: { type: Number, default: 0 },
  openQ: { type: Number, default: 0 },
  amadB: { type: Number, default: 0 },
  amadH: { type: Number, default: 0 },
  amadQ: { type: Number, default: 0 },
  bhejanB: { type: Number, default: 0 },
  bhejanH: { type: Number, default: 0 },
  bhejanQ: { type: Number, default: 0 },
  closeB: { type: Number, default: 0 },
  closeH: { type: Number, default: 0 },
  closeQ: { type: Number, default: 0 },
  saleB: { type: Number, default: 0 },
  saleH: { type: Number, default: 0 },
  saleQ: { type: Number, default: 0 },
  rateB: { type: Number, default: 0 },
  rateH: { type: Number, default: 0 },
  rateQ: { type: Number, default: 0 },
  totalAmount: { type: Number, default: 0 },
});

// ===== PARCHA EXPENSES (legacy) =====
const parchaExpenseSchema = new Schema({
  _id: { type: String, required: true },
  parchaId: { type: String, required: true },
  description: { type: String, required: true },
  amount: { type: Number, default: 0 },
});

// ===== PARCHA DENOMINATIONS =====
const parchaDenominationSchema = new Schema({
  _id: { type: String, required: true },
  note500: { type: Number, default: 0 },
  note200: { type: Number, default: 0 },
  note100: { type: Number, default: 0 },
  note50: { type: Number, default: 0 },
  note20: { type: Number, default: 0 },
  note10: { type: Number, default: 0 },
  note5: { type: Number, default: 0 },
  coins: { type: Number, default: 0 },
});

// ===== LOGS =====
const logSchema = new Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true },
  action: { type: String, required: true },
  details: { type: String, default: null },
  timestamp: { type: Number, required: true },
});

// ===== COMMISSION AGENT =====
const commissionAgentSchema = new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String, default: null },
  openingBalance: { type: Number, default: 0 },
  updatedAt: { type: Number, default: null },
  createdAt: { type: Number, required: true },
});

// ===== COMMISSION AGENT RATES =====
const commissionAgentRateSchema = new Schema({
  _id: { type: String, required: true },
  agentId: { type: String, required: true },
  productId: { type: String, required: true },
  priceBottle: { type: Number, default: 0 },
  priceHalf: { type: Number, default: 0 },
  priceQuarter: { type: Number, default: 0 },
});

// ===== COMMISSION TRANSACTIONS =====
const commissionTransactionSchema = new Schema({
  _id: { type: String, required: true },
  parchaId: { type: String, required: true },
  agentId: { type: String, required: true },
  items: { type: String, required: true },
  totalAmount: { type: Number, default: 0 },
  previousBalance: { type: Number, default: 0 },
  amountPaid: { type: Number, default: 0 },
  remainingBalance: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
});

// ===== AGENT DIRECT PAYMENT =====
const agentDirectPaymentSchema = new Schema({
  _id: { type: String, required: true },
  agentId: { type: String, required: true },
  shopId: { type: String, required: true },
  date: { type: String, required: true },
  amount: { type: Number, required: true },
  note: { type: String, default: null },
  createdAt: { type: Number, required: true },
});

// ===== AGENT DISPATCH =====
const agentDispatchSchema = new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  agentId: { type: String, required: true },
  agentName: { type: String, required: true },
  date: { type: String, required: true },
  items: { type: String, required: true },
  totalAmount: { type: Number, default: 0 },
  previousBalance: { type: Number, default: 0 },
  amountPaid: { type: Number, default: 0 },
  remainingBalance: { type: Number, default: 0 },
  createdAt: { type: Number, required: true },
  updatedAt: { type: Number, required: true },
});

// ===== STOCK ARRIVALS =====
const stockArrivalSchema = new Schema({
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
  createdAt: { type: Number, required: true },
});

// ===== SHREE SHESH =====
const shreeSheshSchema = new Schema({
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
});

// ===== SHOP EXPENSE — Independent model (like AgentDispatch/StockArrival) =====
// Kharch date ke hisaab se save hota hai, parcha se independent
const shopExpenseSchema = new Schema({
  _id: { type: String, required: true },
  shopId: { type: String, required: true },
  date: { type: String, required: true },          // YYYY-MM-DD
  name: { type: String, required: true },           // Kharch ka naam
  amount: { type: Number, required: true, default: 0 },
  note: { type: String, default: null },
  createdAt: { type: Number, required: true },
  updatedAt: { type: Number, required: true },
});

function getModel(name: string, schema: mongoose.Schema): mongoose.Model<any> {
  return mongoose.models[name] || mongoose.model(name, schema);
}

export const User = getModel('User', userSchema);
export const Group = getModel('Group', groupSchema);
export const GroupDriveConnection = getModel('GroupDriveConnection', groupDriveConnectionSchema);
export const Shop = getModel('Shop', shopSchema);
export const Product = getModel('Product', productSchema);
export const Parcha = getModel('Parcha', parchaSchema);
export const ParchaItem = getModel('ParchaItem', parchaItemSchema);
export const ParchaExpense = getModel('ParchaExpense', parchaExpenseSchema);
export const ParchaDenomination = getModel('ParchaDenomination', parchaDenominationSchema);
export const Log = getModel('Log', logSchema);
export const CommissionAgent = getModel('CommissionAgent', commissionAgentSchema);
export const CommissionAgentRate = getModel('CommissionAgentRate', commissionAgentRateSchema);
export const CommissionTransaction = getModel('CommissionTransaction', commissionTransactionSchema);
export const AgentDirectPayment = getModel('AgentDirectPayment', agentDirectPaymentSchema);
export const AgentDispatch = getModel('AgentDispatch', agentDispatchSchema);
export const StockArrival = getModel('StockArrival', stockArrivalSchema);
export const ShreeShesh = getModel('ShreeShesh', shreeSheshSchema);
export const ShopExpense = getModel('ShopExpense', shopExpenseSchema);
