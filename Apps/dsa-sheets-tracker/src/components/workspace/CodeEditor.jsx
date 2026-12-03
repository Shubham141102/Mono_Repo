// Loaded lazily (React.lazy) so CodeMirror only downloads when a workspace is opened.
import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { EditorView } from '@codemirror/view';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';

const LANGUAGE_EXTENSIONS = {
  cpp: () => cpp(),
  java: () => java(),
  python: () => python(),
  javascript: () => javascript()
};

export default function CodeEditor({ value, onChange, language, theme, label }) {
  const extensions = useMemo(
    () => [
      (LANGUAGE_EXTENSIONS[language] ?? LANGUAGE_EXTENSIONS.cpp)(),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': label })
    ],
    [language, label]
  );

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      extensions={extensions}
      theme={theme === 'dark' ? 'dark' : 'light'}
      minHeight="200px"
      basicSetup={{
        lineNumbers: true,
        foldGutter: false,
        highlightActiveLine: true,
        highlightActiveLineGutter: true,
        autocompletion: true,
        bracketMatching: true,
        closeBrackets: true,
        indentOnInput: true,
        tabSize: 4
      }}
      className="overflow-hidden rounded-lg border border-line text-[13px] [&_.cm-editor]:outline-none [&_.cm-scroller]:font-mono"
    />
  );
}
