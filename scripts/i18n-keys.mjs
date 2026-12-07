// Lists every piece of interface text, so the Swahili file can be checked.
import ts from "typescript";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const TABLES = new Set(["CONDITION_LABELS", "STATUS_LABELS", "PICKUP_SLOTS", "REPORT_LABELS", "NOTIFICATION_TEXT", "FAQ", "STEPS", "QUICK", "NAMES", "LINKS", "DEMO_ACCOUNTS", "BUNDLE_NAME", "line", "label", "audience", "screens"]);
const PROPS = new Set(["label", "help", "message", "about", "error"]);
const ATTRS = new Set(["submit", "success", "sections"]);
const THROWS = new Set(["bad", "HttpError", "QueueError", "OfflineError", "ApiError"]);

const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(p) ? [p] : [];
});

/** Words meant for people: they start with a capital, a brace or have a space. */
const readable = (s) => /^[A-Z{]/.test(s) || /\s/.test(s);

export function collectKeys(root = "src") {
  const keys = new Set();
  for (const file of files(root)) {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const strings = (node, filter = readable) => {
      if (ts.isStringLiteralLike(node)) {
        const parent = node.parent;
        // Skip comparison values, property names and element lookups.
        if (ts.isBinaryExpression(parent) && parent.operatorToken.kind !== ts.SyntaxKind.QuestionQuestionToken) return;
        if ((ts.isPropertyAssignment(parent) && parent.name === node) || ts.isElementAccessExpression(parent)) return;
        if (filter(node.text)) keys.add(node.text);
        return;
      }
      ts.forEachChild(node, (child) => strings(child, filter));
    };
    const visit = (node) => {
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const name = node.expression.getText();
        const args = node.arguments ?? [];
        if ((name === "t" || name === "tr") && args[0]) strings(args[0], () => true);
        else if (name === "translate" && args[1]) strings(args[1]);
        else if (THROWS.has(name)) args.forEach((a) => strings(a, (s) => /\s|\.$/.test(s)));
        else if (/\.(min|max|regex|refine)$/.test(name) && args.length > 1) strings(args[args.length - 1], (s) => /\.$/.test(s));
      }
      if (ts.isPropertyAssignment(node) && PROPS.has(node.name.getText()) && ts.isStringLiteralLike(node.initializer) && readable(node.initializer.text))
        keys.add(node.initializer.text);
      if (ts.isVariableDeclaration(node) && TABLES.has(node.name.getText()) && node.initializer) strings(node.initializer, (s) => /^[A-Z{]/.test(s) || /\s/.test(s));
      if (ts.isJsxAttribute(node) && ATTRS.has(node.name.getText()) && node.initializer) strings(node.initializer);
      if (ts.isJsxAttribute(node) && node.name.getText() === "title" && /TextPage/.test(node.parent.parent.tagName?.getText() ?? "") && node.initializer) strings(node.initializer);
      if (ts.isJsxAttribute(node) && node.name.getText() === "options" && node.initializer) strings(node.initializer, (s) => /^[A-Z]/.test(s));
      if (ts.isPropertyAssignment(node) && node.name.getText() === "options") strings(node.initializer, (s) => /^[A-Z]/.test(s));
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && node.left.getText().startsWith("missing."))
        strings(node.right);
      // [["fixed", "Fixed price"], ...] style lists rendered through t().
      if (ts.isArrayLiteralExpression(node) && node.elements.length >= 2 && node.elements.every(ts.isArrayLiteralExpression))
        node.elements.forEach((row) => row.elements.forEach((cell) => ts.isStringLiteralLike(cell) && /^[A-Z]/.test(cell.text) && !/^(Rongai|[A-Z][a-z]+[A-Z])/.test(cell.text) && !file.includes("areas") && keys.add(cell.text)));
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return [...keys].filter((k) => k.trim() && !/^[\d\s./%-]+$/.test(k)).sort();
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(collectKeys(), null, 0));
