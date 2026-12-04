import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, writeFileSync } from "node:fs";
const [subject, ...changes] = process.argv.slice(2);
if (!subject || !changes.length) {
  console.error('Usage: npm run commit -- "feat: short subject" "What changed" "Validation: ..."');
  process.exit(1);
}
if (subject.includes("\n") || changes.some(c => c.includes("\n"))) throw new Error("Use one line per argument.");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const staged = git("diff", "--cached", "--name-only");
if (!staged) throw new Error("Stage the files you want to commit with git add first.");
const file = "COMMIT_LOG.md";
if (!existsSync(file)) writeFileSync(file, "# Commit log\n\nEach entry is included in the commit it describes. Match subjects with `git log --oneline -- COMMIT_LOG.md`.\n");
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
appendFileSync(file, `\n## ${date} — ${subject}\n\n${changes.map(c => `- ${c}`).join("\n")}\n`);
git("add", "--", file);
try { console.log(git("commit", "-m", subject)); }
catch { console.error("Commit failed. The log entry remains staged; fix the cause and run git commit directly to avoid a duplicate entry."); process.exit(1); }
