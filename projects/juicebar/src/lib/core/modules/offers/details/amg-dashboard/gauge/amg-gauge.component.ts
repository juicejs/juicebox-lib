import {Component, computed, input} from '@angular/core';

/** The arc runs from the bottom clockwise round to the lower right, as the old gauge's did (0.5π to 2.2π) */
const SIZE = 190;
const LINE_WIDTH = Math.round(0.06 * SIZE);
const RADIUS = SIZE / 2 - LINE_WIDTH;
const START_ANGLE = Math.PI * 0.5;
const END_ANGLE = Math.PI * 2.2;

function pointAt(angle: number): string {
  const x = SIZE / 2 + RADIUS * Math.cos(angle);
  const y = SIZE / 2 + RADIUS * Math.sin(angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

/** The whole arc; the value's arc is the same path drawn in part */
const ARC = `M ${pointAt(START_ANGLE)} A ${RADIUS} ${RADIUS} 0 1 1 ${pointAt(END_ANGLE)}`;

/** A figure as the old gauge wrote it: under 10,000 in German style ("1.234"), larger in short form ("12.5k") */
export function formatGaugeFigure(value: number): string {
  const figure = Math.round(Number(value) || 0);
  const digits = Math.ceil(Math.log10(figure + 1));
  if (digits < 5) return new Intl.NumberFormat('de-DE').format(figure).toLowerCase();
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    compactDisplay: 'short',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(figure).toLowerCase();
}

/**
 * How much of the arc the figure fills: the figure over the maximum, all of it at or above the maximum; none without a
 * maximum, as the old gauge stopped at its first frame then
 */
export function gaugeFraction(value: number, max: number): number {
  const figure = Number(value) || 0;
  const limit = Number(max) || 0;
  if (figure <= 0 || limit <= 0) return 0;
  if (figure >= limit) return 1;
  return figure / limit;
}

/**
 * A gauge of the AMG pages, drawn as the old `app-gauge` was: an arc filled by the figure over the maximum, red from
 * two thirds on, the figure in its middle and, where given, a number besides (the total stock).
 */
@Component({
  selector: 'app-amg-gauge',
  templateUrl: './amg-gauge.component.html',
  styleUrl: './amg-gauge.component.scss',
})
export class AmgGaugeComponent {
  /** The figure */
  readonly value = input(0);
  /** The figure that fills the arc */
  readonly max = input(0);
  /** Written below the figure where it is not 0 or empty */
  readonly extra = input<number | null>(null);
  /** What the gauge shows, for assistive technology (the label above it) */
  readonly label = input('');

  protected readonly arc = ARC;
  protected readonly lineWidth = LINE_WIDTH;
  protected readonly figure = computed(() => formatGaugeFigure(this.value()));
  protected readonly extraShown = computed(() => this.extra() ? String(this.extra()) : '');
  private readonly fraction = computed(() => gaugeFraction(this.value(), this.max()));
  /** The value's arc, as a part of the whole path's length (1) */
  protected readonly dash = computed(() => `${this.fraction()} 1`);
  protected readonly high = computed(() => this.fraction() >= 0.66);
  protected readonly ariaLabel = computed(() =>
    [this.label(), this.figure(), this.extraShown() ? `/ ${this.extraShown()}` : ''].filter(part => !!part).join(' '));
}
