const RULE_MESSAGE =
  'createServerFn must be a top-level variable initializer (const x = createServerFn()...); factories/conditionals/loops are not compiled by TanStack Start';

function rootIdentifier(callee) {
  let current = callee;
  while (current) {
    if (current.type === 'Identifier') return current;
    if (current.type === 'MemberExpression') {
      current = current.object;
      continue;
    }
    if (current.type === 'CallExpression') {
      current = current.callee;
      continue;
    }
    return null;
  }
  return null;
}

function isTopLevelInitializer(node, ancestors) {
  const parent = ancestors[ancestors.length - 1];
  const declaration = ancestors[ancestors.length - 2];
  const container = ancestors[ancestors.length - 3];

  if (!parent || parent.type !== 'VariableDeclarator' || parent.init !== node) {
    return false;
  }
  if (!declaration || declaration.type !== 'VariableDeclaration') {
    return false;
  }
  if (!container) {
    return false;
  }
  if (container.type === 'Program') {
    return true;
  }
  if (container.type === 'ExportNamedDeclaration') {
    const exporter = ancestors[ancestors.length - 4];
    return Boolean(exporter && exporter.type === 'Program');
  }
  return false;
}

const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: RULE_MESSAGE,
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const ancestors = context.sourceCode.getAncestors(node);
        const parent = ancestors[ancestors.length - 1];
        if (parent && parent.type === 'MemberExpression') {
          return;
        }

        const root = rootIdentifier(node.callee);
        if (!root || root.name !== 'createServerFn') {
          return;
        }
        if (isTopLevelInitializer(node, ancestors)) {
          return;
        }

        context.report({ node, message: RULE_MESSAGE });
      },
    };
  },
};

export default {
  meta: { name: 'start' },
  rules: {
    'top-level-create-server-fn': rule,
  },
};
