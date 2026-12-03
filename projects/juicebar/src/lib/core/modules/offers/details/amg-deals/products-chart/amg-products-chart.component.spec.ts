import {chartCsv, chartSvg} from './amg-products-chart.component';

describe('AmgProductsChartComponent downloads', () => {
  const bars = [{name: 'Teilnehmer, ohne Hotel', count: 20}, {name: 'Begleitperson <18', count: 5}];

  it('writes the numbers as the old chart library did: "category,series-0", then each product without its commas', () => {
    expect(chartCsv(bars)).toBe('category,series-0\nTeilnehmer ohne Hotel,20\nBegleitperson <18,5');
  });

  it('draws each product\'s name and bar, and the axis, as an SVG image', () => {
    const svg = chartSvg(bars, [0, 10, 20], 'rgb(245, 130, 32)');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain('>Teilnehmer, ohne Hotel</text>');
    expect(svg).toContain('>Begleitperson &lt;18</text>');
    expect(svg.match(/fill="rgb\(245, 130, 32\)"/g)?.length).toBe(2);
    expect(svg).toContain('>20</text>');
  });
});
