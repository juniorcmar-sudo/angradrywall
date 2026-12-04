"use client";

import { BRANCH_LABEL, type BranchCode } from "@/lib/branches";

/** Escolha de filial em formulários (dois botões coloridos). Com uma só opção, só mostra o nome. */
export function BranchPicker({
  branches,
  value,
  onChange,
  disabled,
}: {
  branches: BranchCode[];
  value: BranchCode | undefined;
  onChange: (b: BranchCode) => void;
  disabled?: boolean;
}) {
  if (branches.length === 1) {
    return (
      <p className="text-xs text-muted-foreground">
        Filial: <b>{BRANCH_LABEL[branches[0]]}</b>
      </p>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {branches.map((b) => (
        <button
          key={b}
          type="button"
          disabled={disabled}
          onClick={() => onChange(b)}
          className={`rounded-lg border-2 px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
            value === b
              ? b === "ANGRA"
                ? "border-blue-500 bg-blue-50 text-blue-800"
                : "border-amber-500 bg-amber-50 text-amber-800"
              : "border-border text-muted-foreground hover:bg-muted/50"
          }`}
        >
          {BRANCH_LABEL[b]}
        </button>
      ))}
    </div>
  );
}
