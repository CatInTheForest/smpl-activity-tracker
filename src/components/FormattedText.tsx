import { Fragment } from 'react';
import { parseRichText } from '../domain/richText';
import './FormattedText.css';

interface FormattedTextProps {
  text: string;
  className?: string;
}

/**
 * Renders note markup as elements. User text only ever becomes a text node,
 * so there is no HTML to sanitise and no way for a note to inject markup.
 */
export function FormattedText({ text, className }: FormattedTextProps) {
  const lines = parseRichText(text);

  return (
    <div className={`formatted-text${className ? ` ${className}` : ''}`}>
      {lines.map((runs, lineIndex) => (
        <Fragment key={lineIndex}>
          {lineIndex > 0 ? '\n' : null}
          {runs.map((run, runIndex) => {
            let node = <>{run.text}</>;
            if (run.italic) node = <em>{node}</em>;
            if (run.underline) node = <u>{node}</u>;
            if (run.bold) node = <strong>{node}</strong>;
            return <Fragment key={runIndex}>{node}</Fragment>;
          })}
        </Fragment>
      ))}
    </div>
  );
}
