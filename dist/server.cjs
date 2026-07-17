var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc3) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc3 = __getOwnPropDesc(from, key)) || desc3.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express8 = __toESM(require("express"), 1);
var import_path2 = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_cors = __toESM(require("cors"), 1);

// src/server/routes/auth.ts
var import_express = require("express");
var import_jsonwebtoken2 = __toESM(require("jsonwebtoken"), 1);
var import_bcryptjs = __toESM(require("bcryptjs"), 1);

// src/db/index.ts
var import_better_sqlite3 = __toESM(require("better-sqlite3"), 1);
var import_better_sqlite32 = require("drizzle-orm/better-sqlite3");

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  commissionAgentRates: () => commissionAgentRates,
  commissionAgents: () => commissionAgents,
  commissionTransactions: () => commissionTransactions,
  groupDriveConnections: () => groupDriveConnections,
  groups: () => groups,
  logs: () => logs,
  parchaDenominations: () => parchaDenominations,
  parchaExpenses: () => parchaExpenses,
  parchaItems: () => parchaItems,
  parchas: () => parchas,
  products: () => products,
  shops: () => shops,
  stockArrivals: () => stockArrivals,
  users: () => users
});
var import_sqlite_core = require("drizzle-orm/sqlite-core");
var users = (0, import_sqlite_core.sqliteTable)("users", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  // ULID or UUID
  username: (0, import_sqlite_core.text)("username").notNull().unique(),
  passwordHash: (0, import_sqlite_core.text)("password_hash").notNull(),
  role: (0, import_sqlite_core.text)("role", { enum: ["admin", "owner", "salesman"] }).notNull(),
  name: (0, import_sqlite_core.text)("name").notNull(),
  phone: (0, import_sqlite_core.text)("phone"),
  ownerId: (0, import_sqlite_core.text)("owner_id"),
  // For salesmen
  shopId: (0, import_sqlite_core.text)("shop_id"),
  // For salesmen
  groupId: (0, import_sqlite_core.text)("group_id"),
  // To link owners/salesmen to groups
  status: (0, import_sqlite_core.text)("status", { enum: ["active", "banned"] }).notNull().default("active"),
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull()
});
var groups = (0, import_sqlite_core.sqliteTable)("groups", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  name: (0, import_sqlite_core.text)("name").notNull(),
  ownerId: (0, import_sqlite_core.text)("owner_id").notNull(),
  // Links back to user role: owner
  icon: (0, import_sqlite_core.text)("icon"),
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull()
});
var groupDriveConnections = (0, import_sqlite_core.sqliteTable)("group_drive_connections", {
  groupId: (0, import_sqlite_core.text)("group_id").primaryKey(),
  ownerId: (0, import_sqlite_core.text)("owner_id").notNull(),
  driveAccountEmail: (0, import_sqlite_core.text)("drive_account_email"),
  accessToken: (0, import_sqlite_core.text)("access_token"),
  // Encyption ideally
  refreshToken: (0, import_sqlite_core.text)("refresh_token"),
  tokenExpiry: (0, import_sqlite_core.integer)("token_expiry"),
  rootFolderId: (0, import_sqlite_core.text)("root_folder_id"),
  status: (0, import_sqlite_core.text)("status", { enum: ["linked", "delinked"] }).notNull().default("delinked")
});
var shops = (0, import_sqlite_core.sqliteTable)("shops", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  groupId: (0, import_sqlite_core.text)("group_id").notNull(),
  name: (0, import_sqlite_core.text)("name").notNull(),
  location: (0, import_sqlite_core.text)("location"),
  folderId: (0, import_sqlite_core.text)("folder_id"),
  // Google Drive folder ID for this shop
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull()
});
var products = (0, import_sqlite_core.sqliteTable)("products", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  groupId: (0, import_sqlite_core.text)("group_id").notNull(),
  category: (0, import_sqlite_core.text)("category").notNull().default("English"),
  name: (0, import_sqlite_core.text)("name").notNull(),
  priceBottle: (0, import_sqlite_core.real)("price_bottle").notNull().default(0),
  priceHalf: (0, import_sqlite_core.real)("price_half").notNull().default(0),
  priceQuarter: (0, import_sqlite_core.real)("price_quarter").notNull().default(0),
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull()
});
var parchas = (0, import_sqlite_core.sqliteTable)("parchas", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  shopId: (0, import_sqlite_core.text)("shop_id").notNull(),
  salesmanId: (0, import_sqlite_core.text)("salesman_id").notNull(),
  date: (0, import_sqlite_core.text)("date").notNull(),
  // YYYY-MM-DD
  // Amounts
  englishSales: (0, import_sqlite_core.real)("english_sales").default(0),
  beerSales: (0, import_sqlite_core.real)("beer_sales").default(0),
  desiSales: (0, import_sqlite_core.real)("desi_sales").default(0),
  totalSalesAmount: (0, import_sqlite_core.real)("total_sales_amount").notNull(),
  expenses: (0, import_sqlite_core.real)("expenses").default(0),
  amountSubmitted: (0, import_sqlite_core.real)("amount_submitted").notNull(),
  outstanding: (0, import_sqlite_core.real)("outstanding").notNull(),
  status: (0, import_sqlite_core.text)("status", { enum: ["draft", "locked"] }).notNull().default("draft"),
  lockedAt: (0, import_sqlite_core.integer)("locked_at"),
  pdfDriveFileId: (0, import_sqlite_core.text)("pdf_drive_file_id"),
  pdfDriveUrl: (0, import_sqlite_core.text)("pdf_drive_url"),
  uploadStatus: (0, import_sqlite_core.text)("upload_status", { enum: ["pending", "uploading", "uploaded", "failed"] }).notNull().default("pending"),
  lastAttemptAt: (0, import_sqlite_core.integer)("last_attempt_at"),
  retryCount: (0, import_sqlite_core.integer)("retry_count").notNull().default(0),
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull(),
  updatedAt: (0, import_sqlite_core.integer)("updated_at").notNull()
});
var parchaItems = (0, import_sqlite_core.sqliteTable)("parcha_items", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  parchaId: (0, import_sqlite_core.text)("parcha_id").notNull(),
  productId: (0, import_sqlite_core.text)("product_id"),
  category: (0, import_sqlite_core.text)("category"),
  name: (0, import_sqlite_core.text)("name").notNull(),
  openB: (0, import_sqlite_core.integer)("open_b").default(0),
  openH: (0, import_sqlite_core.integer)("open_h").default(0),
  openQ: (0, import_sqlite_core.integer)("open_q").default(0),
  amadB: (0, import_sqlite_core.integer)("amad_b").default(0),
  amadH: (0, import_sqlite_core.integer)("amad_h").default(0),
  amadQ: (0, import_sqlite_core.integer)("amad_q").default(0),
  bhejanB: (0, import_sqlite_core.integer)("bhejan_b").default(0),
  bhejanH: (0, import_sqlite_core.integer)("bhejan_h").default(0),
  bhejanQ: (0, import_sqlite_core.integer)("bhejan_q").default(0),
  closeB: (0, import_sqlite_core.integer)("close_b").default(0),
  closeH: (0, import_sqlite_core.integer)("close_h").default(0),
  closeQ: (0, import_sqlite_core.integer)("close_q").default(0),
  saleB: (0, import_sqlite_core.integer)("sale_b").default(0),
  saleH: (0, import_sqlite_core.integer)("sale_h").default(0),
  saleQ: (0, import_sqlite_core.integer)("sale_q").default(0),
  rateB: (0, import_sqlite_core.real)("rate_b").default(0),
  rateH: (0, import_sqlite_core.real)("rate_h").default(0),
  rateQ: (0, import_sqlite_core.real)("rate_q").default(0),
  totalAmount: (0, import_sqlite_core.real)("total_amount").notNull().default(0)
});
var parchaExpenses = (0, import_sqlite_core.sqliteTable)("parcha_expenses", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  parchaId: (0, import_sqlite_core.text)("parcha_id").notNull(),
  description: (0, import_sqlite_core.text)("description").notNull(),
  amount: (0, import_sqlite_core.real)("amount").notNull().default(0)
});
var logs = (0, import_sqlite_core.sqliteTable)("logs", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  userId: (0, import_sqlite_core.text)("user_id").notNull(),
  action: (0, import_sqlite_core.text)("action").notNull(),
  // "Created Parcha", "Linked Drive", "Banned Salesman"
  details: (0, import_sqlite_core.text)("details"),
  // JSON string
  timestamp: (0, import_sqlite_core.integer)("timestamp").notNull()
});
var commissionAgents = (0, import_sqlite_core.sqliteTable)("commission_agents", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  shopId: (0, import_sqlite_core.text)("shop_id").notNull(),
  name: (0, import_sqlite_core.text)("name").notNull(),
  phone: (0, import_sqlite_core.text)("phone"),
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull()
});
var commissionAgentRates = (0, import_sqlite_core.sqliteTable)("commission_agent_rates", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  agentId: (0, import_sqlite_core.text)("agent_id").notNull(),
  productId: (0, import_sqlite_core.text)("product_id").notNull(),
  priceBottle: (0, import_sqlite_core.real)("price_bottle").notNull().default(0),
  priceHalf: (0, import_sqlite_core.real)("price_half").notNull().default(0),
  priceQuarter: (0, import_sqlite_core.real)("price_quarter").notNull().default(0)
});
var commissionTransactions = (0, import_sqlite_core.sqliteTable)("commission_transactions", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  parchaId: (0, import_sqlite_core.text)("parcha_id").notNull(),
  agentId: (0, import_sqlite_core.text)("agent_id").notNull(),
  items: (0, import_sqlite_core.text)("items").notNull(),
  // JSON string: [{productId, name, qtyB, qtyH, qtyQ, rateB, rateH, rateQ, amount}]
  totalAmount: (0, import_sqlite_core.real)("total_amount").notNull().default(0),
  previousBalance: (0, import_sqlite_core.real)("previous_balance").notNull().default(0),
  amountPaid: (0, import_sqlite_core.real)("amount_paid").notNull().default(0),
  remainingBalance: (0, import_sqlite_core.real)("remaining_balance").notNull().default(0),
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull()
});
var parchaDenominations = (0, import_sqlite_core.sqliteTable)("parcha_denominations", {
  parchaId: (0, import_sqlite_core.text)("parcha_id").primaryKey(),
  note500: (0, import_sqlite_core.integer)("note_500").notNull().default(0),
  note200: (0, import_sqlite_core.integer)("note_200").notNull().default(0),
  note100: (0, import_sqlite_core.integer)("note_100").notNull().default(0),
  note50: (0, import_sqlite_core.integer)("note_50").notNull().default(0),
  note20: (0, import_sqlite_core.integer)("note_20").notNull().default(0),
  note10: (0, import_sqlite_core.integer)("note_10").notNull().default(0),
  note5: (0, import_sqlite_core.integer)("note_5").notNull().default(0),
  coins: (0, import_sqlite_core.real)("coins").notNull().default(0)
});
var stockArrivals = (0, import_sqlite_core.sqliteTable)("stock_arrivals", {
  id: (0, import_sqlite_core.text)("id").primaryKey(),
  shopId: (0, import_sqlite_core.text)("shop_id").notNull(),
  date: (0, import_sqlite_core.text)("date").notNull(),
  // YYYY-MM-DD
  productId: (0, import_sqlite_core.text)("product_id").notNull(),
  qtyB: (0, import_sqlite_core.integer)("qty_b").default(0).notNull(),
  qtyH: (0, import_sqlite_core.integer)("qty_h").default(0).notNull(),
  qtyQ: (0, import_sqlite_core.integer)("qty_q").default(0).notNull(),
  receiptDetails: (0, import_sqlite_core.text)("receipt_details"),
  createdAt: (0, import_sqlite_core.integer)("created_at").notNull()
});

