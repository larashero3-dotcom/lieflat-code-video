/** Edit the product story here. The example is a fictional app, with no external product assets. */
export const content = {
  name: 'Acme Notes',
  url: 'acme.example',
  accent: '#6C4CF5',
  headline: ['Meetings', 'Meetings in,', 'Meetings in, answers out.'],
  headlineAccent: ['answers'],
  prompt: 'summarise this meeting',
  resultTitle: 'Weekly sync — summary',
  summaryLines: ['Ship the beta on Friday', 'Mira owns onboarding copy', 'Budget review moves to Q3'] as [string, string, string],
  followup: 'Ask about any meeting…',
  reelLead: 'One place for your',
  reelWords: ['meetings', 'notes', 'decisions'] as [string, string, string],
  // Place your own licensed audio in public/, then set its filename here. null = unfinished audio. Set silenceReason only when the user requests silence.
  musicFile: null as string | null,
  musicVolume: 0.22,
  silenceReason: '',
};
