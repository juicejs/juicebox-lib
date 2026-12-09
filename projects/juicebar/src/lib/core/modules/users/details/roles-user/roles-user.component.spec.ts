import {TestBed} from '@angular/core/testing';
import {ActivatedRoute} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {UserTranslationPipe} from '../../i18n/user.translation';
import {UsersService} from '../../users.service';
import {RolesUserComponent} from './roles-user.component';

/** The roles as the user record has them */
const USER_ROLES = {o1: [
  {role: 'trainings:role', permissions: {read: true, update: true}},
  {role: 'users:role', permissions: {read: true}},
]};
/** The same roles as the provenance call answers them */
const WITH_ORIGIN = [
  {role: 'trainings:role', permissions: {read: true, update: true}, source: 'user', groupBaseline: {read: true, update: false},
    deviations: [{permission: 'update', groupValue: false, userValue: true}]},
  {role: 'users:role', permissions: {read: true}, source: 'group', groupBaseline: {read: true}},
  {role: 'exports:role', permissions: {}, source: 'user'},
];

describe('RolesUserComponent: where a role comes from', () => {
  // setLanguage keeps the language in localStorage, which the other test files share
  afterEach(() => localStorage.removeItem('language'));

  async function setup(provenance: () => Promise<unknown> = async () => ({success: true, payload: WITH_ORIGIN})) {
    TestBed.configureTestingModule({
      imports: [RolesUserComponent],
      providers: [
        ...provideJuicebarTesting(),
        UserTranslationPipe,
        {provide: ActivatedRoute, useValue: {snapshot: {parent: {params: {id: 'u1'}}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setLanguage('en_GB');
    vi.spyOn(juicebox, 'hasPermission').mockReturnValue(true);
    vi.spyOn(juicebox, 'getUserOrganisationId').mockReturnValue('o1');
    vi.spyOn(juicebox, 'getOrganisations').mockResolvedValue({success: true, payload: [{_id: 'o1', name: 'City'}]});
    vi.spyOn(juicebox, 'showToast').mockImplementation(() => undefined);
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema').mockResolvedValue({success: true, payload: []} as never);

    const users = TestBed.inject(UsersService);
    vi.spyOn(users, 'getUser').mockImplementation(async () => ({success: true, payload: {_id: 'u1', roles: structuredClone(USER_ROLES)}}));
    const origin = vi.spyOn(users, 'getUserRolesWithProvenance').mockImplementation(provenance as never);
    const reset = vi.spyOn(users, 'resetRole').mockResolvedValue({success: true} as never);

    const fixture = TestBed.createComponent(RolesUserComponent);
    fixture.detectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const rowTexts = () => [...element.querySelectorAll('table.data-table > tbody > tr')].map(row => row.textContent.replace(/\s+/g, ' ').trim());
    const buttons = (label: string) => element.querySelectorAll(`tbody button[aria-label="${label}"]`).length;
    return {fixture, component: fixture.componentInstance, origin, reset, rowTexts, buttons};
  }

  it('shows the roles alone on a backend that does not know their origin, however it says so', async () => {
    const answers: Array<() => Promise<unknown>> = [
      async () => ({success: false, error: 'not_found'}),
      async () => false,
      () => Promise.reject(new Error('404')),
      // Rows without the properties: nothing to show either
      async () => ({success: true, payload: USER_ROLES.o1}),
    ];
    for (const answer of answers) {
      TestBed.resetTestingModule();
      const {rowTexts, buttons} = await setup(answer);
      expect(rowTexts().length).toBe(2);
      expect(rowTexts().join(' ')).not.toMatch(/Follows group|User-defined/);
      expect(buttons('Remove')).toBe(2);
      expect(buttons('Reset to group')).toBe(0);
    }
  });

  it('shows each role\'s origin, what differs from the group, and reset in place of remove, where the rows carry them', async () => {
    const {origin, rowTexts, buttons} = await setup();
    expect(origin).toHaveBeenCalledWith('u1', 'o1');
    const [changed, inherited, own] = rowTexts();
    expect(changed).toContain('User-defined');
    expect(changed).toMatch(/update\s*No\s*Yes/);
    expect(inherited).toContain('Follows group');
    expect(own).toContain('User-defined');
    // Reset for the role the user changed away from its group; Remove only for the role no group gives
    expect(buttons('Reset to group')).toBe(1);
    expect(buttons('Remove')).toBe(1);
  });

  it('resets a changed role to its group and reads the roles again', async () => {
    const {component, fixture, origin, reset} = await setup();
    component.resetToGroup(WITH_ORIGIN[0]);
    await component.promiseBtn;
    await settle(fixture);
    expect(reset).toHaveBeenCalledWith('u1', 'trainings:role', 'o1');
    expect(origin).toHaveBeenCalledTimes(2);
  });
});
