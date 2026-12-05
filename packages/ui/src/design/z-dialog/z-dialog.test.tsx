import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ZDialog } from './z-dialog';
import { ContaienrRef, DialogContainer } from './z-dialog-container';

const dialogControl = vi.hoisted(() => ({
  onOpenChange: null as null | ((open: boolean) => void),
}));

vi.mock('@zcat/ui/shadcn/ui/dialog', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@zcat/ui/shadcn/ui/dialog')>();
  const Dialog = ({
    open,
    onOpenChange,
    children,
  }: React.ComponentProps<typeof actual.Dialog>) => {
    dialogControl.onOpenChange = onOpenChange ?? null;
    return (
      <actual.Dialog open={open} onOpenChange={onOpenChange}>
        {children}
      </actual.Dialog>
    );
  };
  return { ...actual, Dialog };
});

const EXIT_ANIMATION_MS = 300;

const createdContainers: HTMLElement[] = [];

async function openDialog(open: () => void) {
  const bodyChildrenBefore = document.body.children.length;
  let container!: HTMLElement;
  await act(async () => {
    open();
    container = document.body.children[bodyChildrenBefore] as HTMLElement;
    createdContainers.push(container);
  });
  return container;
}

describe('ZDialog', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    dialogControl.onOpenChange = null;
    for (const container of createdContainers) {
      container.remove();
    }
    createdContainers.length = 0;
  });

  it('destroys the portal and fires onClose when no exit animation runs', async () => {
    const onClose = vi.fn();

    const container = await openDialog(() => {
      ZDialog.show({
        title: 'Fallback title',
        content: 'Fallback body',
        footer: (props) => (
          <button type="button" onClick={props.onClose}>
            Close fallback
          </button>
        ),
        onClose,
      });
    });

    expect(document.body.contains(container)).toBe(true);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close fallback' }));

    await act(async () => {
      vi.advanceTimersByTime(EXIT_ANIMATION_MS - 1);
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(document.body.contains(container)).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(1);
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.body.contains(container)).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('resolves the alert promise through the exit timer fallback', async () => {
    let alertPromise!: Promise<void>;

    const container = await openDialog(() => {
      alertPromise = ZDialog.alert({
        title: 'Alert title',
        content: 'Alert body',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await act(async () => {
      vi.advanceTimersByTime(EXIT_ANIMATION_MS);
    });

    await expect(alertPromise).resolves.toBeUndefined();
    expect(document.body.contains(container)).toBe(false);
  });

  it('dismisses once on schedule even when the host re-renders', async () => {
    const onClose = vi.fn();
    const onDismiss = vi.fn();
    const ref = React.createRef<ContaienrRef>();

    const { rerender } = render(
      <DialogContainer
        ref={ref}
        props={{ title: 'Host title', content: 'Host body', onClose }}
        onDismiss={onDismiss}
      />,
    );

    act(() => {
      ref.current?.close();
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    rerender(
      <DialogContainer
        ref={ref}
        props={{ title: 'Host title', content: 'Host body', onClose }}
        onDismiss={onDismiss}
      />,
    );

    await act(async () => {
      vi.advanceTimersByTime(EXIT_ANIMATION_MS - 101);
    });

    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('cancels the pending dismiss when the dialog reopens', async () => {
    const onClose = vi.fn();
    const onDismiss = vi.fn();
    const ref = React.createRef<ContaienrRef>();

    render(
      <DialogContainer
        ref={ref}
        props={{ title: 'Reopen title', content: 'Reopen body', onClose }}
        onDismiss={onDismiss}
      />,
    );

    act(() => {
      ref.current?.close();
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    act(() => {
      dialogControl.onOpenChange?.(true);
    });

    await act(async () => {
      vi.advanceTimersByTime(EXIT_ANIMATION_MS * 2);
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('removes the portal before invoking onClose', async () => {
    const bodyChildrenBefore = document.body.children.length;
    let container!: HTMLElement;
    let portalPresentAtClose: boolean | undefined;

    await act(async () => {
      ZDialog.show({
        title: 'Order title',
        content: 'Order body',
        footer: (props) => (
          <button type="button" onClick={props.onClose}>
            Close ordered
          </button>
        ),
        onClose: () => {
          portalPresentAtClose = document.body.contains(container);
        },
      });
      container = document.body.children[bodyChildrenBefore] as HTMLElement;
      createdContainers.push(container);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close ordered' }));

    await act(async () => {
      vi.advanceTimersByTime(EXIT_ANIMATION_MS);
    });

    expect(portalPresentAtClose).toBe(false);
    expect(document.body.contains(container)).toBe(false);
  });
});
