import React from 'react';
import { KeyRound, Loader2, ShieldCheck, User } from 'lucide-react';

interface SecureCredentialsBarProps {
  username: string;
  passcode: string;
  isLoadingUser: boolean;
  onUsernameChange: (next: string) => void;
  onPasscodeChange: (next: string) => void;
  onSubmit: () => void;
}

export const SecureCredentialsBar: React.FC<SecureCredentialsBarProps> = ({
  username,
  passcode,
  isLoadingUser,
  onUsernameChange,
  onPasscodeChange,
  onSubmit,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <div className="border-b border-line bg-subtle/60">
      <form
        onSubmit={handleSubmit}
        className="max-w-5xl mx-auto px-3.5 sm:px-6 py-2.5 flex flex-col md:flex-row md:items-center gap-2"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-neutral-800 flex-shrink-0 md:pr-1">
          <ShieldCheck className="w-3.5 h-3.5 text-neutral-900" />
          <span>Secure Credentials</span>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="relative flex items-center">
            <User className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 pointer-events-none" />
            <input
              id="cred-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => onUsernameChange(e.target.value)}
              placeholder="Username"
              className="w-full pl-8 pr-3 py-1.5 text-xs font-mono bg-white border border-line rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 transition-colors"
            />
          </div>

          <div className="relative flex items-center">
            <KeyRound className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 pointer-events-none" />
            <input
              id="cred-passcode"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={passcode}
              onChange={(e) => onPasscodeChange(e.target.value)}
              placeholder="Passcode (API key)"
              className="w-full pl-8 pr-3 py-1.5 text-xs font-mono bg-white border border-line rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 transition-colors"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoadingUser}
          className="flex-shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors disabled:opacity-50"
        >
          {isLoadingUser && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>Submit</span>
        </button>
      </form>
    </div>
  );
};
