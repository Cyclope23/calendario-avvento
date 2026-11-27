import hljs from "highlight.js";
import MarkdownIt from "markdown-it";

/**
 * Markdown → HTML sicuro, lato server.
 *
 * `html: false` fa sì che eventuale HTML scritto nella descrizione venga
 * mostrato come testo e mai eseguito; markdown-it blocca inoltre i link
 * `javascript:`. L'HTML prodotto può quindi essere inserito nella pagina.
 */
function proteggi(testo: string): string {
  return testo
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  typographer: false,
  highlight(codice, linguaggio): string {
    const lang = linguaggio.trim().toLowerCase();
    if (lang && hljs.getLanguage(lang)) {
      try {
        const evidenziato = hljs.highlight(codice, { language: lang, ignoreIllegals: true }).value;
        return `<pre class="hljs" data-linguaggio="${proteggi(lang)}"><code>${evidenziato}</code></pre>`;
      } catch {
        /* si ricade sul blocco semplice */
      }
    }
    return `<pre class="hljs"><code>${proteggi(codice)}</code></pre>`;
  },
});

// I link si aprono in una nuova scheda (utile anche dentro una scheda di Teams).
const linkPredefinito =
  md.renderer.rules.link_open ??
  ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet("target", "_blank");
  tokens[idx].attrSet("rel", "noopener noreferrer");
  return linkPredefinito(tokens, idx, options, env, self);
};

const immaginePredefinita =
  md.renderer.rules.image ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.image = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet("loading", "lazy");
  tokens[idx].attrSet("referrerpolicy", "no-referrer");
  return immaginePredefinita(tokens, idx, options, env, self);
};

// Le tabelle larghe scorrono in orizzontale invece di rompere la finestra.
md.renderer.rules.table_open = () => '<div class="tabella"><table>';
md.renderer.rules.table_close = () => "</table></div>";

const cache = new Map<string, string>();

export function markdownInHtml(testo: string): string {
  const pronto = cache.get(testo);
  if (pronto !== undefined) return pronto;
  const html = md.render(testo);
  if (cache.size > 800) cache.clear();
  cache.set(testo, html);
  return html;
}
