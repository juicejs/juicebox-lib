import {CdkMenu, CdkMenuItem, CdkMenuTrigger} from '@angular/cdk/menu';
import {Component, computed, ElementRef, inject, input} from '@angular/core';
import {ButtonComponent, IconComponent, TooltipDirective} from '../../../../../../ui-components';
import {OffersTranslationPipe} from '../../../i18n/offers.translation';
import {ChartBar} from '../amg-deals-shared';

/** The downloads' file name; the old chart's library named them after its random chart id */
const FILE_NAME = 'chart';
/** The drawing's size: the old chart's height, and a width that leaves the names room */
const SVG_WIDTH = 640;
const SVG_HEIGHT = 300;

/** The value axis: 0 up to a round number at or above the largest count, in about five steps */
export function axisTicks(max: number): number[] {
  if (!(max > 0)) return [0];
  const raw = max / 5;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = Math.max(1, [1, 2, 5, 10].find(nice => raw <= nice * power)! * power);
  const top = Math.ceil(max / step) * step;
  return Array.from({length: Math.round(top / step) + 1}, (_, index) => index * step);
}

/**
 * The chart's numbers as the old chart library wrote them to a CSV file: the header `category,series-0` (its one series
 * had no name), then each product with its count; commas are left out of a product's name.
 */
export function chartCsv(bars: ChartBar[]): string {
  return ['category,series-0', ...bars.map(bar => `${bar.name.split(',').join('')},${bar.count}`)].join('\n');
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The chart drawn as SVG, as the page shows it: the products' names, their bars in `color` and the value axis */
export function chartSvg(bars: ChartBar[], ticks: number[], color: string): string {
  const left = 190;
  const right = SVG_WIDTH - 20;
  const top = 10;
  const bottom = SVG_HEIGHT - 30;
  const max = ticks[ticks.length - 1] || 1;
  const step = bars.length ? (bottom - top) / bars.length : 0;
  const x = (value: number) => left + (right - left) * Math.min(1, value / max);
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" font-family="sans-serif" font-size="12">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
  ];
  bars.forEach((bar, index) => {
    const y = top + index * step;
    const height = Math.max(1, step * 0.6);
    parts.push(`<text x="${left - 8}" y="${y + step / 2}" text-anchor="end" dominant-baseline="middle" fill="#555555">${escapeXml(bar.name)}</text>`);
    parts.push(`<rect x="${left}" y="${y + (step - height) / 2}" width="${x(bar.count) - left}" height="${height}" fill="${color}"/>`);
  });
  for (const tick of ticks) {
    parts.push(`<text x="${x(tick)}" y="${bottom + 18}" text-anchor="middle" fill="#555555">${tick}</text>`);
  }
  parts.push('</svg>');
  return parts.join('');
}

/**
 * The deals page's chart of the products, as the old bar chart drew it: a horizontal orange bar for each product,
 * its length the product's count, the product's name on it and along the axis, 300 pixels high.
 */
@Component({
  selector: 'app-amg-products-chart',
  templateUrl: './amg-products-chart.component.html',
  styleUrl: './amg-products-chart.component.scss',
  imports: [TooltipDirective, ButtonComponent, IconComponent, CdkMenuTrigger, CdkMenu, CdkMenuItem, OffersTranslationPipe],
})
export class AmgProductsChartComponent {
  private readonly element = inject(ElementRef<HTMLElement>);
  readonly bars = input<ChartBar[]>([]);

  protected readonly ticks = computed(() => axisTicks(Math.max(0, ...this.bars().map(bar => bar.count))));
  protected readonly rows = computed(() => {
    const top = this.ticks()[this.ticks().length - 1] || 1;
    return this.bars().map(bar => ({...bar, percent: Math.min(100, bar.count / top * 100), tip: `${bar.name}: ${bar.count}`}));
  });
  protected readonly tickMarks = computed(() => {
    const ticks = this.ticks();
    const top = ticks[ticks.length - 1] || 1;
    return ticks.map(value => ({value, percent: value / top * 100}));
  });

  /** The chart as an SVG image, as the old chart's menu offered it */
  protected downloadSvg(): void {
    this.save(new Blob([this.svg()], {type: 'image/svg+xml'}), '.svg');
  }

  /** The chart as a PNG image, drawn from its SVG */
  protected downloadPng(): void {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = SVG_WIDTH;
      canvas.height = SVG_HEIGHT;
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      canvas.toBlob(blob => {
        if (blob) this.save(blob, '.png');
      });
    };
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(this.svg());
  }

  /** The chart's numbers as a CSV file */
  protected downloadCsv(): void {
    this.save(new Blob([chartCsv(this.bars())], {type: 'text/csv'}), '.csv');
  }

  private svg(): string {
    const bar = this.element.nativeElement.querySelector('.chart-bar');
    const color = bar ? getComputedStyle(bar).backgroundColor : '#f58220';
    return chartSvg(this.bars(), this.ticks(), color);
  }

  private save(blob: Blob, extension: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = FILE_NAME + extension;
    link.click();
    URL.revokeObjectURL(url);
  }
}
