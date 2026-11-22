import {afterNextRender, Component, ElementRef, inject, Injector, input, OnDestroy, OnInit, output, signal, viewChild} from '@angular/core';
import type SvgPanZoom from 'svg-pan-zoom';
import {ProgressSpinnerComponent} from '../../../../../ui-components';
import {CommerceService} from '../../commerce.service';
import {AssetChoice, LedgerAsset} from '../../commerce.types';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';
import {sanitisePlan} from './room-plan';

/** The seat colours of the old picker, as its legend shows them */
const FREE = 'green';
const SELECTED = 'red';
/** Two taps closer in time than this are a double tap */
const DOUBLE_TAP_MS = 300;

type PanZoom = ReturnType<typeof SvgPanZoom>;

/**
 * A seated ticket's seats on the room plan, as the old picker chose them: the free seats are green; a click selects a
 * free seat (red) or frees a selected one, and once as many seats are selected as the quantity a further one replaces
 * the one selected first. The plan moves and zooms (svg-pan-zoom; pinching and a double tap by the browser's pointer
 * events, where the old picker used Hammer.js). A plan whose drawing can't be read reports `unreadable`.
 */
@Component({
  selector: 'app-seating-ticket',
  templateUrl: './seating-ticket.component.html',
  styleUrl: './seating-ticket.component.scss',
  imports: [ProgressSpinnerComponent, CommerceTranslationPipe],
})
export class SeatingTicketComponent implements OnInit, OnDestroy {
  private readonly service = inject(CommerceService);
  private readonly injector = inject(Injector);

  readonly asset = input.required<LedgerAsset>();
  /** How many seats can be selected */
  readonly quantity = input(1);
  readonly choice = output<AssetChoice>();
  readonly unreadable = output<void>();

  protected readonly loading = signal(true);
  protected readonly hasPlan = signal(false);
  private readonly plan = viewChild<ElementRef<SVGSVGElement>>('plan');
  private selected: string[] = [];
  private panZoom: PanZoom | null = null;
  private destroyed = false;
  private readonly cleanups: Array<() => void> = [];

  async ngOnInit(): Promise<void> {
    this.choice.emit({seats: []});
    const asset = this.asset();
    const availability = await this.service.getAvailability(asset.id, {});
    const answer = availability?.payload;
    const free: string[] = answer && !Array.isArray(answer) ? answer.volume ?? [] : [];
    const seating = asset.strategy?.params?.seating;
    const plan = seating ? await this.service.getRoomPlan(seating) : null;
    this.loading.set(false);
    const path = plan?.media?.[0]?.fullPath;
    if (!path || this.destroyed) return;
    const drawing = await this.service.downloadPlan(path).catch(() => '');
    if (this.destroyed) return;
    const svg = drawing ? sanitisePlan(drawing) : null;
    if (!svg) {
      this.unreadable.emit();
      return;
    }
    this.hasPlan.set(true);
    // The outer drawing exists once the view shows it
    afterNextRender(() => void this.mount(svg, free), {injector: this.injector});
  }

  private async mount(svg: SVGSVGElement, free: string[]): Promise<void> {
    const host = this.plan()?.nativeElement;
    if (!host || this.destroyed) return;
    host.appendChild(document.importNode(svg, true));
    for (const id of free) this.prepareSeat(host, id);
    await this.startPanZoom(host);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cleanups.forEach(cleanup => cleanup());
    this.panZoom?.destroy();
  }

