import React from "react";
import { Link2 } from "lucide-react";
import type { QuestionNode, StatementNode } from "../types/learnloop";
import { getShortNodeBadge, resolveIdeaLabel } from "../lib/ideaLabels";

interface LinkedTextProps {
  text: string;
  statements?: StatementNode[];
  questions?: QuestionNode[];
  onLinkClick?: (targetId: string) => void;
}

export function LinkedText({
  text,
  statements = [],
  questions = [],
  onLinkClick,
}: LinkedTextProps) {
  const parts = text.split(/(\[\[[A-Za-z0-9-_]+\]\])/g);

  return (
    <>
      {parts.map((part, idx) => {
        const match = part.match(/^\[\[([A-Za-z0-9-_]+)\]\]$/);
        if (match) {
          const targetId = match[1];
          const label =
            statements.length > 0 || questions.length > 0
              ? resolveIdeaLabel(targetId, statements, questions, 30)
              : getShortNodeBadge(targetId);

          return (
            <button
              key={`${targetId}-${idx}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLinkClick?.(targetId);
              }}
              className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700 transition-colors duration-150 hover:bg-indigo-100 hover:text-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500"
            >
              <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
