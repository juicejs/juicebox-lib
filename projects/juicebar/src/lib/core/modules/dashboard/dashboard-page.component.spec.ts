import {Component} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {DomSanitizer} from '@angular/platform-browser';
import {provideRouter, Router} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../shared/services/configuration.service';
import {JuiceboxService} from '../../shared/services/Juicebox.service';
import {DashboardPageComponent} from './dashboard-page.component';
import {DashboardService} from './dashboard.service';
import {DashboardTranslationPipe} from './i18n/dashboard.translation';

@Component({selector: 'app-project-widget', template: '<p class="project-widget">From the project</p>'})
class ProjectWidgetComponent {}

describe('DashboardPageComponent', () => {
  async function setup(configuration: unknown = {success: true, payload: []}, before?: () => void) {
    TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), DashboardTranslationPipe],
    });
    signInTestUser();
    before?.();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema').mockResolvedValue(configuration as never);
    const dashboard = TestBed.inject(DashboardService);
    let visitors = 0;
    dashboard.addWidget({id: 'visitors', header: 'Visitors', body: [{label: 'Today', value: () => Promise.resolve(++visitors)}], footer: '<b>live</b>', color: 'red'});
    dashboard.addWidget({id: 'users', header: 'Users', body: [{value: 3}], footer: '', navigateTo: '/main/users'});
    const fixture = TestBed.createComponent(DashboardPageComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement};
  }

  it('shows the widgets as cards in the order added, their texts worked out and HTML shown as HTML', async () => {
    const {element} = await setup();
    const cards = [...element.querySelectorAll('.widget')];
    expect(cards.map(card => card.querySelector('.widget__title')!.textContent)).toEqual(['Visitors', 'Users']);
    expect(cards[0].querySelector('.widget__body')!.textContent).toContain('Today');
    expect(cards[0].querySelector('.widget__body')!.textContent).toContain('1');
    expect(cards[0].querySelector('.widget__footer b')!.textContent).toBe('live');
    expect((cards[0].querySelector('.widget__header') as HTMLElement).style.borderColor).toBe('red');
  });

  it('keeps a text\'s markup but takes out what could run code', async () => {
    const {element} = await setup(undefined, () => TestBed.inject(DashboardService).addWidget({
      id: 'unsafe', header: 'Client <img src="x" onerror="window.hacked = true">', body: [{value: '<h2>5</h2><script>window.hacked = true</script>'}],
      footer: '<a href="javascript:window.hacked = true">open</a>',
    }));
    const card = element.querySelector('.widget')!;
    expect(card.querySelector('.widget__body h2')!.textContent).toBe('5');
    expect(card.querySelector('script')).toBeNull();
    expect(card.querySelector('img')!.hasAttribute('onerror')).toBe(false);
    // Angular turns a `javascript:` link into an `unsafe:` one, which runs nothing
    expect(card.querySelector('a')!.getAttribute('href')).toMatch(/^unsafe:/);
    expect((window as unknown as {hacked?: boolean}).hacked).toBeUndefined();
  });

  it('shows a text the module itself marked trusted as given', async () => {
    const {element} = await setup(undefined, () => TestBed.inject(DashboardService).addWidget({
      id: 'trusted', header: 'Styled', body: [{value: () => TestBed.inject(DomSanitizer).bypassSecurityTrustHtml('<span style="color: red">red</span>')}],
      footer: '',
    }));
    expect((element.querySelector('.widget__body span[style]') as HTMLElement).style.color).toBe('red');
  });

  it('works a widget out again with its reload icon', async () => {
    const {fixture, element} = await setup();
    (element.querySelector('.widget__reload') as HTMLButtonElement).click();
    await settle(fixture);
    expect(element.querySelector('.widget__body')!.textContent).toContain('2');
  });

  it('opens the address a widget names, and nothing for a widget without one', async () => {
    const {element} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const [first, second] = [...element.querySelectorAll<HTMLElement>('.widget')];
    first.click();
    expect(navigate).not.toHaveBeenCalled();
    second.click();
    expect(navigate).toHaveBeenCalledWith('/main/users');
  });

  it('adds the configured component after the cards', async () => {
    const {element} = await setup({success: true, payload: [{key: 'dashboard', component: 'projectWidget'}]},
      () => TestBed.inject(JuiceboxService).register('projectWidget', ProjectWidgetComponent));
    expect(element.querySelector('.project-widget')?.textContent).toBe('From the project');
  });

  it('reads the widgets again at the configured interval', async () => {
    vi.useFakeTimers({shouldAdvanceTime: true});
    try {
      const {fixture, element} = await setup({success: true, payload: [{key: 'dashboard', refresh: 5000}]});
      await vi.advanceTimersByTimeAsync(5000);
      await settle(fixture);
      expect(element.querySelector('.widget__body')!.textContent).toContain('2');
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads them only by the reload icon without the configuration', async () => {
    vi.useFakeTimers({shouldAdvanceTime: true});
    try {
      const {fixture, element} = await setup();
      await vi.advanceTimersByTimeAsync(60000);
      await settle(fixture);
      expect(element.querySelector('.widget__body')!.textContent).toContain('1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the widgets when the configuration is refused, or its request fails', async () => {
    expect((await setup({success: false})).element.querySelectorAll('.widget').length).toBe(2);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const configuration = {then: (_: unknown, reject: (error: unknown) => void) => reject({status: 500})};
    expect((await setup(configuration)).element.querySelectorAll('.widget').length).toBe(2);
  });

  it('reloads the card it was clicked on when two widgets share an id', async () => {
    const {fixture, element} = await setup(undefined, () => {
      const dashboard = TestBed.inject(DashboardService);
      dashboard.addWidget({id: 'finances', header: 'Total Turnover', body: [{value: 1}], footer: ''});
      dashboard.addWidget({id: 'finances', header: 'Period Profit', body: [{value: 2}], footer: ''});
    });
    const reloads = element.querySelectorAll<HTMLButtonElement>('.widget__reload');
    reloads[1].click();
    await settle(fixture);
    expect([...element.querySelectorAll('.widget__title')].map(title => title.textContent)).toEqual(['Total Turnover', 'Period Profit', 'Visitors', 'Users']);
  });

  it('opens a card\'s address from the keyboard by its title, and Enter on the reload icon only reloads', async () => {
    const {element} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const card = element.querySelectorAll<HTMLElement>('.widget')[1];
    card.querySelector<HTMLButtonElement>('.widget__reload')!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    expect(navigate).not.toHaveBeenCalled();
    card.querySelector<HTMLButtonElement>('button.widget__title')!.click();
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/main/users');
  });
});
