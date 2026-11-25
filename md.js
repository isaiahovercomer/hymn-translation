/* Tiny, safe Markdown renderer (escapes HTML first) */
(function (global) {
  'use strict';

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    const u = String(url || '').trim();
    if (/^(https?:|mailto:|#)/i.test(u)) return u;
    if (/^[a-zA-Z0-9._/-]+$/.test(u)) return u;
    return '#';
  }

  function renderInline(text) {
    // Extract inline code first so markdown syntax inside code is preserved
    const codes = [];
    let s = text.replace(/`([^`]+)`/g, (_, code) => {
      const idx = codes.length;
      codes.push('<code>' + escHtml(code) + '</code>');
      return '\u0000CODE' + idx + '\u0000';
    });

    s = escHtml(s);

    // Links: [text](url)
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, label, url) => {
      const safe = sanitizeUrl(url.replace(/&amp;/g, '&'));
      const external = /^https?:/i.test(safe) ? ' target="_blank" rel="noopener"' : '';
      return '<a href="' + escHtml(safe) + '"' + external + '>' + label + '</a>';
    });

    // Bold + italic
    s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    // Bold
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    // Italic
    s = s.replace(/(^|[^\*])\*([^\*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');

    // Restore inline code
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codes[Number(idx)]);
    return s;
  }

  function isTableSeparator(line) {
    return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
  }

  function splitTableRow(line) {
    let trimmed = line.trim();
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
    if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
    return trimmed.split('|').map(c => c.trim());
  }

  function parseList(lines, startIdx) {
    // Parse contiguous list items with nesting based on leading spaces
    const items = [];
    let i = startIdx;
    while (i < lines.length) {
      const m = lines[i].match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
      if (!m) break;
      const indent = m[1].replace(/\t/g, '  ').length;
      const ordered = /^\d+\.$/.test(m[2]);
      let text = m[3];
      i++;
      // Continuation lines indented further
      while (i < lines.length && lines[i].trim() !== '' && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) && /^\s{2,}/.test(lines[i])) {
        text += ' ' + lines[i].trim();
        i++;
      }
      items.push({ indent, ordered, text });
    }

    function buildHtml(list, idx, baseIndent) {
      const ordered = list[idx].ordered;
      const tag = ordered ? 'ol' : 'ul';
      let html = '<' + tag + '>';
      while (idx < list.length) {
        const cur = list[idx];
        if (cur.indent < baseIndent) break;
        if (cur.indent > baseIndent) {
          // Unexpected deeper indent without parent
          const sub = buildHtml(list, idx, cur.indent);
          html += sub.html;
          idx = sub.nextIdx;
          continue;
        }
        if (cur.ordered !== ordered) break;
        html += '<li>' + renderInline(cur.text);
        idx++;
        if (idx < list.length && list[idx].indent > baseIndent) {
          const sub = buildHtml(list, idx, list[idx].indent);
          html += sub.html;
          idx = sub.nextIdx;
        }
        html += '</li>';
      }
      html += '</' + tag + '>';
      return { html, nextIdx: idx };
    }

    let html = '';
    let idx = 0;
    while (idx < items.length) {
      const res = buildHtml(items, idx, items[idx].indent);
      html += res.html;
      idx = res.nextIdx;
    }
    return { html, nextIdx: i };
  }

  function renderMarkdown(mdText) {
    const lines = String(mdText || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    const toc = [];
    let headingCounter = 0;
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Blank line
      if (/^\s*$/.test(line)) {
        i++;
        continue;
      }

      // Fenced code block
      const fenceMatch = line.match(/^```(\S*)\s*$/);
      if (fenceMatch) {
        const codeLines = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          codeLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++;
        out.push('<pre><code>' + escHtml(codeLines.join('\n')) + '</code></pre>');
        continue;
      }

      // Horizontal rule
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // Heading
      const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const rawTitle = headingMatch[2].trim();
        headingCounter++;
        const id = 'sec-' + headingCounter;
        if (level === 2 || level === 3) {
          toc.push({ level, id, title: rawTitle });
        }
        out.push('<h' + level + ' id="' + id + '">' + renderInline(rawTitle) + '</h' + level + '>');
        i++;
        continue;
      }

      // Blockquote
      if (/^\s*>\s?/.test(line)) {
        const bqLines = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          bqLines.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        const inner = renderMarkdown(bqLines.join('\n')).html;
        out.push('<blockquote>' + inner + '</blockquote>');
        continue;
      }

      // Table
      if (i + 1 < lines.length && line.includes('|') && isTableSeparator(lines[i + 1])) {
        const headers = splitTableRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        let tbl = '<div class="table-wrap"><table><thead><tr>';
        for (const h of headers) {
          tbl += '<th>' + renderInline(h) + '</th>';
        }
        tbl += '</tr></thead><tbody>';
        for (const r of rows) {
          tbl += '<tr>';
          for (let c = 0; c < headers.length; c++) {
            tbl += '<td>' + renderInline(r[c] || '') + '</td>';
          }
          tbl += '</tr>';
        }
        tbl += '</tbody></table></div>';
        out.push(tbl);
        continue;
      }

      // List
      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const res = parseList(lines, i);
        out.push(res.html);
        i = res.nextIdx;
        continue;
      }

      // Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^```/.test(lines[i]) &&
        !/^#{1,6}\s+/.test(lines[i]) &&
        !/^\s*>\s?/.test(lines[i]) &&
        !/^\s*([-*_])(\s*\1){2,}\s*$/.test(lines[i]) &&
        !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) &&
        !(i + 1 < lines.length && lines[i].includes('|') && isTableSeparator(lines[i + 1]))
      ) {
        pLines.push(lines[i].trim());
        i++;
      }
      out.push('<p>' + renderInline(pLines.join(' ')) + '</p>');
    }

    return { html: out.join('\n'), toc };
  }

  global.MarkdownRenderer = {
    render: renderMarkdown,
    escapeHtml: escHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);
