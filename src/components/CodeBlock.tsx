type Props = { children: string };

export function CodeBlock({ children }: Props) {
  return (
    <pre className="rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 whitespace-pre-wrap break-words">
      {children}
    </pre>
  );
}
