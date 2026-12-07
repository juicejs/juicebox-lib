import {TestBed} from '@angular/core/testing';
import {PaginatorComponent} from './paginator.component';

describe('PaginatorComponent', () => {
  function setup(length: number) {
    TestBed.configureTestingModule({imports: [PaginatorComponent]});
    const fixture = TestBed.createComponent(PaginatorComponent);
    fixture.componentRef.setInput('length', length);
    fixture.componentRef.setInput('pageSize', 10);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return {
      range: () => element.querySelector('.paginator-range')!.textContent!.replace(/\s+/g, ' ').trim(),
      pages: () => Array.from(element.querySelectorAll('.pager-num')).map(page => page.textContent!.trim()),
      arrows: () => Array.from(element.querySelectorAll<HTMLButtonElement>('.pager-arrow')).map(arrow => arrow.disabled),
    };
  }

  it('with no items, reads "0 of 0", shows no page number and both arrows off', () => {
    const {range, pages, arrows} = setup(0);
    expect(range()).toBe('0 of 0');
    expect(pages()).toEqual([]);
    expect(arrows()).toEqual([true, true]);
  });

  it('with items, reads the range of the page and shows its page numbers', () => {
    const {range, pages} = setup(12);
    expect(range()).toBe('1–10 of 12');
    expect(pages()).toEqual(['1', '2']);
  });
});
