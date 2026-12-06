import { render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';
import zod from 'zod';

import { describeFormControlContract } from '../z-form/form-control-contract.test-utils';
import { ZCascader } from './z-cascader';

vi.mock('@zcat/ui/shadcn/ui/popover', async () => {
  const React = await import('react');

  const PopoverContext = React.createContext<{
    open: boolean;
    onOpenChange?: (open: boolean) => void;
  }>({ open: false });

  const Popover = ({ open = false, onOpenChange, children }: any) =>
    React.createElement(
      PopoverContext.Provider,
      { value: { open, onOpenChange } },
      children,
    );

  const PopoverTrigger = ({ children, asChild }: any) => {
    const { open, onOpenChange } = React.useContext(PopoverContext);
    const toggle = () => onOpenChange?.(!open);
    if (asChild) {
      return React.cloneElement(children, { onClick: toggle });
    }
    return React.createElement(
      'button',
      { type: 'button', onClick: toggle },
      children,
    );
  };

  const PopoverContent = ({ children, ...props }: any) => {
    const { open } = React.useContext(PopoverContext);
    if (!open) {
      return null;
    }
    return React.createElement('div', props, children);
  };

  return {
    Popover,
    PopoverTrigger,
    PopoverContent,
    PopoverAnchor: ({ children }: any) => children,
  };
});

const options = [
  {
    value: 'a',
    label: 'A',
    children: [
      { value: 'a1', label: 'A1' },
      { value: 'a2', label: 'A2' },
    ],
  },
  {
    value: 'b',
    label: 'B',
    children: [
      { value: 'b1', label: 'B1' },
      { value: 'b2', label: 'B2' },
    ],
  },
];

function labelsFor(path: string[]): string {
  const labels: string[] = [];
  let current = options;

  for (const value of path) {
    const option = current.find((entry) => entry.value === value);
    if (!option) {
      break;
    }
    labels.push(option.label);
    current = (option.children ?? []) as typeof options;
  }

  return labels.join(' / ');
}

const trigger = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('button')!;

describeFormControlContract<string[]>('ZCascader', {
  schema: zod.array(zod.string()),
  seed: ['a', 'a1'],
  controlled: (props) => (
    <ZCascader
      {...(props as unknown as React.ComponentProps<typeof ZCascader>)}
      options={options}
    />
  ),
  uncontrolled: (props) => (
    <ZCascader
      {...(props as unknown as React.ComponentProps<typeof ZCascader>)}
      options={options}
    />
  ),
  interact: async (container) => {
    await userEvent.click(trigger(container));
    await userEvent.click(within(container).getByText('B'));
    await userEvent.click(within(container).getByText('B1'));
    return ['b', 'b1'];
  },
  display: (value) => labelsFor(value),
  readValue: (container) => trigger(container).textContent ?? '',
  focusElement: (container) => trigger(container),
  idElement: (container) => trigger(container),
  nameElement: (container) => trigger(container),
});

describe('ZCascader', () => {
  it('renders the selected path', () => {
    const { container } = render(
      <ZCascader options={options} value={['a', 'a1']} />,
    );

    expect(trigger(container)).toHaveTextContent('A / A1');
  });
});
