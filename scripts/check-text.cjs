// Finds text or numbers that would be drawn outside a <T>/<Text>: a crash on the phone that the web build hides.
const path = require('path'), ts = require(path.join(__dirname, '../app/node_modules/typescript'));
const root = path.join(__dirname, '../app'), cfg = ts.parseJsonConfigFileContent(ts.readConfigFile(root + '/tsconfig.json', ts.sys.readFile).config, ts.sys, root);
const prog = ts.createProgram(cfg.fileNames, cfg.options), ck = prog.getTypeChecker();
let bad = 0;
const say = (n, m) => { const f = n.getSourceFile(), p = f.getLineAndCharacterOfPosition(n.getStart()); bad++; console.log(`${path.relative(root, f.fileName)}:${p.line + 1}:${p.character + 1} ${m}: ${n.getText().slice(0, 110).replace(/\n/g, ' ')}`); };
const TEXTY = /^(T|Text|Animated\.Text|CardHead)$/; // CardHead takes a string and wraps it
for (const f of prog.getSourceFiles()) {
  if (f.fileName.includes('node_modules') || !f.fileName.endsWith('.tsx')) continue;
  const walk = (n) => {
    if ((ts.isJsxElement(n) || ts.isJsxFragment(n))) {
      let q = n; while (q && ts.isJsxFragment(q)) { q = q.parent; while (q && !ts.isJsxElement(q) && !ts.isJsxFragment(q)) q = q.parent; }
      const tag = q && ts.isJsxElement(q) ? q.openingElement.tagName.getText() : '';
      if (!TEXTY.test(tag)) for (const c of n.children) {
        if (ts.isJsxText(c) && !c.containsOnlyTriviaWhiteSpaces) say(c, 'text');
        if (ts.isJsxExpression(c) && c.expression) {
          const t = ck.getTypeAtLocation(c.expression), l = t.isUnion() ? t.types : [t];
          const plain = ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike, none = ts.TypeFlags.BooleanLike | ts.TypeFlags.Undefined | ts.TypeFlags.Null;
          // A ReactNode prop is checked where it is filled in.
          const slot = /ReactNode|ReactElement/.test(ck.typeToString(t)) || l.some((x) => /Iterable|Promise/.test(ck.typeToString(x)));
          if (!slot && l.some((x) => x.flags & plain) || (l.every((x) => x.flags & (plain | none)) && l.some((x) => x.flags & plain))) say(c, `may be ${ck.typeToString(t).slice(0, 40)}`);
        }
      }
    }
    ts.forEachChild(n, walk);
  };
  walk(f);
}
console.log(bad ? `${bad} problems` : 'clean'); process.exit(bad ? 1 : 0);
