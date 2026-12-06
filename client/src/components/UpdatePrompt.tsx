import { useRegisterSW } from 'virtual:pwa-register/react';

const UpdatePrompt = () => {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div role='status'>
      <span>New version available</span>
      <button onClick={() => void updateServiceWorker(true)}>Reload</button>
    </div>
  );
};

export default UpdatePrompt;
