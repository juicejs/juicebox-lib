/** Elements a room plan's drawing may not bring into the admin: scripts, embedded documents, and animations that can set a link */
const UNSAFE_ELEMENTS = new Set([
  'script', 'foreignobject', 'iframe', 'object', 'embed',
  'set', 'animate', 'animatemotion', 'animatetransform', 'discard', 'handler', 'listener',
]);
/** Link attributes whose value the browser may load or run */
const LINK_ATTRIBUTES = new Set(['href', 'src', 'action', 'formaction']);
/** Schemes that run code or bring in a document */
const UNSAFE_SCHEME = /^(javascript|vbscript|data):/;

/**
 * A room plan's drawing as an SVG element, with what could run code taken out: scripts, embedded documents, the SMIL
 * animations that can change a link, event handler attributes, and links to `javascript:`, `vbscript:` or `data:`
 * (read as the browser reads a URL, without the tabs, line breaks and other control characters it ignores). The text
 * is read as the old picker's `innerHTML` read it, so plans with HTML entities or without an `xmlns` still show.
 * Null where the text holds no SVG drawing.
 */
export function sanitisePlan(drawing: string): SVGSVGElement | null {
  const svg = new DOMParser().parseFromString(drawing, 'text/html').querySelector('svg');
  if (!svg) return null;
  for (const element of Array.from(svg.querySelectorAll('*'))) {
    if (UNSAFE_ELEMENTS.has(element.localName.toLowerCase())) element.remove();
  }
  for (const element of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.localName.toLowerCase();
      if (name.startsWith('on')) {
        element.removeAttribute(attribute.name);
      } else if (LINK_ATTRIBUTES.has(name) && UNSAFE_SCHEME.test(asUrl(attribute.value))) {
        element.removeAttribute(attribute.name);
      }
    }
  }
  return svg as unknown as SVGSVGElement;
}

/** The value as the URL parser sees its scheme: without whitespace and control characters, in lower case */
function asUrl(value: string): string {
  return value.replace(/[\u0000- \u007f-\u009f]/g, '').toLowerCase();
}