  private prepareSeat(host: SVGSVGElement, id: string): void {
    const seat = host.querySelector<SVGElement>(`[id="${CSS.escape(id)}"]`);
    const shape = seat?.children[0] as SVGElement | undefined;
    if (!seat || !shape) return;
    shape.style.setProperty('fill', FREE, 'important');
    seat.style.cursor = 'pointer';
    seat.setAttribute('role', 'button');
    seat.setAttribute('tabindex', '0');
    seat.setAttribute('aria-pressed', 'false');
    seat.setAttribute('aria-label', id);
    const toggle = () => this.toggle(host, seat, shape);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      toggle();
    };
    seat.addEventListener('click', toggle);
    seat.addEventListener('keydown', onKey);
    this.cleanups.push(() => {
      seat.removeEventListener('click', toggle);
      seat.removeEventListener('keydown', onKey);
    });
  }

  private toggle(host: SVGSVGElement, seat: SVGElement, shape: SVGElement): void {
    const id = seat.id;
    if (this.selected.includes(id)) {
      this.mark(seat, shape, false);
      this.selected = this.selected.filter(selected => selected !== id);
    } else {
      if (this.selected.length >= this.quantity()) {
        // The seat selected first makes way
        const [first, ...rest] = this.selected;
        this.selected = rest;
        const freed = first ? host.querySelector<SVGElement>(`[id="${CSS.escape(first)}"]`) : null;
        if (freed?.children[0]) this.mark(freed, freed.children[0] as SVGElement, false);
      }
      this.mark(seat, shape, true);
      this.selected = [...this.selected, id];
    }
    this.choice.emit({seats: [...this.selected]});
  }

  private mark(seat: SVGElement, shape: SVGElement, selected: boolean): void {
    shape.style.setProperty('fill', selected ? SELECTED : FREE, 'important');
    seat.setAttribute('aria-pressed', String(selected));
  }

  /** Mouse: drag to move, wheel to zoom, double click to zoom in. Touch: drag, pinch and double tap. */
  private async startPanZoom(host: SVGSVGElement): Promise<void> {
    const svgPanZoom = (await import('svg-pan-zoom')).default;
    if (this.destroyed) return;
    this.panZoom = svgPanZoom(host, {
      zoomEnabled: false,
      dblClickZoomEnabled: false,
      customEventsHandler: {
        // svg-pan-zoom leaves touch alone; the pointer handlers below take it
        haltEventListeners: ['touchstart', 'touchend', 'touchmove', 'touchleave', 'touchcancel'],
        init: options => {
          options.instance.enableZoom();
          this.listenToTouch(options.svgElement, options.instance);
        },
        destroy: () => undefined,
      },
    });
  }

  private listenToTouch(svg: SVGSVGElement, instance: PanZoom): void {
    const touches = new Map<number, {x: number; y: number}>();
    let pinch: {distance: number; zoom: number} | null = null;
    let lastTap = 0;
    const distance = () => {
      const [a, b] = [...touches.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      touches.set(event.pointerId, {x: event.clientX, y: event.clientY});
      if (touches.size === 2) pinch = {distance: distance(), zoom: instance.getZoom()};
    };
    const move = (event: PointerEvent) => {
      const last = touches.get(event.pointerId);
      if (event.pointerType !== 'touch' || !last) return;
      event.preventDefault();
      touches.set(event.pointerId, {x: event.clientX, y: event.clientY});
      if (touches.size === 1) {
        instance.panBy({x: event.clientX - last.x, y: event.clientY - last.y});
      } else if (pinch && touches.size === 2 && pinch.distance) {
        instance.zoom(pinch.zoom * (distance() / pinch.distance));
      }
    };
    const up = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      touches.delete(event.pointerId);
      if (touches.size < 2) pinch = null;
      if (touches.size === 0) {
        if (event.timeStamp - lastTap < DOUBLE_TAP_MS) {
          instance.zoomIn();
          lastTap = 0;
        } else {
          lastTap = event.timeStamp;
        }
      }
    };
    const doubleClick = () => instance.zoomIn();
    svg.style.touchAction = 'none';
    svg.addEventListener('pointerdown', down);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('dblclick', doubleClick);
    this.cleanups.push(() => {
      svg.removeEventListener('pointerdown', down);
      svg.removeEventListener('pointermove', move);
      svg.removeEventListener('pointerup', up);
      svg.removeEventListener('pointercancel', up);
      svg.removeEventListener('dblclick', doubleClick);
    });
  }
}
