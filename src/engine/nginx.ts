export interface NginxSyntaxError {
  line: number;
  message: string;
}

interface Frame {
  name: string;
  seen: Set<string>;
}

const SINGLE_USE = new Set(["proxy_pass", "root"]);
const SERVER_ONLY = new Set(["listen", "server_name"]);

export function nginxSyntaxError(source: string): NginxSyntaxError | null {
  const stack: Frame[] = [];
  let line = 1;
  let statementLine = 1;
  let buffer = "";
  let inComment = false;

  const inside = (name: string) => stack.some((frame) => frame.name === name);
  const notAllowed = (name: string): NginxSyntaxError => ({ line: statementLine, message: `"${name}" directive is not allowed here` });

  for (const char of source) {
    if (char === "\n") {
      line += 1;
      inComment = false;
      buffer += " ";
      continue;
    }
    if (inComment) continue;
    if (char === "#") {
      inComment = true;
      continue;
    }
    if (char !== ";" && char !== "{" && char !== "}") {
      if (!buffer.trim()) statementLine = line;
      buffer += char;
      continue;
    }
    const words = buffer.trim().split(/\s+/).filter(Boolean);
    const name = words[0];
    buffer = "";
    if (char === "}") {
      if (name) return { line: statementLine, message: `directive "${name}" is not terminated by ";"` };
      if (!stack.length) return { line, message: 'unexpected "}"' };
      stack.pop();
      continue;
    }
    if (!name) return { line, message: `unexpected "${char}"` };
    if (char === "{") {
      if (name === "server" && (inside("server") || inside("location"))) return notAllowed(name);
      if (name === "location" && !inside("server")) return notAllowed(name);
      stack.push({ name, seen: new Set() });
      continue;
    }
    const frame = stack[stack.length - 1];
    if (name === "proxy_pass" && !inside("location")) return notAllowed(name);
    if (SERVER_ONLY.has(name) && frame?.name !== "server") return notAllowed(name);
    if (words.length < 2) return { line: statementLine, message: `invalid number of arguments in "${name}" directive` };
    if (frame && SINGLE_USE.has(name)) {
      if (frame.seen.has(name)) return { line: statementLine, message: `"${name}" directive is duplicate` };
      frame.seen.add(name);
    }
  }
  const trailing = buffer.trim().split(/\s+/).filter(Boolean)[0];
  if (trailing) return { line: statementLine, message: `directive "${trailing}" is not terminated by ";"` };
  if (stack.length) return { line, message: 'unexpected end of file, expecting "}"' };
  return null;
}
