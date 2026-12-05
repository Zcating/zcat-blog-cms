import { cva } from 'class-variance-authority';
import React from 'react';

import { cn } from '../../shadcn/index';

type ContentMode = 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';

export interface ZImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt?: string;
  className?: string;
  contentMode?: ContentMode;
}

const imageTv = cva('max-h-full max-w-full', {
  variants: {
    contentMode: {
      cover: 'object-cover',
      contain: 'object-contain',
      fill: 'object-fill',
      none: 'object-none',
      'scale-down': 'object-scale-down',
    },
  },
  defaultVariants: {
    contentMode: 'cover',
  },
});

export const ZImage = React.forwardRef<HTMLImageElement, ZImageProps>(
  (props, ref) => {
    const { src, alt, className, contentMode, ...rest } = props;
    return (
      <img
        ref={ref}
        className={cn(imageTv({ contentMode }), className)}
        src={src}
        alt={alt}
        {...rest}
      />
    );
  },
);

ZImage.displayName = 'ZImage';
