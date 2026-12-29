/** Coordinates one lazily loaded example without accessing browser globals. */
export function createInteractiveLifecycle({ load, mount, update, subscribeReady }) {
  let disposed = false;
  let pending = false;
  let ready = false;
  let controller = null;
  let unsubscribe = () => {};

  async function start() {
    if (disposed || pending || controller) return;
    pending = true;
    update('loading');
    try {
      const library = await load();
      if (disposed) return;
      controller = mount(library);
      if (disposed) {
        controller.destroy();
        controller = null;
        return;
      }
      const markReady = () => {
        if (disposed || ready) return;
        ready = true;
        update('ready');
      };
      if (subscribeReady) unsubscribe = subscribeReady(controller, markReady);
      else markReady();
    } catch (error) {
      const current = controller;
      controller = null;
      try { current?.destroy(); } catch { /* Preserve the initialization error. */ }
      if (!disposed) update('error', error);
    } finally {
      pending = false;
    }
  }

  function run(action) {
    if (!disposed && ready && controller) return action(controller);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    ready = false;
    const current = controller;
    controller = null;
    try { unsubscribe(); } finally { current?.destroy(); }
  }

  return { start, run, dispose };
}
