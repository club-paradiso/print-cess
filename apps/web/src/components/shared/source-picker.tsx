import { ArrowRight } from "lucide-react";

import { PaperArt } from "./paper-art";

export type FileSource = {
  id: "photos" | "files";
  label: string;
  hint?: string | undefined;
  onPick: () => void;
  disabled?: boolean;
};

export function SourcePicker({ sources }: { sources: readonly FileSource[] }) {
  return (
    <div className="source-picker">
      {sources.map((source) => (
        <button
          key={source.id}
          type="button"
          className="source-tile"
          onClick={source.onPick}
          disabled={source.disabled}
        >
          <PaperArt kind={source.id} />
          <span>
            <span className="source-tile__label">{source.label}</span>
            {source.hint ? <span className="source-tile__hint">{source.hint}</span> : null}
          </span>
          <ArrowRight className="source-tile__arrow" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
