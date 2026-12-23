// The plugin directory blocks mod code whose use of `$` it can't read plainly, and `claude plugin validate`
// does not check that. This does, for the shapes known to be blocked. Run: node .github/check-mod-code.cjs
const fs = require('fs')
const path = require('path')
const ts = require('typescript')

const dir = path.join(__dirname, '..', 'hooks')
const RESERVED = ['on', 'next', 'e', 'h', 'Fragment']
let found = 0

for (const file of fs.readdirSync(dir).filter(f => /\.tsx?$/.test(f))) {
  const sf = ts.createSourceFile(file, fs.readFileSync(path.join(dir, file), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const report = (node, why) => {
    found++
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
    console.log(`hooks/${file}:${line + 1}: ${why}: ${node.getText(sf).slice(0, 80).replace(/\s+/g, ' ')}`)
  }
  // `$` may go whole to these: functions at the top of this file, and Claude Code's own read and update.
  const helpers = new Set(['read', 'update'])
  for (const s of sf.statements) if (ts.isFunctionDeclaration(s) && s.name) helpers.add(s.name.text)

  const isHookParam = p => ts.isParameter(p) && p.parent.parameters[0]?.name.getText(sf) === '$' && ts.isCallExpression(p.parent.parent)
  const isRegister = p => ts.isParameter(p) && p.name.getText(sf) === 'on'
  const isDeclared = id => {
    const p = id.parent
    return (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isBindingElement(p) || ts.isImportSpecifier(p)) && p.name === id
  }
  const checkDollar = id => {
    const p = id.parent
    if (ts.isParameter(p)) return
    if (ts.isCallExpression(p) && p.arguments.includes(id)) {
      if (!ts.isIdentifier(p.expression) || !helpers.has(p.expression.text)) report(p, '$ goes to a function that is not declared at the top of this file')
      return
    }
    const method = p.parent
    if (!ts.isPropertyAccessExpression(p) || !ts.isPropertyAccessExpression(method) || !ts.isCallExpression(method.parent) || method.parent.expression !== method) {
      // The one property read: the folder cockpit runs from.
      if (method.parent.getText(sf) !== 'return $.plugin.root') report(method, 'not a plain $.noun.method(...) call')
      return
    }
    let up = method.parent.parent
    if (ts.isAwaitExpression(up) || ts.isVoidExpression(up)) up = up.parent
    const isPlain = ts.isExpressionStatement(up) || ts.isVariableDeclaration(up) || ts.isReturnStatement(up) || ts.isArrowFunction(up) || (ts.isBinaryExpression(up) && up.operatorToken.kind === ts.SyntaxKind.EqualsToken)
    if (!isPlain) report(method.parent, 'a $ call inside another expression; give it a line of its own')
  }
  const visit = node => {
    if (ts.isIdentifier(node)) {
      if (node.text === '$') checkDollar(node)
      if (RESERVED.includes(node.text) && isDeclared(node) && !isHookParam(node.parent) && !isRegister(node.parent)) report(node.parent, `the name ${node.text} is kept for hooks`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
}
if (found) process.exit(1)
