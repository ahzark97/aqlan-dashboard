// Every check in one go: npm run test:all. The independent ones run side by
// side; the two walk-throughs follow, because they need the build and share a
// port. Touches no real data: the build points at a stand-in Supabase.
import { spawn } from "node:child_process";

const node = process.execPath;
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "http://localhost:4999", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" };
const results = [];
const run = (name, args) =>
  new Promise((done) => {
    const t = Date.now();
    let out = "";
    const p = spawn(node, args, { env });
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => {
      const ok = code === 0;
      results.push(ok);
      console.log(`${ok ? "✔" : "✖"} ${name} (${Math.round((Date.now() - t) / 1000)} s)${ok ? "" : "\n" + out.slice(-3000)}`);
      done(ok);
    });
  });

const next = "node_modules/next/dist/bin/next";
await run("page types", [next, "typegen"]);
const [, , , built] = await Promise.all([
  run("TypeScript", ["node_modules/typescript/bin/tsc", "--noEmit"]),
  run("database rules: access, money, subscriptions, two kos", ["--test", "tests/access.test.mjs", "tests/money.test.mjs", "tests/gateway.test.mjs", "tests/kos.test.mjs", "tests/papers.test.mjs", "tests/empty-rooms.test.mjs", "tests/notices.test.mjs", "tests/waitlist.test.mjs", "tests/next-tenant.test.mjs", "tests/past-tenants.test.mjs", "tests/contracts.test.mjs", "tests/doc-purge.test.mjs"]),
  run("ESLint", ["node_modules/eslint/bin/eslint.js", "src", "tests", "--quiet"]),
  run("build", [next, "build"]),
]);
if (built) {
  await run("walk-through: paying for a plan", ["tests/flow.mjs"]);
  await run("walk-through: sign-up and staff", ["tests/signup.mjs"]);
} else {
  results.push(false);
  console.log("✖ walk-throughs skipped: no build");
}
const bad = results.filter((r) => !r).length;
console.log(bad ? `\n${bad} failed.` : "\nAll passed.");
process.exit(bad ? 1 : 0);
