import {TestBed} from '@angular/core/testing';
import {CommerceService} from '../commerce.service';
import {Order} from '../commerce.types';
import {OrderStore} from './order-store';

describe('OrderStore', () => {
  it('keeps the order opened last when an earlier one answers later', async () => {
    const answers = new Map<string, (order: Order) => void>();
    TestBed.configureTestingModule({
      providers: [OrderStore, {provide: CommerceService, useValue: {
        get: (id: string) => new Promise(resolve => answers.set(id, order => resolve({success: true, payload: order}))),
      }}],
    });
    const store = TestBed.inject(OrderStore);
    const first = store.load('a');
    const second = store.load('b');
    answers.get('b')!({_id: 'b', items: []});
    await second;
    answers.get('a')!({_id: 'a', items: []});
    await first;
    expect(store.order()?._id).toBe('b');
  });
});
