// Lets `node --test` load the app's TypeScript: resolves "@/…" and extensionless imports.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const src = new URL("../src/", import.meta.url);
const tests = new URL("./", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    const base = specifier.startsWith("@/")
      ? new URL(specifier.slice(2), src)
      : specifier.startsWith(".") && (context.parentURL?.startsWith(src.href) || context.parentURL?.startsWith(tests.href))
        ? new URL(specifier, context.parentURL)
        : null;
    if (base)
      for (const ext of ["", ".ts", ".tsx"]) {
        const file = fileURLToPath(base) + ext;
        if (/\.tsx?$/.test(file) && existsSync(file)) return { url: pathToFileURL(file).href, shortCircuit: true, format: "module-typescript" };
      }
    return next(specifier, context);
  },
});
