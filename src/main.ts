import { serve } from "@hono/node-server";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { Db } from "./db.js";
import { createVisionExtractor } from "./extract.js";
import { createMailer } from "./mail.js";
import { paymentEnvFrom } from "./payments.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = process.env.EXVIA_DATA ?? join(root, "data");
const db = new Db(process.env.EXVIA_DB ?? join(dataDir, "exvia.db"));
const app = createApp({
  db,
  mailer: createMailer(),
  vision: createVisionExtractor(),
  paymentEnv: paymentEnvFrom(),
  fetchFn: fetch,
  staticDir: join(root, "dist-web"),
  dataDir,
});
const port = Number(process.env.PORT ?? 4189);
serve({ fetch: app.fetch, port }, () => {
  process.stdout.write(`Doketo ouvindo na porta ${port}\n`);
});
