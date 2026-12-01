import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import zod from 'zod';

import { describeFormControlContract } from '../z-form/form-control-contract.test-utils';
import { ZSelect } from './z-select';

vi.mock('@zcat/ui/shadcn/ui/select', async () => {
  const React = await import('react');

  interface SelectContextValue {
    value?: string;
    labels: Map<string, React.ReactNode>;
    register: (value: string, label: React.ReactNode) => () => void;
    onValueChange?: (value: string) => void;
  }

  const SelectContext = React.createContext<SelectContextValue>({
    labels: new Map(),
    register: () => () => {},
  });

  const Select = ({
    value: valueProp,
    defaultValue,
    onValueChange,
    name,
    children,
    ...props
  }: any) => {
    const [innerValue, setInnerValue] = React.useState<string | undefined>(
      valueProp ?? defaultValue,
    );
    const value = valueProp !== undefined ? valueProp : innerValue;
    const [labels, setLabels] = React.useState<Map<string, React.ReactNode>>(
      () => new Map(),
    );

    const register = React.useCallback(
      (itemValue: string, label: React.ReactNode) => {
        setLabels((prev) => {
          const next = new Map(prev);
          next.set(itemValue, label);
          return next;
        });
        return () => {
          setLabels((prev) => {
            const next = new Map(prev);
            next.delete(itemValue);
            return next;
          });
        };
      },
      [],
    );

    const handleValueChange = (nextValue: string) => {
      if (valueProp === undefined) {
        setInnerValue(nextValue);
      }
      onValueChange?.(nextValue);
    };

    return (
      <SelectContext.Provider
        value={{ value, labels, register, onValueChange: handleValueChange }}
      >
        <div data-slot="select" {...props}>
          {children}
          <select
            aria-hidden
            tabIndex={-1}
            name={name}
            value={value ?? ''}
            onChange={() => {}}
          />
        </div>
      </SelectContext.Provider>
    );
  };

  const SelectTrigger = ({ children, ...props }: any) => (
    <button type="button" data-slot="select-trigger" {...props}>
      {children}
    </button>
  );

  const SelectValue = ({ placeholder }: { placeholder?: string }) => {
    const context = React.useContext(SelectContext);
    const label =
      context.value === undefined
        ? undefined
        : context.labels.get(context.value);
    return <span data-slot="select-value">{label ?? placeholder ?? null}</span>;
  };

  const SelectContent = ({ children, ...props }: any) => (
    <div data-slot="select-content" {...props}>
      {children}
    </div>
  );

  const SelectGroup = ({ children, ...props }: any) => (
    <div data-slot="select-group" {...props}>
      {children}
    </div>
  );

  const SelectItem = ({ value, children, ...props }: any) => {
    const { register, onValueChange } = React.useContext(SelectContext);
    React.useEffect(
      () => register(value, children),
      [register, value, children],
    );
    return (
      <button
        type="button"
        data-slot="select-item"
        data-value={value}
        onClick={() => onValueChange?.(value)}
        {...props}
      >
        {children}
      </button>
    );
  };

  return {
    Select,
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectGroup,
    SelectItem,
  };
});

const options = [
  { value: 'a', label: '选项A' },
  { value: 'b', label: '选项B' },
];

function getTrigger(container: HTMLElement): HTMLElement {
  return container.querySelector<HTMLElement>('[data-slot="select-trigger"]')!;
}

describe('ZSelect', () => {
  it('renders options', () => {
    render(<ZSelect options={options} />);

    expect(screen.getByText('选项A')).toBeInTheDocument();
    expect(screen.getByText('选项B')).toBeInTheDocument();
  });

  it('renders placeholder text', () => {
    render(<ZSelect options={options} placeholder="请选择" />);

    expect(screen.getByText('请选择')).toBeInTheDocument();
  });

  it('calls onValueChange when selecting an option', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ZSelect options={options} onValueChange={onValueChange} />,
    );

    await userEvent.click(getTrigger(container));
    await userEvent.click(within(container).getByText('选项B'));

    expect(onValueChange).toHaveBeenLastCalledWith('b');
  });

  it('shows the placeholder until an option is selected', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ZSelect
        options={options}
        placeholder="请选择"
        onValueChange={onValueChange}
      />,
    );

    expect(getTrigger(container)).toHaveTextContent('请选择');

    await userEvent.click(getTrigger(container));
    await userEvent.click(within(container).getByText('选项B'));

    expect(getTrigger(container)).toHaveTextContent('选项B');
    expect(onValueChange).toHaveBeenLastCalledWith('b');
  });
});

describeFormControlContract<string>('ZSelect', {
  schema: zod.string(),
  seed: 'a',
  controlled: (props) => (
    <ZSelect
      {...(props as unknown as React.ComponentProps<typeof ZSelect>)}
      options={options}
    />
  ),
  uncontrolled: (props) => (
    <ZSelect
      {...(props as unknown as React.ComponentProps<typeof ZSelect>)}
      options={options}
    />
  ),
  interact: async (container) => {
    await userEvent.click(getTrigger(container));
    await userEvent.click(within(container).getByText('选项B'));
    return 'b';
  },
  display: (value) =>
    options.find((option) => option.value === value)?.label ?? value,
  readValue: (container) => getTrigger(container).textContent ?? '',
  focusElement: (container) => getTrigger(container),
  idElement: (container) => getTrigger(container),
  nameElement: (container) =>
    container.querySelector<HTMLElement>('select[name]')!,
});

describe('ZSelect 公共 props', () => {
  it('只提供值级变更通道', () => {
    expectTypeOf<React.ComponentProps<typeof ZSelect>>().not.toHaveProperty(
      'onChange',
    );
    expectTypeOf<React.ComponentProps<typeof ZSelect>>().toHaveProperty(
      'onValueChange',
    );
  });
});
