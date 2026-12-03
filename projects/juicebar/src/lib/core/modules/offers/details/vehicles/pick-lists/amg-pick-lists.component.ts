import {CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup, moveItemInArray, transferArrayItem} from '@angular/cdk/drag-drop';
import {Component, input, model} from '@angular/core';
import {ButtonComponent, IconComponent, TooltipDirective} from '../../../../../../ui-components';

/** One record the lists offer: its id, its name and, on hover, a hint */
export interface PickItem {
  id: string;
  label: string;
  hint?: string;
}

/**
 * Two lists side by side, as the old dragula lists of the AMG pages: on the left what is not chosen, on the right what
 * is, in its order. A record is dragged from one list to the other or to another place in its list; Enter or Space
 * moves it to the end of the other list. The buttons between move all of the left to the end of the right, and all of
 * the right to the start of the left.
 */
@Component({
  selector: 'app-amg-pick-lists',
  templateUrl: './amg-pick-lists.component.html',
  styleUrl: './amg-pick-lists.component.scss',
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, ButtonComponent, IconComponent, TooltipDirective],
})
export class AmgPickListsComponent {
  /** The records not chosen */
  readonly available = model<PickItem[]>([]);
  /** The records chosen, in their order */
  readonly chosen = model<PickItem[]>([]);
  readonly selectAllLabel = input('');
  readonly deselectAllLabel = input('');
  /** A fixed height for both lists, which then scroll (the suggested events' 500px) */
  readonly listHeight = input<string | null>(null);

  protected onDrop(event: CdkDragDrop<PickItem[]>): void {
    const available = [...this.available()];
    const chosen = [...this.chosen()];
    const list = (data: PickItem[]) => data === this.chosen() ? chosen : available;
    if (event.previousContainer === event.container) {
      moveItemInArray(list(event.container.data), event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(list(event.previousContainer.data), list(event.container.data), event.previousIndex, event.currentIndex);
    }
    this.available.set(available);
    this.chosen.set(chosen);
  }

  /** The keyboard's way to move a record to the other list; the mouse drags it */
  protected move(item: PickItem, fromChosen: boolean): void {
    if (fromChosen) {
      this.chosen.update(chosen => chosen.filter(other => other !== item));
      this.available.update(available => [...available, item]);
    } else {
      this.available.update(available => available.filter(other => other !== item));
      this.chosen.update(chosen => [...chosen, item]);
    }
  }

  protected selectAll(): void {
    this.chosen.update(chosen => [...chosen, ...this.available()]);
    this.available.set([]);
  }

  protected deselectAll(): void {
    this.available.update(available => [...this.chosen(), ...available]);
    this.chosen.set([]);
  }
}
