import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./src/db/mongo";

import { router as authRouter } from "./src/server/routes/auth";
import { router as usersRouter } from "./src/server/routes/users";
import { router as groupsRouter } from "./src/server/routes/groups";
import { router as shopsRouter } from "./src/server/routes/shops";
import { router as parchasRouter } from "./src/server/routes/parchas";
import { productsRouter } from "./src/server/routes/products";
import { router as logsRouter } from "./src/server/routes/logs";
import { router as commissionRouter } from "./src/server/routes/commission";
import { router as shreeSheshRouter } from "./src/server/routes/shreeshesh";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  await connectDB();

  app.use(cors());
  app.use(express.json());

  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/groups", groupsRouter);
  app.use("/api/shops", shopsRouter);
  app.use("/api/parchas", parchasRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/logs", logsRouter);
  app.use("/api/commission", commissionRouter);
  app.use("/api/shreeshesh", shreeSheshRouter);

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
