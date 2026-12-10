// The YAML editor: CodeMirror 6, loaded on demand (dynamic import keeps it out
// of the first load). The page CSP blocks <style> elements and data: images,
// so the view lives in a shadow root (style-mod then uses adoptedStyleSheets)
// and the lint theme below replaces the default data: SVG markers with text.
import type { Issue } from '../../forge/types.ts';

export interface EditorHandle {
  /** Replaces the text without reporting it back through onChange. */
  setText(t: string): void;
  setIssues(i: Issue[]): void;
  hasFocus(): boolean;
  destroy(): void;
}

export interface EditorOptions {
  /** Accessible name of the editing area. */
  label?: string;
}

// tokens.css values; page CSS does not reach into the shadow root
const C = {
  bg: '#160f26',
  edge: '#2c1d4d',
  text: '#e8e4f5',
  muted: '#a9a0c8',
  green: '#39ff88',
  purple: '#a855ff',
  purpleText: '#c9a4ff', // lighter purple: AA on the panel background
  cyan: '#22e1ff',
  magenta: '#ff3dcb',
  error: '#ff6b9d',
};
const FONT = "'JetBrains Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace";

export async function mountEditor(
  el: HTMLElement,
  text: string,
  onChange: (text: string) => void,
  opts: EditorOptions = {},
): Promise<EditorHandle> {
  const [{ EditorState, Annotation }, view, commands, language, lint, { yaml }, { tags }] = await Promise.all([
    import('@codemirror/state'),
    import('@codemirror/view'),
    import('@codemirror/commands'),
    import('@codemirror/language'),
    import('@codemirror/lint'),
    import('@codemirror/lang-yaml'),
    import('@lezer/highlight'),
  ]);
  const { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } = view;
  const { HighlightStyle, syntaxHighlighting, indentOnInput, bracketMatching } = language;

  /** Marks transactions made by setText so they are not echoed to onChange. */
  const fromOutside = Annotation.define<boolean>();

  const theme = EditorView.theme(
    {
      '&': { color: C.text, backgroundColor: C.bg, fontSize: '0.9rem', height: '100%' },
      '&.cm-focused': { outline: `2px solid ${C.green}`, outlineOffset: '-2px' },
      '.cm-scroller': { fontFamily: FONT, lineHeight: '1.6' },
      '.cm-content': { caretColor: C.green, padding: '0.75rem 0' },
      '.cm-cursor, .cm-dropCursor': { borderLeftColor: C.green, borderLeftWidth: '2px' },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
        { backgroundColor: 'rgba(168, 85, 255, 0.45)' },
      '.cm-activeLine': { backgroundColor: 'rgba(168, 85, 255, 0.08)' },
      '.cm-gutters': { backgroundColor: C.bg, color: C.muted, borderRight: `1px solid ${C.edge}` },
      '.cm-activeLineGutter': { backgroundColor: 'rgba(168, 85, 255, 0.16)', color: C.text },
      '.cm-matchingBracket': { backgroundColor: 'rgba(57, 255, 136, 0.18)', outline: `1px solid ${C.green}` },
      // lint: text glyphs and CSS underlines instead of data: SVG images (img-src 'self')
      '.cm-lint-marker': { width: '1em', height: 'auto', textAlign: 'center', fontWeight: '700', lineHeight: '1' },
      // `content` on the element itself only takes images; the glyph goes in ::before
      '.cm-lint-marker-error, .cm-lint-marker-warning, .cm-lint-marker-info': { content: 'none' },
      '.cm-lint-marker-error::before': { content: '"x"', color: C.error },
      '.cm-lint-marker-warning::before': { content: '"!"', color: '#ffd166' },
      '.cm-lint-marker-info::before': { content: '"i"', color: C.cyan },
      '.cm-lintRange': { backgroundImage: 'none', paddingBottom: '0' },
      '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: `underline wavy ${C.error}`, textUnderlineOffset: '3px' },
      '.cm-lintRange-warning': { backgroundImage: 'none', textDecoration: 'underline wavy #ffd166', textUnderlineOffset: '3px' },
      '.cm-lintRange-info, .cm-lintRange-hint': { backgroundImage: 'none', textDecoration: `underline wavy ${C.cyan}`, textUnderlineOffset: '3px' },
      '.cm-lintPoint:after': { borderBottomColor: C.error },
      '.cm-tooltip': { backgroundColor: '#0b0814', color: C.text, border: `1px solid ${C.purple}`, fontFamily: FONT },
      '.cm-diagnostic': { padding: '0.35rem 0.6rem' },
      '.cm-diagnostic-error': { borderLeft: `4px solid ${C.error}` },
      '.cm-panels': { backgroundColor: '#0b0814', color: C.text },
      '.cm-panels.cm-panels-bottom': { borderTop: `1px solid ${C.purple}` },
      '.cm-panel.cm-panel-lint ul [aria-selected]': { backgroundColor: 'rgba(168, 85, 255, 0.35)' },
      '.cm-panel.cm-panel-lint button': { color: C.text, background: 'none', border: 'none', fontFamily: FONT },
    },
    { dark: true },
  );

  const highlight = HighlightStyle.define([
    { tag: tags.definition(tags.propertyName), color: C.cyan },
    { tag: tags.string, color: C.green },
    { tag: tags.special(tags.string), color: C.green },
    { tag: tags.content, color: C.text },
    { tag: tags.lineComment, color: C.muted, fontStyle: 'italic' },
    { tag: [tags.separator, tags.punctuation, tags.squareBracket, tags.brace], color: C.muted },
    { tag: [tags.meta, tags.keyword], color: C.purpleText },
    { tag: [tags.labelName, tags.typeName], color: C.magenta },
  ]);

  const shadow = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
  const holder = document.createElement('div');
  holder.style.height = '100%'; // style attribute: allowed by style-src-attr
  shadow.replaceChildren(holder);

  const ev = new EditorView({
    root: shadow,
    parent: holder,
    state: EditorState.create({
      doc: text,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        drawSelection(),
        commands.history(),
        indentOnInput(),
        bracketMatching(),
        EditorState.tabSize.of(2),
        // Tab is left to the browser so keyboard users can leave the editor.
        keymap.of([...commands.defaultKeymap, ...commands.historyKeymap, ...lint.lintKeymap]),
        yaml(),
        syntaxHighlighting(highlight),
        lint.lintGutter(),
        theme,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': opts.label ?? 'apm.yml', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged && !u.transactions.some((t) => t.annotation(fromOutside))) {
            onChange(u.state.doc.toString());
          }
        }),
      ],
    }),
  });

  return {
    setText(t) {
      const current = ev.state.doc.toString();
      if (t === current) return;
      // keep the caret roughly where it was
      const head = Math.min(ev.state.selection.main.head, t.length);
      ev.dispatch({
        changes: { from: 0, to: current.length, insert: t },
        selection: { anchor: head },
        annotations: fromOutside.of(true),
      });
    },
    setIssues(issues) {
      const doc = ev.state.doc;
      const len = doc.length;
      const diagnostics = issues.map((i) => {
        let [from, to] = i.range ?? [0, 0];
        from = Math.max(0, Math.min(from, len));
        to = Math.max(from, Math.min(to, len));
        // a point (missing key) underlines the rest of its line so it is visible
        if (from === to) to = doc.lineAt(from).to;
        return { from, to, severity: 'error' as const, message: i.message };
      });
      ev.dispatch(lint.setDiagnostics(ev.state, diagnostics));
    },
    hasFocus: () => ev.hasFocus,
    destroy: () => ev.destroy(),
  };
}
