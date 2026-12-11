/**
 * Create a user (there is no public sign-up):
 *   npm run user:create -- <username>
 * Prompts for the password without echoing it.
 */
import "./env";
import { createInterface } from "node:readline";
import { getDb } from "@/db/client";
import { createUser } from "@/auth/usersRepo";

let pipedLines: AsyncIterator<string> | undefined;
async function nextPipedLine(): Promise<string> {
  pipedLines ??= createInterface({ input: process.stdin, crlfDelay: Infinity })[Symbol.asyncIterator]();
  const r = await pipedLines.next();
  return r.done ? "" : r.value;
}

function prompt(question: string): Promise<string> {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    if (!stdin.isTTY) {
      // Piped input: one line per prompt.
      stdout.write("\n");
      nextPipedLine().then(resolve);
      return;
    }
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u0003") process.exit(130); // Ctrl+C
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

const username = process.argv[2];
if (!username) {
  console.error("Usage: npm run user:create -- <username>");
  process.exit(1);
}

const password = await prompt("Password: ");
const again = await prompt("Confirm password: ");
if (password !== again) {
  console.error("Passwords don't match.");
  process.exit(1);
}

try {
  const user = await createUser(await getDb(), username, password);
  console.log(`✓ Created user "${user.username}" (id ${user.id})`);
  process.exit(0);
} catch (e) {
  // Never print the raw query: its params include the password hash.
  const code = (e as { cause?: { code?: string } })?.cause?.code;
  const msg = code === "23505" ? "That username already exists" : e instanceof Error && !("cause" in e && e.cause) ? e.message : "Database error";
  console.error(`✗ ${msg}`);
  process.exit(1);
}
