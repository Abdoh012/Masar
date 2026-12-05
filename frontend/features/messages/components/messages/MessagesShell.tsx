interface MessagesShellProps {
  children: React.ReactNode;
}

export function MessagesShell({ children }: MessagesShellProps) {
  return (
    <div className="flex h-[calc(100vh-3.5rem)] w-full overflow-hidden">
      {children}
    </div>
  );
}
