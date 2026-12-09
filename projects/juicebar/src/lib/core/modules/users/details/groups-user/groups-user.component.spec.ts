import {TestBed} from '@angular/core/testing';
import {ActivatedRoute} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {UserTranslationPipe} from '../../i18n/user.translation';
import {UsersService} from '../../users.service';
import {GroupsUserComponent} from './groups-user.component';

const TRAINER = {key: 'trainer', name: 'Trainer', roles: [
  {role: 'trainings:role', permissions: {read: true, update: true, delete: false}},
  {role: 'users:role', permissions: {read: true}},
]};
const ADMIN = {key: 'admin', name: 'Administrator', roles: []};

describe('GroupsUserComponent: a user\'s groups in one organisation, as in the old juicebox', () => {
  // setLanguage keeps the language in localStorage, which the other test files share
  afterEach(() => localStorage.removeItem('language'));

  async function setup(confirmed = true) {
    TestBed.configureTestingModule({
      imports: [GroupsUserComponent],
      providers: [
        ...provideJuicebarTesting(),
        UserTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {params: of({id: 'u1'})}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setLanguage('en_GB');
    vi.spyOn(juicebox, 'hasPermission').mockReturnValue(true);
    vi.spyOn(juicebox, 'getOrganisations').mockResolvedValue({success: true, payload: [{_id: 'o1', name: 'City'}, {_id: 'o2', name: 'State'}]});
    const toast = vi.spyOn(juicebox, 'showToast').mockImplementation(() => undefined);

    const users = TestBed.inject(UsersService);
    vi.spyOn(users, 'getUser').mockResolvedValue({success: true, payload: {_id: 'u1'}});
    vi.spyOn(users, 'getAllGroups').mockResolvedValue({success: true, payload: [TRAINER, ADMIN]});
    vi.spyOn(users, 'getUserGroups').mockResolvedValue({success: true, payload: {groups: {o1: [TRAINER], o2: []}}});
    const add = vi.spyOn(users, 'addGroupToUser').mockResolvedValue({success: true});
    const remove = vi.spyOn(users, 'deleteGroupFromUser').mockResolvedValue({success: true});
    vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({closed: of(confirmed)} as never);

    const fixture = TestBed.createComponent(GroupsUserComponent);
    fixture.detectChanges();
    await settle(fixture);
    const text = () => (fixture.nativeElement as HTMLElement).textContent.replace(/\s+/g, ' ');
    return {fixture, component: fixture.componentInstance as any, add, remove, toast, text};
  }

  it('shows the groups of the user\'s first organisation, each with the permissions its roles switch on', async () => {
    const {component, text} = await setup();
    expect(component.selectedOrganisation()).toBe('o1');
    expect(component.rows().map(row => row.group.name)).toEqual(['Trainer']);
    expect(component.rows()[0].roles).toEqual([
      {role: 'trainings:role', permissions: 'read, update'},
      {role: 'users:role', permissions: 'read'},
    ]);
    expect(text()).toContain('read, update');
    // A group the user already has there cannot be picked again
    expect(component.groups()).toEqual([
      {key: 'trainer', name: 'Trainer', disabled: true},
      {key: 'admin', name: 'Administrator', disabled: false},
    ]);
  });

  it('shows another organisation\'s groups when it is picked', async () => {
    const {component, fixture, text} = await setup();
    await component.organisationChanged('o2');
    await settle(fixture);
    expect(component.rows()).toEqual([]);
    expect(component.groups().every(group => !group.disabled)).toBe(true);
    expect(text()).toContain('No data to display');
  });

  it('adds the picked group to the user in the organisation shown, then empties the picker', async () => {
    const {component, add, toast} = await setup();
    component.selectedGroup.set('admin');
    component.addGroup();
    await component.addPromise();
    expect(add).toHaveBeenCalledWith('admin', 'u1', 'o1');
    expect(toast).toHaveBeenCalledWith('success', 'Success', 'Successfully added admin', {timeOut: 1000});
    expect(component.selectedGroup()).toBeNull();
  });

  it('removes a group after the question, and not without a yes', async () => {
    const yes = await setup(true);
    yes.component.deleteGroup(TRAINER);
    await settle(yes.fixture);
    expect(yes.remove).toHaveBeenCalledWith('trainer', 'u1', 'o1');
    expect(yes.toast).toHaveBeenCalledWith('success', 'Success', 'Successfully deleted Trainer', {timeOut: 1000});

    TestBed.resetTestingModule();
    const no = await setup(false);
    no.component.deleteGroup(TRAINER);
    await settle(no.fixture);
    expect(no.remove).not.toHaveBeenCalled();
  });
});
