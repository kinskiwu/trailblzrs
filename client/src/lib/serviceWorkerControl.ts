// Requests made before the service worker controls the page bypass its caches.
export const whenServiceWorkerControlsPage = (): Promise<void> => {
  const { serviceWorker } = navigator;
  if (!serviceWorker || serviceWorker.controller) return Promise.resolve();
  return new Promise((resolve) => {
    serviceWorker.addEventListener('controllerchange', () => resolve(), {
      once: true,
    });
  });
};
