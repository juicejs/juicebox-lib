import {ConfigurationService} from '../../shared/services/configuration.service';
import {loadWorkflows} from './commerce-shared';

/** A configuration service answering each schema as given; a missing schema can't be read */
const configuration = (answers: Record<string, Array<{key: string}> | null>) =>
  ({getBySchema: async (schema: string) => answers[schema] ? {success: true, payload: answers[schema]} : {success: false}}) as unknown as ConfigurationService;

describe('loadWorkflows', () => {
  it('takes the three schemas in the old order', async () => {
    const workflows = await loadWorkflows(configuration({
      'workflows:workflow': [{key: 'workflow:commerce'}],
      'workflows:marketplace': [{key: 'marketplace:order-workflow'}],
      'workflow': [{key: 'workflow:vendor'}],
    }));
    expect(workflows.map(workflow => workflow.key)).toEqual(['workflow:commerce', 'marketplace:order-workflow', 'workflow:vendor']);
  });

  it('has none where the first can\'t be read, and only the first\'s where another can\'t', async () => {
    expect(await loadWorkflows(configuration({'workflows:marketplace': [{key: 'm'}], 'workflow': [{key: 'w'}]}))).toEqual([]);
    expect((await loadWorkflows(configuration({'workflows:workflow': [{key: 'c'}], 'workflow': [{key: 'w'}]}))).map(w => w.key)).toEqual(['c']);
  });
});
