import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['admin', 'owner', 'salesman'] }).notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  ownerId: text('owner_id'),
  shopId: text('shop_id'),
  groupId: text('group_id'),
  status: text('status', { enum: ['active', 'banned'] }).notNull().default('active'),
  createdAt: integer('created_at').notNull(),
});

export const groups = sqliteTable('groups', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ownerId: text('owner_id').notNull(),
  icon: text('icon'),
  createdAt: integer('created_at').notNull(),
});

export const groupDriveConnections = sqliteTable('group_drive_connections', {
  groupId: text('group_id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  driveAccountEmail: text('drive_account_email'),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  tokenExpiry: integer('token_expiry'),
  rootFolderId: text('root_folder_id'),
  status: text('status', { enum: ['linked', 'delinked'] }).notNull().default('delinked'),
});

export const shops = sqliteTable('shops', {
  id: text('id').primaryKey(),
  groupId: text('group_id').notNull(),
  name: text('name').notNull(),
  location: text('location'),
  folderId: text('folder_id'),
  createdAt: integer('created_at').notNull(),
});

export const products = sqliteTable('products', {
  id: text('id').primaryKey(),
  groupId: text('group_id').notNull(),
  category: text('category').notNull().default('English'),
  name: text('name').notNull(),
  // ── Parcha Rate (existing — used in daily parcha, all calculations) ──
  priceBottle:   real('price_bottle').notNull().default(0),
  priceHalf:     real('price_half').notNull().default(0),
  priceQuarter:  real('price_quarter').notNull().default(0),
  // ── Govt Purchase Rate (owner-only — cost basis for profit calc) ──
  govtBottle:    real('govt_bottle').notNull().default(0),
  govtHalf:      real('govt_half').notNull().default(0),
  govtQuarter:   real('govt_quarter').notNull().default(0),
  // ── MRP Rate (owner-only — maximum retail price valuation) ──
  mrpBottle:     real('mrp_bottle').notNull().default(0),
  mrpHalf:       real('mrp_half').notNull().default(0),
  mrpQuarter:    real('mrp_quarter').notNull().default(0),
  // ── Peti rates (parcha dispatch) ──
  priceBottlePeti:  real('price_bottle_peti').default(0),
  priceHalfPeti:    real('price_half_peti').default(0),
  priceQuarterPeti: real('price_quarter_peti').default(0),
  createdAt: integer('created_at').notNull(),
});

export const parchas = sqliteTable('parchas', {
  id: text('id').primaryKey(),
  shopId: text('shop_id').notNull(),
  salesmanId: text('salesman_id').notNull(),
  date: text('date').notNull(),
  englishSales: real('english_sales').default(0),
  beerSales: real('beer_sales').default(0),
  desiSales: real('desi_sales').default(0),
  totalSalesAmount: real('total_sales_amount').notNull(),
  expenses: real('expenses').default(0),
  amountSubmitted: real('amount_submitted').notNull(),
  outstanding: real('outstanding').notNull(),
  status: text('status', { enum: ['draft', 'locked'] }).notNull().default('draft'),
  lockedAt: integer('locked_at'),
  pdfDriveFileId: text('pdf_drive_file_id'),
  pdfDriveUrl: text('pdf_drive_url'),
  uploadStatus: text('upload_status', { enum: ['pending', 'uploading', 'uploaded', 'failed'] }).notNull().default('pending'),
  lastAttemptAt: integer('last_attempt_at'),
  retryCount: integer('retry_count').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const parchaItems = sqliteTable('parcha_items', {
  id: text('id').primaryKey(),
  parchaId: text('parcha_id').notNull(),
  productId: text('product_id'),
  category: text('category'),
  name: text('name').notNull(),
  openB: integer('open_b').default(0),
  openH: integer('open_h').default(0),
  openQ: integer('open_q').default(0),
  amadB: integer('amad_b').default(0),
  amadH: integer('amad_h').default(0),
  amadQ: integer('amad_q').default(0),
  bhejanB: integer('bhejan_b').default(0),
  bhejanH: integer('bhejan_h').default(0),
  bhejanQ: integer('bhejan_q').default(0),
  closeB: integer('close_b').default(0),
  closeH: integer('close_h').default(0),
  closeQ: integer('close_q').default(0),
  saleB: integer('sale_b').default(0),
  saleH: integer('sale_h').default(0),
  saleQ: integer('sale_q').default(0),
  rateB: real('rate_b').default(0),
  rateH: real('rate_h').default(0),
  rateQ: real('rate_q').default(0),
  totalAmount: real('total_amount').notNull().default(0),
});

export const parchaExpenses = sqliteTable('parcha_expenses', {
  id: text('id').primaryKey(),
  parchaId: text('parcha_id').notNull(),
  description: text('description').notNull(),
  amount: real('amount').notNull().default(0),
});

export const logs = sqliteTable('logs', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  action: text('action').notNull(),
  details: text('details'),
  timestamp: integer('timestamp').notNull(),
});

export const commissionAgents = sqliteTable('commission_agents', {
  id: text('id').primaryKey(),
  shopId: text('shop_id').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  createdAt: integer('created_at').notNull(),
});

export const commissionAgentRates = sqliteTable('commission_agent_rates', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull(),
  productId: text('product_id').notNull(),
  priceBottle: real('price_bottle').notNull().default(0),
  priceHalf: real('price_half').notNull().default(0),
  priceQuarter: real('price_quarter').notNull().default(0),
});

export const commissionTransactions = sqliteTable('commission_transactions', {
  id: text('id').primaryKey(),
  parchaId: text('parcha_id').notNull(),
  agentId: text('agent_id').notNull(),
  items: text('items').notNull(),
  totalAmount: real('total_amount').notNull().default(0),
  previousBalance: real('previous_balance').notNull().default(0),
  amountPaid: real('amount_paid').notNull().default(0),
  remainingBalance: real('remaining_balance').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

export const parchaDenominations = sqliteTable('parcha_denominations', {
  parchaId: text('parcha_id').primaryKey(),
  note500: integer('note_500').notNull().default(0),
  note200: integer('note_200').notNull().default(0),
  note100: integer('note_100').notNull().default(0),
  note50: integer('note_50').notNull().default(0),
  note20: integer('note_20').notNull().default(0),
  note10: integer('note_10').notNull().default(0),
  note5: integer('note_5').notNull().default(0),
  coins: real('coins').notNull().default(0),
});

export const stockArrivals = sqliteTable('stock_arrivals', {
  id: text('id').primaryKey(),
  shopId: text('shop_id').notNull(),
  date: text('date').notNull(),
  productId: text('product_id').notNull(),
  qtyB: integer('qty_b').default(0).notNull(),
  qtyH: integer('qty_h').default(0).notNull(),
  qtyQ: integer('qty_q').default(0).notNull(),
  // Purchase amount at govt rate — for profit calculation
  govtPurchaseAmount: real('govt_purchase_amount').default(0),
  receiptDetails: text('receipt_details'),
  createdAt: integer('created_at').notNull(),
});
