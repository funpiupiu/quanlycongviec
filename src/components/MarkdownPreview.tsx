import React from 'react';

interface MarkdownPreviewProps {
  content: string;
  className?: string;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(`[^`]+`|\*\*[\s\S]+?\*\*|__[\s\S]+?__|~~[\s\S]+?~~|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}_t${tokenIdx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:bg-slate-800 dark:text-indigo-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key} className="font-bold text-slate-900 dark:text-white">
          {renderInline(token.slice(2, -2), key)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={key} className="text-slate-400 line-through">
          {renderInline(token.slice(2, -2), key)}
        </del>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-slate-600 dark:text-slate-300">
          {renderInline(token.slice(1, -1), key)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-400"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableDivider(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

export function MarkdownPreview({ content, className = '' }: MarkdownPreviewProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    const key = `b_${blockIdx++}`;

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={key}
          className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100 dark:border-slate-700"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(
        <hr key={key} className="my-2 border-slate-200 dark:border-slate-800" />
      );
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const titleText = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h1
            key={key}
            className="border-b border-slate-200 pb-1 text-base font-extrabold text-slate-900 dark:border-slate-800 dark:text-white"
          >
            {renderInline(titleText, key)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={key}
            className="pt-1 text-sm font-extrabold text-slate-900 dark:text-white"
          >
            {renderInline(titleText, key)}
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3
            key={key}
            className="pt-1 text-[13px] font-bold text-indigo-700 dark:text-indigo-300"
          >
            {renderInline(titleText, key)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={key}
            className="pt-0.5 text-xs font-bold text-slate-800 dark:text-slate-200"
          >
            {renderInline(titleText, key)}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    // Pipe Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableDivider(lines[i + 1])
    ) {
      const headers = splitTableRow(rawLine);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div
          key={key}
          className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3 py-2 font-bold">
                    {renderInline(h, `${key}_h${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="bg-white dark:bg-slate-900">
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 text-slate-700 dark:text-slate-300"
                    >
                      {renderInline(row[cIdx] ?? '', `${key}_r${rIdx}_c${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={key}
          className="rounded-r-xl border-l-4 border-indigo-400 bg-indigo-50/60 px-3.5 py-2 text-xs leading-relaxed text-slate-700 dark:border-indigo-600 dark:bg-indigo-950/30 dark:text-slate-300"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{renderInline(ql, `${key}_q${qIdx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Ordered or Unordered list
    const isOrderedStart = /^\d+\.\s+/.test(trimmed);
    const isUnorderedStart = /^[-*•]\s+/.test(trimmed);

    if (isOrderedStart || isUnorderedStart) {
      const listItems: Array<{ ordered: boolean; num?: string; indent: number; text: string }> =
        [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (!curTrim) break;
        const indent = cur.length - cur.trimStart().length;
        const ordM = /^(\d+)\.\s+(.+)$/.exec(curTrim);
        const unordM = /^[-*•]\s+(.+)$/.exec(curTrim);
        if (ordM) {
          listItems.push({ ordered: true, num: ordM[1], indent, text: ordM[2] });
          i += 1;
        } else if (unordM) {
          listItems.push({ ordered: false, indent, text: unordM[1] });
          i += 1;
        } else {
          break;
        }
      }

      blocks.push(
        <div key={key} className="space-y-1.5">
          {listItems.map((item, idx) => {
            const nested = item.indent >= 2;
            return (
              <div
                key={idx}
                className={`flex items-start gap-2 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200 ${
                  nested ? 'pl-5' : ''
                }`}
              >
                {item.ordered ? (
                  <span className="mt-0.5 min-w-[18px] shrink-0 font-bold text-indigo-600 dark:text-indigo-400">
                    {item.num}.
                  </span>
                ) : (
                  <span
                    className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                      nested
                        ? 'border border-slate-400 bg-transparent dark:border-slate-500'
                        : 'bg-indigo-500 dark:bg-indigo-400'
                    }`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  {renderInline(item.text, `${key}_li${idx}`)}
                </div>
              </div>
            );
          })}
        </div>
      );
      continue;
    }

    // Paragraph (collect contiguous plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curTrim = lines[i].trim();
      if (
        !curTrim ||
        curTrim.startsWith('```') ||
        curTrim.startsWith('>') ||
        /^(#{1,4})\s+/.test(curTrim) ||
        /^(\d+\.|[-*•])\s+/.test(curTrim) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(curTrim)
      ) {
        break;
      }
      paraLines.push(curTrim);
      i += 1;
    }
    blocks.push(
      <p
        key={key}
        className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-200"
      >
        {renderInline(paraLines.join(' '), key)}
      </p>
    );
  }

  return <div className={`space-y-2.5 ${className}`}>{blocks}</div>;
}
