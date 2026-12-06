import { createServerFn as makeFn } from 'lodash';
import * as utils from 'lodash';

export function foreignAlias() {
  return makeFn({ method: 'GET' });
}

export function foreignNamespace() {
  return utils.createServerFn({ method: 'GET' });
}
