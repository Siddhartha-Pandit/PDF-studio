import { ok, type IAppError, type ILookupResult, type ILookupService, type Result } from '@shared/domain';

export class MockLookupService implements ILookupService {
  public async lookup(term: string): Promise<Result<ILookupResult, IAppError>> {
    const normalized = term.trim().split(/\s+/)[0] || 'redaction';
    return ok({
      term: normalized,
      partOfSpeech: 'noun',
      definition: `Contextual PDF glossary entry for "${normalized}": structured document concept verified in the active section.`,
      translationEs: `Traducción (ES): "${normalized}" — término de documento técnico.`,
      translationFr: `Traduction (FR) : « ${normalized} » — terme technique du document.`,
    });
  }
}

export const mockLookupService = new MockLookupService();
