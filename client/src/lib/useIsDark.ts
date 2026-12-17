import { useSession } from '../queries/auth';
import { useMediaQuery } from './useMediaQuery';

const PREFERS_DARK = '(prefers-color-scheme: dark)';

export const useIsDark = () => {
  const { data: user } = useSession();
  const prefersDark = useMediaQuery(PREFERS_DARK);
  const theme = user?.theme ?? 'system';
  return theme === 'system' ? prefersDark : theme === 'dark';
};
