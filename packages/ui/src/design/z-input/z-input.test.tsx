import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import zod from 'zod';

import { describeFormControlContract } from '../z-form/form-control-contract.test-utils';
import { ZInput } from './z-input';

describe('ZInput', () => {
  it('renders with placeholder', () => {
    render(<ZInput placeholder="请输入" />);

    expect(screen.getByPlaceholderText('请输入')).toBeInTheDocument();
  });

  it('displays the given value', () => {
    render(<ZInput value="hello" readOnly />);

    expect(screen.getByDisplayValue('hello')).toBeInTheDocument();
  });

  it('calls onValueChange on user input', async () => {
    const onChange = vi.fn();
    render(<ZInput onValueChange={onChange} />);

    await userEvent.type(screen.getByRole('textbox'), 'a');

    expect(onChange).toHaveBeenCalledWith('a');
  });

  it('forwards additional html attributes', () => {
    render(<ZInput data-testid="input" disabled />);

    expect(screen.getByTestId('input')).toBeDisabled();
  });
});

describeFormControlContract<string>('ZInput', {
  schema: zod.string(),
  seed: 'seed',
  controlled: (props) => (
    <ZInput {...(props as unknown as React.ComponentProps<typeof ZInput>)} />
  ),
  uncontrolled: (props) => (
    <ZInput {...(props as unknown as React.ComponentProps<typeof ZInput>)} />
  ),
  interact: async (container) => {
    await userEvent.type(within(container).getByRole('textbox'), 'a');
    return 'seeda';
  },
  display: (value) => value,
  readValue: (container) =>
    (within(container).getByRole('textbox') as HTMLInputElement).value,
  focusElement: (container) => within(container).getByRole('textbox'),
  idElement: (container) => within(container).getByRole('textbox'),
  nameElement: (container) => within(container).getByRole('textbox'),
});

describe('ZInput 公共 props', () => {
  it('不提供 DOM 事件级变更通道', () => {
    expectTypeOf<React.ComponentProps<typeof ZInput>>().not.toHaveProperty(
      'onChange',
    );
    expectTypeOf<React.ComponentProps<typeof ZInput>>().not.toHaveProperty(
      'onInput',
    );
    expectTypeOf<React.ComponentProps<typeof ZInput>>().toHaveProperty(
      'onValueChange',
    );
  });

  it('保留焦点通道 onBlur', () => {
    expectTypeOf<React.ComponentProps<typeof ZInput>>().toHaveProperty(
      'onBlur',
    );
  });
});
