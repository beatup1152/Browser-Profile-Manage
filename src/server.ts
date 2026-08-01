import express, { type NextFunction, type Request, type Response } from "express";
import session from "express-session";
import { join } from "node:path";
import { openDb, runMigrations } from "./db";
import { verifyOperatorLogin } from "./auth";
import { getOrCreateSessionSecret } from "./keychain";

declare module "express-session" {
  interface SessionData {
    operatorId?: number;
    operatorName?: string;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.session.operatorId) {
    res.redirect("/login.html");
    return;
  }
  next();
}

async function main() {
  const db = openDb();
  runMigrations(db);

  const sessionSecret = (await getOrCreateSessionSecret()).toString("hex");

  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use(express.static(join(__dirname, "..", "public")));
  app.use(
    session({
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      },
    })
  );

  app.post("/login", async (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      res.redirect("/login.html?error=1");
      return;
    }

    const operator = await verifyOperatorLogin(db, email, password);
    if (!operator) {
      res.redirect("/login.html?error=1");
      return;
    }

    req.session.regenerate((err) => {
      if (err) {
        res.status(500).send("Login failed");
        return;
      }
      req.session.operatorId = operator.id;
      req.session.operatorName = operator.name;
      res.redirect("/");
    });
  });

  app.post("/logout", (req: Request, res: Response) => {
    req.session.destroy(() => res.redirect("/login.html"));
  });

  app.get("/", requireAuth, (req: Request, res: Response) => {
    res.send(
      `<p>Logged in as ${escapeHtml(req.session.operatorName ?? "")}.</p>` +
        `<form method="post" action="/logout"><button>Log out</button></form>`
    );
  });

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => console.log(`listening on http://localhost:${port}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
