import React from 'react';

import { cn } from '../../shadcn/index';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from '../../shadcn/ui/dialog';
import { isFunction } from '../../utils/index';

import { ZView } from '../z-view';

interface ZDialogCloseProps {
  onClose: () => void;
}

export interface ZDialogContentProps {
  /** 弹窗标题 */
  title?: React.ReactNode;
  /** 弹窗内容 */
  content?: React.ReactNode | React.FC<ZDialogCloseProps>;

  footer?: React.FC<ZDialogCloseProps>;

  /** DialogContent 容器样式 */
  contentContainerClassName?: string;

  backdropClose?: boolean;

  showCloseButton?: boolean;

  /** 弹窗关闭后的回调 */
  onClose?: () => void;
}

interface ZDialogContainerProps {
  props: ZDialogContentProps;
  onDismiss: () => void;
}

export interface ContaienrRef {
  close(): void;
}

const EXIT_ANIMATION_MS = 300;

export const DialogContainer = React.forwardRef<
  ContaienrRef,
  ZDialogContainerProps
>(({ props, onDismiss }, ref) => {
  const [open, setOpen] = React.useState(true);
  const handleClose = () => {
    setOpen(false);
  };

  const dismissedRef = React.useRef(false);
  const callbacksRef = React.useRef({ onClose: props.onClose, onDismiss });

  React.useEffect(() => {
    callbacksRef.current = { onClose: props.onClose, onDismiss };
  });

  const handleDismiss = React.useCallback(() => {
    if (dismissedRef.current) {
      return;
    }
    dismissedRef.current = true;

    if (isFunction(callbacksRef.current.onDismiss)) {
      callbacksRef.current.onDismiss();
    }
    if (isFunction(callbacksRef.current.onClose)) {
      callbacksRef.current.onClose();
    }
  }, []);

  React.useEffect(() => {
    if (open) {
      return;
    }
    const timer = setTimeout(handleDismiss, EXIT_ANIMATION_MS);
    return () => clearTimeout(timer);
  }, [open, handleDismiss]);

  React.useImperativeHandle(ref, () => ({
    close: handleClose,
  }));

  const content = isFunction(props.content) ? (
    <props.content onClose={handleClose} />
  ) : (
    props.content
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className={cn(props.contentContainerClassName, 'space-y-2')}
        backdropClose={props.backdropClose}
        showCloseButton={props.showCloseButton}
      >
        {props.title && (
          <DialogHeader>
            <DialogTitle>{props.title}</DialogTitle>
          </DialogHeader>
        )}
        {content}
        {props.footer && (
          <DialogFooter>{<props.footer onClose={handleClose} />}</DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
});

DialogContainer.displayName = 'DialogContainer';
