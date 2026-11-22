import {sanitisePlan} from './room-plan';

describe('sanitisePlan', () => {
  it('keeps the seats and takes out what could run code', () => {
    const svg = sanitisePlan(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" onload="alert(1)">
      <script>alert(2)</script>
      <g id="A1" onclick="alert(3)"><circle r="4"/></g>
      <a xlink:href="javascript:alert(4)"><rect width="2" height="2"/></a>
      <foreignObject><div>html</div></foreignObject>
    </svg>`);
    expect(svg).not.toBeNull();
    expect(svg!.querySelector('[id="A1"] circle')).not.toBeNull();
    expect(svg!.querySelector('script')).toBeNull();
    expect(svg!.getElementsByTagName('foreignObject').length).toBe(0);
    expect(svg!.getAttribute('onload')).toBeNull();
    expect(svg!.querySelector('[id="A1"]')!.getAttribute('onclick')).toBeNull();
    expect(svg!.querySelector('a')!.hasAttribute('xlink:href')).toBe(false);
  });

  it('reads a link as the URL parser does, and drops animations that set one', () => {
    const svg = sanitisePlan(`<svg><a id="tab" href="java&#x09;script:alert(1)"><circle r="1"/></a>
      <a id="anim"><set attributeName="href" to="javascript:alert(2)"/><circle r="1"/></a>
      <a id="data" href=" DATA:text/html,x"><circle r="1"/></a>
      <a id="seat" href="#A2"><circle r="1"/></a></svg>`);
    expect(svg!.querySelector('#tab')!.hasAttribute('href')).toBe(false);
    expect(svg!.querySelector('#anim set')).toBeNull();
    expect(svg!.querySelector('#data')!.hasAttribute('href')).toBe(false);
    expect(svg!.querySelector('#seat')!.getAttribute('href')).toBe('#A2');
  });

  it('shows plans the old page showed: with HTML entities, and without an xmlns', () => {
    const svg = sanitisePlan('<svg width="10" height="10"><text>Row&nbsp;1</text><g id="B1"><rect width="1" height="1"/></g></svg>');
    expect(svg).not.toBeNull();
    expect(svg!.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg!.querySelector('[id="B1"] rect')!.namespaceURI).toBe('http://www.w3.org/2000/svg');
  });

  it('refuses a text that holds no SVG drawing', () => {
    expect(sanitisePlan('<html><body>no plan</body></html>')).toBeNull();
    expect(sanitisePlan('not even markup <')).toBeNull();
  });
});
