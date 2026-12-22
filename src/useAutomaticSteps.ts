import type {AutomaticStepsOptions, AutomaticStepsResult} from './useAutomaticSteps.types';

// Web cannot read device motion or Health Connect data. Metro selects the native
// implementation on iOS/Android, while this is the web-safe implementation.
export default function useAutomaticSteps(_options: AutomaticStepsOptions): AutomaticStepsResult {
  return {
    steps: null,
    status: 'unavailable',
    message: 'Automatic steps are available in the installed PQ FIT mobile app.',
    requestAccess: async () => {},
    refresh: async () => {},
  };
}
