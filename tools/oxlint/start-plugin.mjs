const CREATE_SERVER_FN = 'createServerFn';
const REACT_START = '@tanstack/react-start';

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

function collectCreateServerFnBindings(sourceCode) {
  const named = new Set();
  const namespaces = new Set();
  const body = sourceCode.ast && sourceCode.ast.body ? sourceCode.ast.body : [];
  for (const statement of body) {
    if (statement.type !== 'ImportDeclaration') continue;
    if (statement.importKind === 'type') continue;
    if (!statement.source || statement.source.value !== REACT_START) continue;
    for (const specifier of statement.specifiers || []) {
      if (specifier.type === 'ImportSpecifier') {
        if (
          specifier.imported &&
          specifier.imported.name === CREATE_SERVER_FN &&
          specifier.local
        ) {
          named.add(specifier.local.name);
        }
      } else if (specifier.type === 'ImportNamespaceSpecifier') {
        if (specifier.local) {
          namespaces.add(specifier.local.name);
        }
      }
    }
  }
  return { named, namespaces };
}

function accessesNamespaceCreateServerFn(callee, namespaces) {
  let current = callee;
  while (current) {
    if (current.type === 'CallExpression') {
      current = current.callee;
      continue;
    }
    if (current.type === 'MemberExpression') {
      if (
        !current.computed &&
        current.property &&
        current.property.type === 'Identifier' &&
        current.property.name === CREATE_SERVER_FN
      ) {
        const object = current.object;
        if (
          object &&
          object.type === 'Identifier' &&
          namespaces.has(object.name)
        ) {
          return true;
        }
      }
      current = current.object;
      continue;
    }
    return false;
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
    const { named, namespaces } = collectCreateServerFnBindings(
      context.sourceCode,
    );

    return {
      CallExpression(node) {
        const ancestors = context.sourceCode.getAncestors(node);
        const parent = ancestors[ancestors.length - 1];
        if (parent && parent.type === 'MemberExpression') {
          return;
        }

        const root = rootIdentifier(node.callee);
        if (!root) {
          return;
        }

        const isLiteral = root.name === CREATE_SERVER_FN;
        const isAlias = named.has(root.name);
        const isNamespace =
          namespaces.has(root.name) &&
          accessesNamespaceCreateServerFn(node.callee, namespaces);

        if (!isLiteral && !isAlias && !isNamespace) {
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
