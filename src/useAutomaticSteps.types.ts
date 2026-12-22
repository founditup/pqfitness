export type AutomaticStepsStatus = 'checking' | 'ready' | 'permission_required' | 'unavailable' | 'syncing' | 'error';

export type AutomaticStepsOptions = {
  client: any;
  gymId: string;
  memberId: string;
  timezone: string;
  enabled?: boolean;
  onSynced?: (steps: number) => void;
};

export type AutomaticStepsResult = {
  steps: number | null;
  status: AutomaticStepsStatus;
  message: string;
  requestAccess: () => Promise<void>;
  refresh: () => Promise<void>;
};
