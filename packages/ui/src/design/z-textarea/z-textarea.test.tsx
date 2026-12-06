import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import zod from 'zod';

import { describeFormControlContract } from '../z-form/form-control-contract.test-utils';
import { ZTextarea } from './z-textarea';

const forwarded = vi.hoisted(() => ({
  props: [] as Record<string, unknown>[],
}));

vi.mock('../../shadcn/index', async () => {
  const actual =
    await vi.importActual<Record<string, unknown>>('../../shadcn/index');
  const React = await import('react');
  const Textarea = React.forwardRef<
    HTMLTextAreaElement,
    React.TextareaHTMLAttributes<HTMLTextAreaElement>
  >(({ ...props }, ref) => {
    forwarded.props.push(props);
    return React.createElement('textarea', { ref, ...props });
  });
  Textarea.displayName = 'MockTextarea';

  return { ...actual, Textarea };
});

function lastForwardedProps(): Record<string, unknown> {
  return forwarded.props.at(-1) ?? {};
}

describe('ZTextarea', () => {
  it('renders with placeholder', () => {
    render(<ZTextarea placeholder="请输入内容" />);

    expect(screen.getByPlaceholderText('请输入内容')).toBeInTheDocument();
  });

  it('displays the given value', () => {
    render(<ZTextarea value="hello" readOnly />);

    expect(screen.getByDisplayValue('hello')).toBeInTheDocument();
  });

  it('calls onValueChange on user input', async () => {
    const onChange = vi.fn();
    render(<ZTextarea onValueChange={onChange} />);

    await userEvent.type(screen.getByRole('textbox'), 'abc');

    expect(onChange).toHaveBeenCalledWith('abc');
  });

  it('forwards disabled attribute', () => {
    render(<ZTextarea data-testid="textarea" disabled />);

    expect(screen.getByTestId('textarea')).toBeDisabled();
  });
});

describeFormControlContract<string>('ZTextarea', {
  schema: zod.string(),
  seed: 'seed',
  controlled: (props) => (
    <ZTextarea
      {...(props as unknown as React.ComponentProps<typeof ZTextarea>)}
    />
  ),
  uncontrolled: (props) => (
    <ZTextarea
      {...(props as unknown as React.ComponentProps<typeof ZTextarea>)}
    />
  ),
  interact: async (container) => {
    await userEvent.type(within(container).getByRole('textbox'), 'a');
    return 'seeda';
  },
  display: (value) => value,
  readValue: (container) =>
    (within(container).getByRole('textbox') as HTMLTextAreaElement).value,
  focusElement: (container) => within(container).getByRole('textbox'),
  idElement: (container) => within(container).getByRole('textbox'),
  nameElement: (container) => within(container).getByRole('textbox'),
});

describe('ZTextarea 转发的 props', () => {
  it('调用方运行时注入的 onChange 不是元素上的 change 通道', () => {
    const onValueChange = vi.fn();
    const domChannel = vi.fn();
    render(
      <ZTextarea
        data-testid="textarea"
        onValueChange={onValueChange}
        {...({ onChange: domChannel } as unknown as React.ComponentProps<
          typeof ZTextarea
        >)}
      />,
    );

    const props = lastForwardedProps();
    expect(Object.keys(props)).not.toContain('onInput');
    expect(props.onChange).not.toBe(domChannel);

    (props.onChange as (event: { target: { value: string } }) => void)({
      target: { value: 'z' },
    });
    expect(onValueChange).toHaveBeenCalledWith('z');
    expect(domChannel).not.toHaveBeenCalled();
  });
});

describe('ZTextarea 公共 props', () => {
  it('不提供 DOM 事件级变更通道', () => {
    expectTypeOf<React.ComponentProps<typeof ZTextarea>>().not.toHaveProperty(
      'onChange',
    );
    expectTypeOf<React.ComponentProps<typeof ZTextarea>>().not.toHaveProperty(
      'onInput',
    );
    expectTypeOf<React.ComponentProps<typeof ZTextarea>>().toHaveProperty(
      'onValueChange',
    );
  });

  it('保留焦点通道 onBlur', () => {
    expectTypeOf<React.ComponentProps<typeof ZTextarea>>().toHaveProperty(
      'onBlur',
    );
  });
});
