import { TestBed } from '@angular/core/testing';
import { provideJuicebarTesting, signInTestUser } from '../../../../testing/juicebar-testing';
import { BASE_APP_CONFIG, BaseAppConfig, TextOverrides } from '../../../config/base-app.config';
import { MainTranslationPipe } from '../../modules/main/i18n/main.translation';
import { JuiceboxService } from '../services/Juicebox.service';
import { SidebarService } from '../services/sidebar.service';
import { TranslationPipe } from './TranslationPipe';

class TestTranslationPipe extends TranslationPipe {
  constructor(juicebox: JuiceboxService) {
    super(juicebox);
    this.setDefault('en_GB');
    this.addDictionary({
      occupations: { en_GB: 'Occupations', de_DE: 'Tätigkeiten' },
      greeting: { en_GB: 'Hello {{name}}', de_DE: 'Hallo {{name}}' },
    });
  }
}

describe('TranslationPipe: a project\'s own words (textOverrides)', () => {
  // setLanguage keeps the language in localStorage, which the other test files share
  afterEach(() => localStorage.removeItem('language'));

  function setup(textOverrides?: TextOverrides) {
    const config: BaseAppConfig = { apiUrl: '', appName: 'test', modules: [], textOverrides };
    TestBed.configureTestingModule({
      providers: [...provideJuicebarTesting(), { provide: BASE_APP_CONFIG, useValue: config }],
    });
    signInTestUser();
    return TestBed.inject(JuiceboxService);
  }

  /** The text a user with this language sees */
  function text(juicebox: JuiceboxService, language: string, key: string, args?: Record<string, string>): string {
    juicebox.setLanguage(language);
    const pipe = new TestTranslationPipe(juicebox);
    return args ? pipe.transform(key, args) : pipe.transform(key);
  }

  it('shows the lib\'s texts without the option', () => {
    const juicebox = setup();
    expect(text(juicebox, 'de_DE', 'occupations')).toBe('Tätigkeiten');
    expect(text(juicebox, 'en_GB', 'greeting', { name: 'Ana' })).toBe('Hello Ana');
    expect(text(juicebox, 'en_GB', 'unknown')).toBe('@unknown');
  });

  it('shows the project\'s text where it has one, in the language it has it for', () => {
    const juicebox = setup((key, language) => (language === 'de_DE' && key === 'occupations' ? 'Tasks' : null));
    expect(text(juicebox, 'de_DE', 'occupations')).toBe('Tasks');
    expect(text(juicebox, 'en_GB', 'occupations')).toBe('Occupations');
    expect(text(juicebox, 'de_DE', 'greeting', { name: 'Ana' })).toBe('Hallo Ana');
  });

  it('fills the project\'s text with the values, and gives a key the dictionary lacks a text', () => {
    const juicebox = setup(key => ({ greeting: 'Welcome, {{name}}', 'training-coordination': 'Action centre' })[key]);
    expect(text(juicebox, 'en_GB', 'greeting', { name: 'Ana' })).toBe('Welcome, Ana');
    expect(text(juicebox, 'en_GB', 'training-coordination')).toBe('Action centre');
  });

  it('leaves a text object (one text per language) as it is', () => {
    const juicebox = setup(() => 'Project text');
    juicebox.setLanguage('de_DE');
    expect(new TestTranslationPipe(juicebox).transform({ en_GB: 'Name', de_DE: 'Bezeichnung' })).toBe('Bezeichnung');
  });

  it('names a module in the sidebar with the project\'s text', async () => {
    const juicebox = setup((key, language) => (key === 'qc-mobile' ? (language === 'de_DE' ? 'Meine App' : 'My app') : null));
    juicebox.setLanguage('de_DE');
    const user = { roles: [{ role: 'qc-mobile:role', permissions: { 'juicebox:visible': true } }] };
    const sidebar = TestBed.inject(SidebarService);
    sidebar.registerSidebarItem('qc-mobile', 'qc-mobile', 'qc-mobile:role', 'smartphone', 'qc-mobile');
    const items = await sidebar.getSidebarItemsWithPermissions(user, new MainTranslationPipe(juicebox));
    expect(items.map(item => item.label)).toEqual(['Meine App']);
  });
});