// src/db/index.ts
var import_path = __toESM(require("path"), 1);
var dbPath = process.env.NODE_ENV === "production" ? import_path.default.join(process.cwd(), "sqlite.db") : "./sqlite.db";
var sqlite = new import_better_sqlite3.default(dbPath);
var db = (0, import_better_sqlite32.drizzle)(sqlite, { schema: schema_exports });
sqlite.pragma("journal_mode = WAL");

// src/server/routes/auth.ts
var import_drizzle_orm2 = require("drizzle-orm");

// src/server/utils/logger.ts
async function createLog(userId, action, details) {
  try {
    await db.insert(logs).values({
      id: "log_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
      userId,
      action,
      details: details ? JSON.stringify(details) : null,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error("Failed to write log:", error);
  }
}

// src/server/middleware/auth.ts
var import_jsonwebtoken = __toESM(require("jsonwebtoken"), 1);
var import_drizzle_orm = require("drizzle-orm");
var JWT_SECRET = process.env.JWT_SECRET || "supersecretkey_change_in_prod";
var authenticate = async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "Unauthorized: No token provided" });
  }
  try {
    const decoded = import_jsonwebtoken.default.verify(token, JWT_SECRET);
    const userRows = await db.select().from(users).where((0, import_drizzle_orm.eq)(users.id, decoded.id)).limit(1);
    if (userRows.length === 0) {
      return res.status(401).json({ error: "Unauthorized: User not found" });
    }
    req.user = userRows[0];
    next();
  } catch (err) {
    return res.status(401).json({ error: "Unauthorized: Invalid token" });
  }
};
var requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Forbidden: Requires one of roles: ${roles.join(",")}` });
    }
    next();
  };
};

// src/server/routes/auth.ts
var router = (0, import_express.Router)();
var JWT_SECRET2 = process.env.JWT_SECRET || "supersecretkey_change_in_prod";
router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Username and password required" });
  try {
    const userRows = await db.select().from(users).where((0, import_drizzle_orm2.eq)(users.username, username)).limit(1);
    if (userRows.length === 0) return res.status(401).json({ error: "Invalid credentials" });
    const user = userRows[0];
    if (user.status === "banned") return res.status(403).json({ error: "Account is banned" });
    const isMatch = await import_bcryptjs.default.compare(password, user.passwordHash);
    if (!isMatch) return res.status(401).json({ error: "Invalid credentials" });
    const token = import_jsonwebtoken2.default.sign({ id: user.id, role: user.role, shopId: user.shopId }, JWT_SECRET2, { expiresIn: "24h" });
    await createLog(user.id, "Login (\u0932\u0949\u0917\u093F\u0928)", { username: user.username, role: user.role, name: user.name });
    const { passwordHash, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});
router.post("/logout", authenticate, async (req, res) => {
  try {
    if (req.user) {
      await createLog(req.user.id, "Logout (\u0932\u0949\u0917\u0906\u0909\u091F)", { username: req.user.username, name: req.user.name, role: req.user.role });
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error on logout" });
  }
});
router.post("/seed", async (req, res) => {
  try {
    const adminRows = await db.select().from(users).where((0, import_drizzle_orm2.eq)(users.role, "admin")).limit(1);
    if (adminRows.length > 0) return res.status(400).json({ error: "Admin already exists" });
    const passwordHash = await import_bcryptjs.default.hash("admin123", 10);
    const newAdmin = await db.insert(users).values({
      id: "admin_" + Date.now(),
      username: "admin",
      passwordHash,
      role: "admin",
      name: "Super Admin",
      status: "active",
      createdAt: Date.now()
    }).returning();
    res.json({ message: "Admin seeded successfully. Username: admin, Password: admin123", user: newAdmin[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error setup" });
  }
});

// src/server/routes/users.ts
var import_express2 = require("express");
var import_bcryptjs2 = __toESM(require("bcryptjs"), 1);
var import_drizzle_orm3 = require("drizzle-orm");
var router2 = (0, import_express2.Router)();
router2.use(authenticate);
router2.get("/", async (req, res) => {
  let query = db.select({
    id: users.id,
    username: users.username,
    role: users.role,
    name: users.name,
    status: users.status,
    phone: users.phone,
    shopId: users.shopId,
    ownerId: users.ownerId,
    createdAt: users.createdAt
  }).from(users);
  if (req.user.role === "owner") {
    query = db.select({
      id: users.id,
      username: users.username,
      role: users.role,
      name: users.name,
      status: users.status,
      phone: users.phone,
      shopId: users.shopId,
      ownerId: users.ownerId,
      createdAt: users.createdAt
    }).from(users).where((0, import_drizzle_orm3.eq)(users.ownerId, req.user.id));
  } else if (req.user.role === "salesman") {
    query = db.select({
      id: users.id,
      username: users.username,
      role: users.role,
      name: users.name,
      status: users.status,
      phone: users.phone,
      shopId: users.shopId,
      ownerId: users.ownerId,
      createdAt: users.createdAt
    }).from(users).where((0, import_drizzle_orm3.eq)(users.shopId, req.user.shopId));
  }
  const allUsers = await query;
  res.json(allUsers);
});
router2.post("/owner", requireRole(["admin"]), async (req, res) => {
  const { username, password, name, phone } = req.body;
  const passwordHash = await import_bcryptjs2.default.hash(password, 10);
  try {
    const newUser = await db.insert(users).values({
      id: "usr_" + Date.now(),
      username,
      passwordHash,
      role: "owner",
      name,
      phone,
      createdAt: Date.now()
    }).returning();
    await createLog(req.user.id, "Created Owner (\u0928\u092F\u093E \u092E\u093E\u0932\u093F\u0915 \u091C\u094B\u0921\u093C\u093E)", { username, name });
    res.json(newUser[0]);
  } catch (err) {
    if (err.message && err.message.includes("UNIQUE constraint failed")) {
      return res.status(400).json({ error: "Username already exists" });
    }
    return res.status(500).json({ error: "Internal server error" });
  }
});
router2.post("/salesman", requireRole(["owner", "admin"]), async (req, res) => {
  const { username, password, name, phone, shopId } = req.body;
  const passwordHash = await import_bcryptjs2.default.hash(password, 10);
  try {
    const newUser = await db.insert(users).values({
      id: "usr_" + Date.now(),
      username,
      passwordHash,
      role: "salesman",
      name,
      phone,
      shopId,
      ownerId: req.user.id,
      createdAt: Date.now()
    }).returning();
    await createLog(req.user.id, "Created Salesman (\u0928\u092F\u093E \u0938\u0947\u0932\u094D\u0938\u092E\u0948\u0928 \u091C\u094B\u0921\u093C\u093E)", { username, name, shopId });
    res.json(newUser[0]);
  } catch (err) {
    if (err.message && err.message.includes("UNIQUE constraint failed")) {
      return res.status(400).json({ error: "Username already exists" });
    }
    return res.status(500).json({ error: "Internal server error" });
  }
});
router2.put("/:id", requireRole(["owner", "admin"]), async (req, res) => {
  const { id } = req.params;
  const { name, phone, shopId, status, password } = req.body;
  try {
    const existing = await db.select().from(users).where((0, import_drizzle_orm3.eq)(users.id, id));
    if (existing.length === 0) return res.status(404).json({ error: "User not found" });
    if (req.user.role === "owner" && existing[0].ownerId !== req.user.id) {
      return res.status(403).json({ error: "Unauthorized" });
    }
    const updates = { name, phone, shopId, status };
    if (password && password.trim() !== "") {
      updates.passwordHash = await import_bcryptjs2.default.hash(password, 10);
    }
    const updatedUser = await db.update(users).set(updates).where((0, import_drizzle_orm3.eq)(users.id, id)).returning({
      id: users.id,
      username: users.username,
      role: users.role,
      name: users.name,
      status: users.status,
      phone: users.phone,
      shopId: users.shopId,
      ownerId: users.ownerId,
      createdAt: users.createdAt
    });
    let actName = "Updated User Details (\u092F\u0942\u091C\u0930 \u0935\u093F\u0935\u0930\u0923 \u0938\u0941\u0927\u093E\u0930\u093E)";
    if (status !== existing[0].status) {
      actName = status === "banned" ? "Banned Salesman (\u0938\u0947\u0932\u094D\u0938\u092E\u0948\u0928 \u0915\u094B \u092A\u094D\u0930\u0924\u093F\u092C\u0902\u0927\u093F\u0924 \u0915\u093F\u092F\u093E)" : "Activated Salesman (\u0938\u0947\u0932\u094D\u0938\u092E\u0948\u0928 \u0938\u0941\u091A\u093E\u0930\u0942 \u0915\u093F\u092F\u093E)";
    }
    await createLog(req.user.id, actName, { targetUserId: id, name, status, shopId });
    res.json(updatedUser[0]);
  } catch (err) {
    return res.status(500).json({ error: "Internal server error while updating user" });
  }
});
router2.delete("/:id", requireRole(["owner", "admin"]), async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await db.select().from(users).where((0, import_drizzle_orm3.eq)(users.id, id));
    if (existing.length === 0) return res.status(404).json({ error: "User not found" });
    if (req.user.role === "owner" && existing[0].ownerId !== req.user.id) {
      return res.status(403).json({ error: "Unauthorized" });
    }
    await db.delete(users).where((0, import_drizzle_orm3.eq)(users.id, id));
    await createLog(req.user.id, "Deleted User (\u092F\u0942\u091C\u0930 \u0939\u091F\u093E\u092F\u093E)", { targetUserId: id, name: existing[0].name, username: existing[0].username, role: existing[0].role });
    res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Internal server error while deleting user" });
  }
});
router2.get("/me", async (req, res) => {
  const { passwordHash, ...safeUser } = req.user;
  res.json(safeUser);
});

// src/server/routes/groups.ts
var import_express3 = require("express");
var import_drizzle_orm4 = require("drizzle-orm");
var router3 = (0, import_express3.Router)();
router3.use(authenticate);
router3.get("/", async (req, res) => {
  if (req.user.role === "admin") {
    const allGroups = await db.select().from(groups);
    return res.json(allGroups);
  } else if (req.user.role === "owner") {
    const ownerGroups = await db.select().from(groups).where((0, import_drizzle_orm4.eq)(groups.ownerId, req.user.id));
    return res.json(ownerGroups);
  }
  return res.status(403).json({ error: "Forbidden" });
});
router3.post("/", requireRole(["owner", "admin"]), async (req, res) => {
  const { name, icon } = req.body;
  const newGroup = await db.insert(groups).values({
    id: "grp_" + Date.now(),
    name,
    icon,
    ownerId: req.user.role === "owner" ? req.user.id : req.body.ownerId,
    createdAt: Date.now()
  }).returning();
  res.json(newGroup[0]);
});
router3.put("/:id", requireRole(["owner", "admin"]), async (req, res) => {
  const { id } = req.params;
  const { name } = req.body;
  try {
    const updated = await db.update(groups).set({ name }).where((0, import_drizzle_orm4.eq)(groups.id, id)).returning();
    if (updated.length === 0) return res.status(404).json({ error: "Group not found" });
    res.json(updated[0]);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});
router3.delete("/:id", requireRole(["owner", "admin"]), async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(groups).where((0, import_drizzle_orm4.eq)(groups.id, id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// src/server/routes/shops.ts
var import_express4 = require("express");
var import_drizzle_orm5 = require("drizzle-orm");
var router4 = (0, import_express4.Router)();
router4.use(authenticate);
router4.get("/", async (req, res) => {
  const allShops = await db.select().from(shops);
  res.json(allShops);
});
router4.post("/", requireRole(["owner", "admin"]), async (req, res) => {
  const { groupId, name, location } = req.body;
  const newShop = await db.insert(shops).values({
    id: "shp_" + Date.now(),
    groupId,
    name,
    location,
    createdAt: Date.now()
  }).returning();
  res.json(newShop[0]);
});
router4.put("/:id", requireRole(["owner", "admin"]), async (req, res) => {
  const { id } = req.params;
  const { name, location } = req.body;
  try {
    const updated = await db.update(shops).set({ name, location }).where((0, import_drizzle_orm5.eq)(shops.id, id)).returning();
    if (updated.length === 0) return res.status(404).json({ error: "Shop not found" });
    res.json(updated[0]);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});
router4.delete("/:id", requireRole(["owner", "admin"]), async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(shops).where((0, import_drizzle_orm5.eq)(shops.id, id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// src/server/routes/parchas.ts
var import_express5 = require("express");
var import_drizzle_orm6 = require("drizzle-orm");
var router5 = (0, import_express5.Router)();
router5.use(authenticate);
router5.get("/", async (req, res) => {
  let query = db.select().from(parchas).orderBy((0, import_drizzle_orm6.desc)(parchas.createdAt));
  if (req.user.role === "salesman") {
    query = db.select().from(parchas).where((0, import_drizzle_orm6.eq)(parchas.shopId, req.user.shopId)).orderBy((0, import_drizzle_orm6.desc)(parchas.createdAt));
  }
  const results = await query;
  res.json(results);
});
router5.post("/", async (req, res) => {
  const { shopId, date, englishSales, beerSales, desiSales, totalSalesAmount, expenses, amountSubmitted, outstanding, status, items, salesmanId, denominations, commissionTransactions: commTxs } = req.body;
  try {
    const finalSalesmanValue = salesmanId ? typeof salesmanId === "string" ? salesmanId : JSON.stringify(salesmanId) : req.user.id;
    const finalShopId = req.user.role === "salesman" ? req.user.shopId : shopId;
    const newParcha = await db.insert(parchas).values({
      id: "prc_" + Date.now(),
      shopId: finalShopId,
      salesmanId: finalSalesmanValue,
      date,
      englishSales,
      beerSales,
      desiSales,
      totalSalesAmount,
      expenses,
      amountSubmitted,
      outstanding,
      status: status || "draft",
      createdAt: Date.now(),
      updatedAt: Date.now()
    }).returning();
    const parchaId = newParcha[0].id;
    if (items && items.length > 0) {
      await db.insert(parchaItems).values(
        items.map((item) => ({
          id: "itm_" + Date.now() + Math.random(),
          parchaId,
          productId: item.productId,
          category: item.category,
          name: item.name,
          openB: item.openB || 0,
          openH: item.openH || 0,
          openQ: item.openQ || 0,
          amadB: item.amadB || 0,
          amadH: item.amadH || 0,
          amadQ: item.amadQ || 0,
          bhejanB: item.bhejanB || 0,
          bhejanH: item.bhejanH || 0,
          bhejanQ: item.bhejanQ || 0,
          closeB: item.closeB || 0,
          closeH: item.closeH || 0,
          closeQ: item.closeQ || 0,
          saleB: item.saleB || 0,
          saleH: item.saleH || 0,
          saleQ: item.saleQ || 0,
          rateB: item.rateB || 0,
          rateH: item.rateH || 0,
          rateQ: item.rateQ || 0,
          totalAmount: item.totalAmount || 0
        }))
      );
    }
    if (denominations) {
      await db.insert(parchaDenominations).values({
        parchaId,
        note500: Number(denominations.note500) || 0,
        note200: Number(denominations.note200) || 0,
        note100: Number(denominations.note100) || 0,
        note50: Number(denominations.note50) || 0,
        note20: Number(denominations.note20) || 0,
        note10: Number(denominations.note10) || 0,
        note5: Number(denominations.note5) || 0,
        coins: Number(denominations.coins) || 0
      });
    }
    if (commTxs && commTxs.length > 0) {
      await db.insert(commissionTransactions).values(
        commTxs.map((t) => ({
          id: "ct_" + Date.now() + "_" + Math.floor(Math.random() * 1e3),
          parchaId,
          agentId: t.agentId,
          items: typeof t.items === "string" ? t.items : JSON.stringify(t.items),
          totalAmount: Number(t.totalAmount) || 0,
          previousBalance: Number(t.previousBalance) || 0,
          amountPaid: Number(t.amountPaid) || 0,
          remainingBalance: Number(t.remainingBalance) || 0,
          createdAt: Date.now()
        }))
      );
    }
    await createLog(req.user.id, `Created Parcha (${status === "locked" ? "Submitted" : "Draft"}) (\u092A\u0930\u094D\u091A\u093E \u092C\u0928\u093E\u092F\u093E)`, {
      parchaId,
      date,
      shopId: finalShopId,
      totalSalesAmount,
      amountSubmitted,
      outstanding,
      salesmen: finalSalesmanValue
    });
    res.json(newParcha[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create Parcha" });
  }
});
router5.get("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const parcha = await db.select().from(parchas).where((0, import_drizzle_orm6.eq)(parchas.id, id));
    if (parcha.length === 0) return res.status(404).json({ error: "Parcha not found" });
    if (req.user.role === "salesman" && parcha[0].shopId !== req.user.shopId) {
      return res.status(403).json({ error: "Unauthorized" });
    }
    const items = await db.select().from(parchaItems).where((0, import_drizzle_orm6.eq)(parchaItems.parchaId, id));
    const denomData = await db.select().from(parchaDenominations).where((0, import_drizzle_orm6.eq)(parchaDenominations.parchaId, id));
    const denominations = denomData[0] || {
      note500: 0,
      note200: 0,
      note100: 0,
      note50: 0,
      note20: 0,
      note10: 0,
      note5: 0,
      coins: 0
    };
    const ctList = await db.select().from(commissionTransactions).where((0, import_drizzle_orm6.eq)(commissionTransactions.parchaId, id));
    const commissionTransactionsData = ctList.map((t) => ({
      ...t,
      items: typeof t.items === "string" ? JSON.parse(t.items) : t.items
    }));
    res.json({
      ...parcha[0],
      items,
      denominations,
      commissionTransactions: commissionTransactionsData
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch parcha" });
  }
});
router5.put("/:id", async (req, res) => {
  const { id } = req.params;
  const { englishSales, beerSales, desiSales, totalSalesAmount, expenses, amountSubmitted, outstanding, status, items, salesmanId, denominations, commissionTransactions: commTxs } = req.body;
  try {
    const existing = await db.select().from(parchas).where((0, import_drizzle_orm6.eq)(parchas.id, id));
    if (existing.length === 0) return res.status(404).json({ error: "Not found" });
    if (req.user.role === "salesman") {
      if (existing[0].shopId !== req.user.shopId) return res.status(403).json({ error: "Unauthorized" });
      if (existing[0].status === "locked") return res.status(403).json({ error: "Cannot modify locked parcha" });
    }
    const finalSalesmanValue = salesmanId ? typeof salesmanId === "string" ? salesmanId : JSON.stringify(salesmanId) : existing[0].salesmanId;
    await db.update(parchas).set({
      salesmanId: finalSalesmanValue,
      englishSales,
      beerSales,
      desiSales,
      totalSalesAmount,
      expenses,
      amountSubmitted,
      outstanding,
      status: status || existing[0].status,
      updatedAt: Date.now()
    }).where((0, import_drizzle_orm6.eq)(parchas.id, id));
    await db.delete(parchaItems).where((0, import_drizzle_orm6.eq)(parchaItems.parchaId, id));
    if (items && items.length > 0) {
      await db.insert(parchaItems).values(
        items.map((item) => ({
          id: "itm_" + Date.now() + Math.random(),
          parchaId: id,
          productId: item.productId,
          category: item.category,
          name: item.name,
          openB: item.openB || 0,
          openH: item.openH || 0,
          openQ: item.openQ || 0,
          amadB: item.amadB || 0,
          amadH: item.amadH || 0,
          amadQ: item.amadQ || 0,
          bhejanB: item.bhejanB || 0,
          bhejanH: item.bhejanH || 0,
          bhejanQ: item.bhejanQ || 0,
          closeB: item.closeB || 0,
          closeH: item.closeH || 0,
          closeQ: item.closeQ || 0,
          saleB: item.saleB || 0,
          saleH: item.saleH || 0,
          saleQ: item.saleQ || 0,
          rateB: item.rateB || 0,
          rateH: item.rateH || 0,
          rateQ: item.rateQ || 0,
          totalAmount: item.totalAmount || 0
        }))
      );
    }
    await db.delete(parchaDenominations).where((0, import_drizzle_orm6.eq)(parchaDenominations.parchaId, id));
    if (denominations) {
      await db.insert(parchaDenominations).values({
        parchaId: id,
        note500: Number(denominations.note500) || 0,
        note200: Number(denominations.note200) || 0,
        note100: Number(denominations.note100) || 0,
        note50: Number(denominations.note50) || 0,
        note20: Number(denominations.note20) || 0,
        note10: Number(denominations.note10) || 0,
        note5: Number(denominations.note5) || 0,
        coins: Number(denominations.coins) || 0
      });
    }
    await db.delete(commissionTransactions).where((0, import_drizzle_orm6.eq)(commissionTransactions.parchaId, id));
    if (commTxs && commTxs.length > 0) {
      await db.insert(commissionTransactions).values(
        commTxs.map((t) => ({
          id: "ct_" + Date.now() + "_" + Math.floor(Math.random() * 1e3),
          parchaId: id,
          agentId: t.agentId,
          items: typeof t.items === "string" ? t.items : JSON.stringify(t.items),
          totalAmount: Number(t.totalAmount) || 0,
          previousBalance: Number(t.previousBalance) || 0,
          amountPaid: Number(t.amountPaid) || 0,
          remainingBalance: Number(t.remainingBalance) || 0,
          createdAt: Date.now()
        }))
      );
    }
    await createLog(req.user.id, `Updated Parcha (${status === "locked" ? "Submitted" : "Draft"}) (\u092A\u0930\u094D\u091A\u093E \u0905\u092A\u0921\u0947\u091F \u0915\u093F\u092F\u093E)`, {
      parchaId: id,
      date: existing[0].date,
      status: status || existing[0].status,
      totalSalesAmount,
      amountSubmitted,
      salesmen: finalSalesmanValue
    });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update parcha" });
  }
});
router5.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await db.select().from(parchas).where((0, import_drizzle_orm6.eq)(parchas.id, id));
    if (existing.length === 0) return res.status(404).json({ error: "Not found" });
    if (req.user.role === "salesman") {
      if (existing[0].shopId !== req.user.shopId) return res.status(403).json({ error: "Unauthorized" });
      if (existing[0].status === "locked") return res.status(403).json({ error: "Cannot delete locked parcha" });
    }
    await db.delete(parchaItems).where((0, import_drizzle_orm6.eq)(parchaItems.parchaId, id));
    await db.delete(parchaDenominations).where((0, import_drizzle_orm6.eq)(parchaDenominations.parchaId, id));
    await db.delete(commissionTransactions).where((0, import_drizzle_orm6.eq)(commissionTransactions.parchaId, id));
    await db.delete(parchas).where((0, import_drizzle_orm6.eq)(parchas.id, id));
    await createLog(req.user.id, "Deleted Parcha (\u092A\u0930\u094D\u091A\u093E \u0939\u091F\u093E\u092F\u093E)", {
      parchaId: id,
      date: existing[0].date,
      shopId: existing[0].shopId
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete" });
  }
});
router5.get("/commission/agents", async (req, res) => {
  try {
    const shopId = req.user.role === "salesman" ? req.user.shopId : req.query.shopId;
    if (!shopId) return res.status(400).json({ error: "shopId is required" });
    const agents = await db.select().from(commissionAgents).where((0, import_drizzle_orm6.eq)(commissionAgents.shopId, shopId));
    res.json(agents);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch commission agents" });
  }
});
router5.post("/commission/agents", async (req, res) => {
  const { name, phone, shopId } = req.body;
  try {
    const finalShopId = req.user.role === "salesman" ? req.user.shopId : shopId;
    if (!finalShopId) return res.status(400).json({ error: "shopId is required" });
    const newAgent = await db.insert(commissionAgents).values({
      id: "agt_" + Date.now() + "_" + Math.floor(Math.random() * 1e3),
      shopId: finalShopId,
      name,
      phone,
      createdAt: Date.now()
    }).returning();
    res.json(newAgent[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create commission agent" });
  }
});
router5.get("/commission/rates/:agentId", async (req, res) => {
  const { agentId } = req.params;
  try {
    const rates = await db.select().from(commissionAgentRates).where((0, import_drizzle_orm6.eq)(commissionAgentRates.agentId, agentId));
    res.json(rates);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch personalized rates" });
  }
});
router5.post("/commission/rates/:agentId", async (req, res) => {
  const { agentId } = req.params;
  const { rates } = req.body;
  try {
    await db.delete(commissionAgentRates).where((0, import_drizzle_orm6.eq)(commissionAgentRates.agentId, agentId));
    if (rates && rates.length > 0) {
      await db.insert(commissionAgentRates).values(
        rates.map((r) => ({
          id: "rt_" + Date.now() + "_" + Math.floor(Math.random() * 1e3),
          agentId,
          productId: r.productId,
          priceBottle: Number(r.priceBottle) || 0,
          priceHalf: Number(r.priceHalf) || 0,
          priceQuarter: Number(r.priceQuarter) || 0
        }))
      );
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save personalized rates" });
  }
});
router5.get("/commission/previous-balance/:agentId", async (req, res) => {
  const { agentId } = req.params;
  const beforeDate = req.query.beforeDate || "9999-12-31";
  try {
    const txs = await db.select().from(commissionTransactions).where((0, import_drizzle_orm6.eq)(commissionTransactions.agentId, agentId));
    if (txs.length === 0) {
      return res.json({ previousBalance: 0 });
    }
    const parchaList = await db.select().from(parchas);
    const parchaMap = new Map(parchaList.map((p) => [p.id, p]));
    const sortedTxs = txs.map((t) => ({
      ...t,
      parchaDate: parchaMap.get(t.parchaId)?.date || "",
      parchaCreated: parchaMap.get(t.parchaId)?.createdAt || 0
    })).filter((t) => t.parchaDate < beforeDate).sort((a, b) => b.parchaDate.localeCompare(a.parchaDate) || b.parchaCreated - a.parchaCreated);
    const latestTx = sortedTxs[0];
    res.json({ previousBalance: latestTx ? latestTx.remainingBalance : 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ previousBalance: 0 });
  }
});
router5.get("/stock-arrivals/list", async (req, res) => {
  try {
    const shopId = req.user.role === "salesman" ? req.user.shopId : req.query.shopId;
    if (!shopId) return res.status(400).json({ error: "shopId is required" });
    const dateFilter = req.query.date;
    let arrivalsQuery = db.select().from(stockArrivals).where((0, import_drizzle_orm6.eq)(stockArrivals.shopId, shopId));
    const results = await arrivalsQuery;
    let filtered = results;
    if (dateFilter) {
      filtered = results.filter((a) => a.date === dateFilter);
    }
    filtered.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    res.json(filtered);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch stock arrivals" });
  }
});
router5.post("/stock-arrivals/new", async (req, res) => {
  const { date, productId, qtyB, qtyH, qtyQ, receiptDetails, shopId } = req.body;
  try {
    const finalShopId = req.user.role === "salesman" ? req.user.shopId : shopId;
    if (!finalShopId) return res.status(400).json({ error: "shopId is required" });
    const newArrival = await db.insert(stockArrivals).values({
      id: "arr_" + Date.now() + "_" + Math.floor(Math.random() * 1e3),
      shopId: finalShopId,
      date,
      productId,
      qtyB: Number(qtyB) || 0,
      qtyH: Number(qtyH) || 0,
      qtyQ: Number(qtyQ) || 0,
      receiptDetails,
      createdAt: Date.now()
    }).returning();
    await createLog(req.user.id, `Recorded Stock Arrival (\u092E\u093E\u0932 \u0906\u092E\u0926 \u0926\u0930\u094D\u091C \u0915\u0940)`, {
      arrivalId: newArrival[0].id,
      date,
      productId,
      shopId: finalShopId
    });
    res.json(newArrival[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to record stock arrival" });
  }
});
router5.delete("/stock-arrivals/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await db.select().from(stockArrivals).where((0, import_drizzle_orm6.eq)(stockArrivals.id, id));
    if (existing.length === 0) return res.status(404).json({ error: "Not found" });
    if (req.user.role === "salesman" && existing[0].shopId !== req.user.shopId) {
      return res.status(403).json({ error: "Unauthorized" });
    }
    await db.delete(stockArrivals).where((0, import_drizzle_orm6.eq)(stockArrivals.id, id));
    await createLog(req.user.id, `Deleted Stock Arrival (\u092E\u093E\u0932 \u0906\u092E\u0926 \u0935\u093F\u0935\u0930\u0923 \u0939\u091F\u093E\u092F\u093E)`, {
      arrivalId: id,
      date: existing[0].date,
      productId: existing[0].productId,
      shopId: existing[0].shopId
    });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete stock arrival" });
  }
});

// src/server/routes/products.ts
var import_express6 = require("express");
var import_uuid = require("uuid");
var import_drizzle_orm7 = require("drizzle-orm");
var productsRouter = (0, import_express6.Router)();
productsRouter.use(authenticate);
productsRouter.get("/shop", async (req, res) => {
  if (!req.user.shopId) {
    return res.status(400).json({ error: "User is not assigned to a shop" });
  }
  const shopRes = await db.select().from(shops).where((0, import_drizzle_orm7.eq)(shops.id, req.user.shopId));
  if (shopRes.length === 0) {
    return res.status(404).json({ error: "Shop not found" });
  }
  const allProducts = await db.select().from(products).where((0, import_drizzle_orm7.eq)(products.groupId, shopRes[0].groupId));
  res.json(allProducts);
});
productsRouter.get("/:groupId", async (req, res) => {
  const { groupId } = req.params;
  const allProducts = await db.select().from(products).where((0, import_drizzle_orm7.eq)(products.groupId, groupId));
  res.json(allProducts);
});
productsRouter.post("/", async (req, res) => {
  if (req.user.role !== "admin" && req.user.role !== "owner") {
    return res.status(403).json({ error: "Only owners can manage products" });
  }
  const { id, groupId, category, name, priceBottle, priceHalf, priceQuarter } = req.body;
  if (id) {
    await db.update(products).set({
      category,
      name,
      priceBottle,
      priceHalf,
      priceQuarter
    }).where((0, import_drizzle_orm7.eq)(products.id, id));
    const updated = await db.select().from(products).where((0, import_drizzle_orm7.eq)(products.id, id));
    return res.json(updated[0]);
  } else {
    const newId = (0, import_uuid.v4)();
    await db.insert(products).values({
      id: newId,
      groupId,
      category,
      name,
      priceBottle: priceBottle || 0,
      priceHalf: priceHalf || 0,
      priceQuarter: priceQuarter || 0,
      createdAt: Date.now()
    });
    const [created] = await db.select().from(products).where((0, import_drizzle_orm7.eq)(products.id, newId));
    res.status(201).json(created);
  }
});
productsRouter.delete("/:id", async (req, res) => {
  if (req.user.role !== "admin" && req.user.role !== "owner") {
    return res.status(403).json({ error: "Only owners can manage products" });
  }
  const { id } = req.params;
  await db.delete(products).where((0, import_drizzle_orm7.eq)(products.id, id));
  res.json({ success: true });
});

// src/server/routes/logs.ts
var import_express7 = require("express");
var import_drizzle_orm8 = require("drizzle-orm");
var router6 = (0, import_express7.Router)();
router6.use(authenticate);
router6.use(requireRole(["owner", "admin"]));
router6.get("/", async (req, res) => {
  try {
    let result;
    if (req.user.role === "admin") {
      result = await db.select({
        id: logs.id,
        userId: logs.userId,
        action: logs.action,
        details: logs.details,
        timestamp: logs.timestamp,
        userName: users.name,
        userRole: users.role,
        userUsername: users.username
      }).from(logs).leftJoin(users, (0, import_drizzle_orm8.eq)(logs.userId, users.id)).orderBy((0, import_drizzle_orm8.desc)(logs.timestamp));
    } else {
      result = await db.select({
        id: logs.id,
        userId: logs.userId,
        action: logs.action,
        details: logs.details,
        timestamp: logs.timestamp,
        userName: users.name,
        userRole: users.role,
        userUsername: users.username
      }).from(logs).leftJoin(users, (0, import_drizzle_orm8.eq)(logs.userId, users.id)).where(
        (0, import_drizzle_orm8.or)(
          (0, import_drizzle_orm8.eq)(logs.userId, req.user.id),
          (0, import_drizzle_orm8.eq)(users.ownerId, req.user.id)
        )
      ).orderBy((0, import_drizzle_orm8.desc)(logs.timestamp));
    }
    res.json(result);
  } catch (err) {
    console.error("Failed to fetch logs:", err);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

// server.ts
async function startServer() {
  const app = (0, import_express8.default)();
  const PORT = 3e3;
  app.use((0, import_cors.default)());
  app.use(import_express8.default.json());
  app.use("/api/auth", router);
  app.use("/api/users", router2);
  app.use("/api/groups", router3);
  app.use("/api/shops", router4);
  app.use("/api/parchas", router5);
  app.use("/api/products", productsRouter);
  app.use("/api/logs", router6);
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path2.default.join(process.cwd(), "dist");
    app.use(import_express8.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path2.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
