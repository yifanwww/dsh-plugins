import { describe, expect, test, vi } from 'vitest';
import { WorkspaceAddController } from '../workspace-add.js';
import type { WorkspaceViewLike } from '../workspace-add.js';

function deferred<T>(): {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
} {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('WorkspaceAddController', () => {
  test('requests the directory flow, adopts the picked path and starts the new session', async () => {
    const pending = deferred<WorkspaceViewLike>();
    const createWorkspace = vi.fn(() => pending.promise);
    const startSession = vi.fn();
    const controller = new WorkspaceAddController({ createWorkspace, startSession });
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);

    expect(controller.getSnapshot()).toEqual({ open: false, busy: false, error: null });
    controller.request();
    expect(controller.getSnapshot()).toEqual({ open: true, busy: false, error: null });
    controller.request();
    expect(listener).toHaveBeenCalledTimes(1);

    controller.cancel();
    expect(controller.getSnapshot()).toEqual({ open: false, busy: false, error: null });

    controller.request();
    controller.picked('/work/project');
    expect(createWorkspace).toHaveBeenCalledWith('/work/project');
    expect(controller.getSnapshot()).toEqual({ open: true, busy: true, error: null });
    controller.picked('/work/other');
    expect(createWorkspace).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(4);

    pending.resolve({ workspaceId: 'workspace-1' });
    await pending.promise;
    expect(controller.getSnapshot()).toEqual({ open: false, busy: false, error: null });
    expect(startSession).toHaveBeenCalledWith('workspace-1');
    expect(listener).toHaveBeenCalledTimes(5);
    unsubscribe();
  });

  test('surfaces creation and directory-flow failures and dismisses them', async () => {
    const pending = deferred<WorkspaceViewLike>();
    const controller = new WorkspaceAddController({
      createWorkspace: () => pending.promise,
      startSession: vi.fn(),
    });
    controller.request();
    controller.picked('/work/project');
    const failure = new Error('workspace refused');
    pending.reject(failure);
    await expect(pending.promise).rejects.toThrow('workspace refused');
    expect(controller.getSnapshot()).toEqual({
      open: false,
      busy: false,
      error: 'workspace refused',
    });
    controller.dismissError();
    expect(controller.getSnapshot()).toEqual({ open: false, busy: false, error: null });

    controller.request();
    controller.fail('chooser unavailable');
    expect(controller.getSnapshot()).toEqual({
      open: false,
      busy: false,
      error: 'chooser unavailable',
    });
  });
});
