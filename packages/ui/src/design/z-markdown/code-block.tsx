/* eslint-disable react-hooks/static-components */
import React from 'react';

import { cn } from '../../shadcn/index';

import { ZMermaidCode } from './z-mermaid';
import { ZSyntaxHighlighterCode } from './z-syntax-highlighter';
import { ZThinking } from './z-thinking';

const rendererRegistry: Record<string, React.FC<any> | undefined> = {
  mermaid: ZMermaidCode,
  think: ZThinking,
  unknown: ZSyntaxHighlighterCode,
  default: (props: React.ComponentProps<'code'>) => <code {...props} />,
};

export function registerCodeComponent(name: string, component: React.FC<any>) {
  rendererRegistry[name.toLowerCase()] = component;
}

function useGetRenderer(language: string) {
  return rendererRegistry[language.toLowerCase()] || rendererRegistry.unknown!;
}

export type CodeBlockProps = React.ComponentProps<'code'> & {
  language: string;
};

export function CodeBlock({
  language = '',
  children,
  className,
  ...props
}: CodeBlockProps) {
  const Renderer = useGetRenderer(language);
  return (
    <Renderer
      className={cn('not-prose', className)}
      language={language}
      {...props}
    >
      {children}
    </Renderer>
  );
}
